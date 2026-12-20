param(
  [string]$ConfigPath = "$PSScriptRoot\config.local.json"
)

$ErrorActionPreference = "Stop"
if (-not (Get-Command aws -ErrorAction SilentlyContinue)) {
  $defaultAwsDir = "$env:LOCALAPPDATA\Programs\Amazon\AWSCLIV2"
  if (Test-Path "$defaultAwsDir\aws.exe") { $env:Path = "$defaultAwsDir;$env:Path" }
}

if (-not (Test-Path $ConfigPath)) {
  throw "AWS config not found at $ConfigPath. Run .\aws\setup-aws.ps1 first."
}

$cfg = Get-Content $ConfigPath -Raw | ConvertFrom-Json
$siteDir = Resolve-Path "$PSScriptRoot\..\site"

Write-Host "Uploading static files from $siteDir to s3://$($cfg.bucketName) ..." -ForegroundColor Cyan

# Sync vendor JS separately (long-lived cache)
aws s3 sync "$siteDir\vendor" "s3://$($cfg.bucketName)/vendor" --delete --exclude "*.wasm" --cache-control "public, max-age=604800"
if ($LASTEXITCODE -ne 0) { throw "aws s3 sync (vendor) failed." }

# Sync app files (.html/.js/.css) with no-cache so ES module imports never mismatch across deploys
aws s3 sync "$siteDir" "s3://$($cfg.bucketName)" --delete --exclude "vendor/*" --exclude "*.wasm" --cache-control "no-cache" --metadata-directive REPLACE
if ($LASTEXITCODE -ne 0) { throw "aws s3 sync failed." }

# Explicitly upload .wasm files with Content-Type: application/wasm (required by WebAssembly.instantiateStreaming)
aws s3 sync "$siteDir" "s3://$($cfg.bucketName)" --exclude "*" --include "*.wasm" --content-type "application/wasm" --cache-control "public, max-age=604800"
if ($LASTEXITCODE -ne 0) { throw "aws s3 sync (.wasm) failed." }

Write-Host "Creating CloudFront cache invalidation on $($cfg.distributionId) ..." -ForegroundColor Cyan
$invId = aws cloudfront create-invalidation --distribution-id $cfg.distributionId --paths "/*" --query "Invalidation.Id" --output text
if ($LASTEXITCODE -ne 0) { throw "CloudFront invalidation failed." }

Write-Host ""
Write-Host "Deploy complete! (Invalidation: $invId)" -ForegroundColor Green
Write-Host "Live URL: https://$($cfg.domainName)" -ForegroundColor Green
if ($cfg.accessMode -eq "private") {
  Write-Host "Access:   PRIVATE (Basic Auth user: $($cfg.authUser))" -ForegroundColor Yellow
} else {
  Write-Host "Access:   PUBLIC" -ForegroundColor Green
}
