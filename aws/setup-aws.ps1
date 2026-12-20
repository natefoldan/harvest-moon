param(
  [string]$ProjectSlug = "conifer-farm",
  [string]$CustomDomain = "farm.coniferstudios.com",
  [string]$RootDomain = "coniferstudios.com",
  [string]$Region = "us-east-1",
  [string]$AuthUser = "farmer",
  [string]$AuthPassword = "",
  [ValidateSet("private", "public")]
  [string]$AccessMode = "private"
)

$ErrorActionPreference = "Stop"
if (-not (Get-Command aws -ErrorAction SilentlyContinue)) {
  $defaultAwsDir = "$env:LOCALAPPDATA\Programs\Amazon\AWSCLIV2"
  if (Test-Path "$defaultAwsDir\aws.exe") { $env:Path = "$defaultAwsDir;$env:Path" }
}
$ConfigPath = "$PSScriptRoot\config.local.json"

if (Test-Path $ConfigPath) {
  Write-Host "Existing config found at $ConfigPath. Deploying latest site files..." -ForegroundColor Yellow
  & "$PSScriptRoot\deploy.ps1" -ConfigPath $ConfigPath
  exit 0
}

# Verify AWS credentials
$callerJson = aws sts get-caller-identity --output json 2>$null
if ($LASTEXITCODE -ne 0 -or -not $callerJson) {
  throw "AWS CLI is not authenticated. Run 'aws login' (or 'aws configure') first."
}
$caller = $callerJson | ConvertFrom-Json
$accountId = $caller.Account
Write-Host "Authenticated to AWS Account: $accountId ($($caller.Arn))" -ForegroundColor Green

# Generate a random password for private beta if none was passed
if ($AccessMode -eq "private" -and [string]::IsNullOrWhiteSpace($AuthPassword)) {
  $chars = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  $rng = New-Object System.Random
  $AuthPassword = -join (1..14 | ForEach-Object { $chars[$rng.Next(0, $chars.Length)] })
}

$hostedZoneId = ""
$certArn = ""

if (-not [string]::IsNullOrWhiteSpace($CustomDomain)) {
  Write-Host "1/7 Locating Route 53 Hosted Zone for $RootDomain ..." -ForegroundColor Cyan
  $zonesObj = aws route53 list-hosted-zones-by-name --dns-name "$RootDomain." --output json | ConvertFrom-Json
  $zone = $zonesObj.HostedZones | Where-Object { $_.Name -eq "$RootDomain." -and -not $_.Config.PrivateZone } | Select-Object -First 1
  if (-not $zone) {
    throw "Could not find a public Route 53 Hosted Zone for '$RootDomain.' in account $accountId."
  }
  $hostedZoneId = ($zone.Id -replace "^/hostedzone/", "")
  Write-Host "    Found Hosted Zone: $hostedZoneId ($($zone.Name))" -ForegroundColor DarkGray

  Write-Host "2/7 Checking/Requesting ACM SSL Certificate in us-east-1 for $CustomDomain ..." -ForegroundColor Cyan
  $certsObj = aws acm list-certificates --region us-east-1 --certificate-statuses ISSUED --output json | ConvertFrom-Json
  foreach ($c in $certsObj.CertificateSummaryList) {
    $allDomains = @($c.DomainName) + @($c.SubjectAlternativeNameSummaries)
    if ($allDomains -contains $CustomDomain -or $allDomains -contains "*.$RootDomain") {
      $certArn = $c.CertificateArn
      Write-Host "    Reusing existing ISSUED certificate: $certArn" -ForegroundColor Green
      break
    }
  }

  if (-not $certArn) {
    $reqObj = aws acm request-certificate `
      --region us-east-1 `
      --domain-name $CustomDomain `
      --validation-method DNS `
      --output json | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0 -or -not $reqObj.CertificateArn) { throw "Failed to request ACM certificate." }
    $certArn = $reqObj.CertificateArn
    Write-Host "    Requested certificate: $certArn. Waiting for DNS validation record..." -ForegroundColor DarkGray

    $valRecord = $null
    for ($attempt = 0; $attempt -lt 15; $attempt++) {
      Start-Sleep -Seconds 2
      $desc = (aws acm describe-certificate --region us-east-1 --certificate-arn $certArn --output json | ConvertFrom-Json).Certificate
      $opt = $desc.DomainValidationOptions | Select-Object -First 1
      if ($opt.ResourceRecord.Name -and $opt.ResourceRecord.Value) {
        $valRecord = $opt.ResourceRecord
        break
      }
    }
    if (-not $valRecord) { throw "Timed out waiting for ACM DNS validation record details." }

    $valChange = @{
      Comment = "ACM DNS validation for $CustomDomain"
      Changes = @(
        @{
          Action = "UPSERT"
          ResourceRecordSet = @{
            Name = $valRecord.Name
            Type = $valRecord.Type
            TTL = 300
            ResourceRecords = @( @{ Value = $valRecord.Value } )
          }
        }
      )
    } | ConvertTo-Json -Depth 8

    $valFile = "$PSScriptRoot\.tmp-r53-val.json"
    [System.IO.File]::WriteAllText($valFile, $valChange)
    aws route53 change-resource-record-sets --hosted-zone-id $hostedZoneId --change-batch "file://$valFile" | Out-Null
    Remove-Item $valFile -ErrorAction SilentlyContinue
    if ($LASTEXITCODE -ne 0) { throw "Failed to create Route 53 ACM validation CNAME." }

    Write-Host "    Waiting for ACM certificate DNS validation (~30-90s) ..." -ForegroundColor Cyan
    aws acm wait certificate-validated --region us-east-1 --certificate-arn $certArn
    if ($LASTEXITCODE -ne 0) { throw "ACM certificate validation timed out." }
    Write-Host "    ACM SSL certificate issued!" -ForegroundColor Green
  }
}

$suffix = ([guid]::NewGuid().ToString("N")).Substring(0, 8)
$bucketName = "$ProjectSlug-$accountId-$suffix".ToLower()
$oacName = "$ProjectSlug-oac-$suffix"
$fnName = "$ProjectSlug-auth-$suffix"

Write-Host "3/7 Creating private S3 bucket: $bucketName ($Region) ..." -ForegroundColor Cyan
if ($Region -eq "us-east-1") {
  aws s3api create-bucket --bucket $bucketName --region $Region | Out-Null
} else {
  aws s3api create-bucket --bucket $bucketName --region $Region --create-bucket-configuration LocationConstraint=$Region | Out-Null
}
if ($LASTEXITCODE -ne 0) { throw "Failed to create S3 bucket." }

aws s3api put-public-access-block --bucket $bucketName --public-access-block-configuration "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true" | Out-Null

Write-Host "4/7 Creating CloudFront Origin Access Control (OAC) ..." -ForegroundColor Cyan
$oacConfig = @{
  Name = $oacName
  Description = "OAC for $bucketName"
  SigningProtocol = "sigv4"
  SigningBehavior = "always"
  OriginAccessControlOriginType = "s3"
} | ConvertTo-Json -Compress
$oacFile = "$PSScriptRoot\.tmp-oac.json"
[System.IO.File]::WriteAllText($oacFile, $oacConfig)
$oacId = aws cloudfront create-origin-access-control --origin-access-control-config "file://$oacFile" --query "OriginAccessControl.Id" --output text
Remove-Item $oacFile -ErrorAction SilentlyContinue
if ($LASTEXITCODE -ne 0 -or -not $oacId) { throw "Failed to create CloudFront OAC." }

$fnArn = ""
if ($AccessMode -eq "private") {
  Write-Host "5/7 Creating & publishing CloudFront Basic Auth Function ($fnName) ..." -ForegroundColor Cyan
  $expectedToken = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes("${AuthUser}:${AuthPassword}"))
  $fnCode = @"
function handler(event) {
  var request = event.request;
  var headers = request.headers;
  var expected = 'Basic $expectedToken';
  if (!headers.authorization || headers.authorization.value !== expected) {
    return {
      statusCode: 401,
      statusDescription: 'Unauthorized',
      headers: {
        'www-authenticate': { value: 'Basic realm="Conifer Studios Farm Beta"' },
        'content-type': { value: 'text/plain; charset=utf-8' }
      },
      body: 'Private beta access required.'
    };
  }
  return request;
}
"@
  $fnFile = "$PSScriptRoot\.tmp-fn.js"
  [System.IO.File]::WriteAllText($fnFile, $fnCode)

  $createFnOut = aws cloudfront create-function `
    --name $fnName `
    --function-config "Comment=Private beta Basic Auth,Runtime=cloudfront-js-2.0" `
    --function-code "fileb://$fnFile" `
    --output json
  Remove-Item $fnFile -ErrorAction SilentlyContinue
  if ($LASTEXITCODE -ne 0) { throw "Failed to create CloudFront Function." }

  $createFnObj = $createFnOut | ConvertFrom-Json
  $fnEtag = $createFnObj.ETag
  $pubOut = aws cloudfront publish-function --name $fnName --if-match $fnEtag --output json
  if ($LASTEXITCODE -ne 0) { throw "Failed to publish CloudFront Function." }
  $fnArn = ($pubOut | ConvertFrom-Json).FunctionSummary.FunctionMetadata.FunctionARN
} else {
  Write-Host "5/7 Skipping Basic Auth Function (AccessMode = public) ..." -ForegroundColor Cyan
}

Write-Host "6/7 Creating CloudFront Distribution ..." -ForegroundColor Cyan
$originId = "S3-$bucketName"
$s3OriginDomain = "$bucketName.s3.$Region.amazonaws.com"

$fnAssociations = if ($fnArn) {
  @{
    Quantity = 1
    Items = @(
      @{
        FunctionARN = $fnArn
        EventType = "viewer-request"
      }
    )
  }
} else {
  @{ Quantity = 0 }
}

$aliasesObj = if ($CustomDomain) {
  @{
    Quantity = 1
    Items = @($CustomDomain)
  }
} else {
  @{ Quantity = 0 }
}

$viewerCertObj = if ($certArn) {
  @{
    CloudFrontDefaultCertificate = $false
    ACMCertificateArn = $certArn
    Certificate = $certArn
    CertificateSource = "acm"
    SSLSupportMethod = "sni-only"
    MinimumProtocolVersion = "TLSv1.2_2021"
  }
} else {
  @{
    CloudFrontDefaultCertificate = $true
  }
}

$distConfig = @{
  CallerReference = "hm-$suffix-$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())"
  Comment = "Conifer Studios Farm Web Edition ($bucketName)"
  Enabled = $true
  IsIPV6Enabled = $true
  DefaultRootObject = "index.html"
  HttpVersion = "http2and3"
  PriceClass = "PriceClass_100"
  Aliases = $aliasesObj
  ViewerCertificate = $viewerCertObj
  Origins = @{
    Quantity = 1
    Items = @(
      @{
        Id = $originId
        DomainName = $s3OriginDomain
        OriginPath = ""
        OriginAccessControlId = $oacId
        S3OriginConfig = @{ OriginAccessIdentity = "" }
      }
    )
  }
  DefaultCacheBehavior = @{
    TargetOriginId = $originId
    ViewerProtocolPolicy = "redirect-to-https"
    Compress = $true
    AllowedMethods = @{
      Quantity = 2
      Items = @("GET", "HEAD")
      CachedMethods = @{
        Quantity = 2
        Items = @("GET", "HEAD")
      }
    }
    CachePolicyId = "658327ea-f89d-4fab-a63d-7e88639e58f6"
    FunctionAssociations = $fnAssociations
  }
} | ConvertTo-Json -Depth 10

$distFile = "$PSScriptRoot\.tmp-dist.json"
[System.IO.File]::WriteAllText($distFile, $distConfig)
$distOut = aws cloudfront create-distribution --distribution-config "file://$distFile" --output json
Remove-Item $distFile -ErrorAction SilentlyContinue
if ($LASTEXITCODE -ne 0) { throw "Failed to create CloudFront Distribution." }

$distObj = ($distOut | ConvertFrom-Json).Distribution
$distId = $distObj.Id
$distArn = $distObj.ARN
$cfDomainName = $distObj.DomainName

Write-Host "7/7 Attaching private OAC Bucket Policy & Route 53 Alias DNS records ..." -ForegroundColor Cyan
$bucketPolicy = @{
  Version = "2012-10-17"
  Statement = @(
    @{
      Sid = "AllowCloudFrontServicePrincipalReadOnly"
      Effect = "Allow"
      Principal = @{ Service = "cloudfront.amazonaws.com" }
      Action = "s3:GetObject"
      Resource = "arn:aws:s3:::$bucketName/*"
      Condition = @{
        StringEquals = @{ "AWS:SourceArn" = $distArn }
      }
    }
  )
} | ConvertTo-Json -Depth 8

$policyFile = "$PSScriptRoot\.tmp-policy.json"
[System.IO.File]::WriteAllText($policyFile, $bucketPolicy)
aws s3api put-bucket-policy --bucket $bucketName --policy "file://$policyFile" | Out-Null
Remove-Item $policyFile -ErrorAction SilentlyContinue
if ($LASTEXITCODE -ne 0) { throw "Failed to apply S3 bucket policy." }

if ($CustomDomain -and $hostedZoneId) {
  # Z2FDTNDATAQYW2 is AWS's universal Route 53 Alias HostedZoneId for CloudFront distributions
  $aliasChange = @{
    Comment = "Point $CustomDomain to CloudFront $cfDomainName"
    Changes = @(
      @{
        Action = "UPSERT"
        ResourceRecordSet = @{
          Name = $CustomDomain
          Type = "A"
          AliasTarget = @{
            HostedZoneId = "Z2FDTNDATAQYW2"
            DNSName = "$cfDomainName."
            EvaluateTargetHealth = $false
          }
        }
      },
      @{
        Action = "UPSERT"
        ResourceRecordSet = @{
          Name = $CustomDomain
          Type = "AAAA"
          AliasTarget = @{
            HostedZoneId = "Z2FDTNDATAQYW2"
            DNSName = "$cfDomainName."
            EvaluateTargetHealth = $false
          }
        }
      }
    )
  } | ConvertTo-Json -Depth 8

  $aliasFile = "$PSScriptRoot\.tmp-r53-alias.json"
  [System.IO.File]::WriteAllText($aliasFile, $aliasChange)
  aws route53 change-resource-record-sets --hosted-zone-id $hostedZoneId --change-batch "file://$aliasFile" | Out-Null
  Remove-Item $aliasFile -ErrorAction SilentlyContinue
  if ($LASTEXITCODE -ne 0) { throw "Failed to create Route 53 Alias records for $CustomDomain." }
}

$primaryDomain = if ($CustomDomain) { $CustomDomain } else { $cfDomainName }

$savedConfig = @{
  accountId = $accountId
  region = $Region
  bucketName = $bucketName
  oacId = $oacId
  distributionId = $distId
  distributionArn = $distArn
  domainName = $primaryDomain
  cloudFrontDomain = $cfDomainName
  customDomain = $CustomDomain
  hostedZoneId = $hostedZoneId
  certificateArn = $certArn
  authFunctionName = $fnName
  authFunctionArn = $fnArn
  authUser = $AuthUser
  authPassword = $AuthPassword
  accessMode = $AccessMode
} | ConvertTo-Json -Depth 4
[System.IO.File]::WriteAllText($ConfigPath, $savedConfig)

& "$PSScriptRoot\deploy.ps1" -ConfigPath $ConfigPath

Write-Host ""
Write-Host "======================================================" -ForegroundColor Green
Write-Host " Live URL: https://$primaryDomain" -ForegroundColor Green
Write-Host " Edge URL: https://$cfDomainName" -ForegroundColor DarkGray
if ($AccessMode -eq "private") {
  Write-Host " Username: $AuthUser" -ForegroundColor Yellow
  Write-Host " Password: $AuthPassword" -ForegroundColor Yellow
}
Write-Host " (Initial CloudFront edge propagation takes ~1-3 minutes)" -ForegroundColor DarkGray
Write-Host "======================================================" -ForegroundColor Green
