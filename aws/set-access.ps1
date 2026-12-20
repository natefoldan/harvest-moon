param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("private", "public")]
  [string]$Mode,
  [string]$ConfigPath = "$PSScriptRoot\config.local.json"
)

$ErrorActionPreference = "Stop"
if (-not (Get-Command aws -ErrorAction SilentlyContinue)) {
  $defaultAwsDir = "$env:LOCALAPPDATA\Programs\Amazon\AWSCLIV2"
  if (Test-Path "$defaultAwsDir\aws.exe") { $env:Path = "$defaultAwsDir;$env:Path" }
}

if (-not (Test-Path $ConfigPath)) {
  throw "Config not found at $ConfigPath. Run .\aws\setup-aws.ps1 first."
}

$cfg = Get-Content $ConfigPath -Raw | ConvertFrom-Json

$raw = aws cloudfront get-distribution-config --id $cfg.distributionId --output json | ConvertFrom-Json
$etag = $raw.ETag
$distCfg = $raw.DistributionConfig

if ($Mode -eq "public") {
  $distCfg.DefaultCacheBehavior.FunctionAssociations = @{ Quantity = 0 }
} else {
  if (-not $cfg.authFunctionArn) {
    throw "No authFunctionArn recorded in config.local.json."
  }
  $distCfg.DefaultCacheBehavior.FunctionAssociations = @{
    Quantity = 1
    Items = @(
      @{
        FunctionARN = $cfg.authFunctionArn
        EventType = "viewer-request"
      }
    )
  }
}

$tmpFile = "$PSScriptRoot\.tmp-update-dist.json"
[System.IO.File]::WriteAllText($tmpFile, ($distCfg | ConvertTo-Json -Depth 12))
aws cloudfront update-distribution --id $cfg.distributionId --if-match $etag --distribution-config "file://$tmpFile" | Out-Null
Remove-Item $tmpFile -ErrorAction SilentlyContinue
if ($LASTEXITCODE -ne 0) { throw "Failed to update CloudFront distribution access mode." }

$cfg.accessMode = $Mode
[System.IO.File]::WriteAllText($ConfigPath, ($cfg | ConvertTo-Json -Depth 4))

Write-Host "Updated https://$($cfg.domainName) to $($Mode.ToUpper()) mode!" -ForegroundColor Green
