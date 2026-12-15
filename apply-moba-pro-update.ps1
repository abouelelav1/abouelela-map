# MOBA PRO — One-Click Apply & Push to GitHub (Windows PowerShell)
# Usage: Place moba-pro-phase1-upgrade.zip inside D:\APP and run:
#   powershell -ExecutionPolicy Bypass -File .\apply-moba-pro-update.ps1

$ErrorActionPreference = "Stop"
$RepoDir = "D:\APP"
$ZipPath = Join-Path $RepoDir "moba-pro-phase1-upgrade.zip"

Set-Location $RepoDir

if (-not (Test-Path $ZipPath)) {
    Write-Host "[ERROR] Put moba-pro-phase1-upgrade.zip inside $RepoDir first." -ForegroundColor Red
    exit 1
}

Write-Host "==> Extracting MOBA PRO Phase 1 upgrade into $RepoDir ..." -ForegroundColor Cyan
Expand-Archive -Path $ZipPath -DestinationPath $RepoDir -Force

Write-Host "==> Checking Git status ..." -ForegroundColor Cyan
git status -s

Write-Host "==> Running mobile typecheck ..." -ForegroundColor Cyan
npm --workspace @abouelela/mobile run typecheck

Write-Host "==> Committing and pushing MOBA PRO Phase 1 to GitHub ..." -ForegroundColor Green
git add .
git commit -m "feat(moba-pro): rebrand to MOBA PRO, 90-day seasonal verification, hybrid media & real-money billing"
git push origin main

Write-Host "`n[DONE] MOBA PRO Phase 1 is live on GitHub! Run start-mobile.bat to test on your phone." -ForegroundColor Green
