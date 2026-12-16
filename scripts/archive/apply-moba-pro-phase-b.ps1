# MOBA PRO — Phase B One-Click Apply, Verify & Push to GitHub
# Place moba-pro-phase-b-complete.zip inside D:\APP and run:
#   powershell -ExecutionPolicy Bypass -File .\apply-moba-pro-phase-b.ps1

$ErrorActionPreference = "Stop"
$RepoDir = "D:\APP"
$ZipPath = Join-Path $RepoDir "moba-pro-phase-b-complete.zip"

Set-Location $RepoDir

if (-not (Test-Path $ZipPath)) {
    Write-Host "[ERROR] Put moba-pro-phase-b-complete.zip inside $RepoDir first." -ForegroundColor Red
    exit 1
}

Write-Host "==> Extracting MOBA PRO Phase B into $RepoDir ..." -ForegroundColor Cyan
Expand-Archive -Path $ZipPath -DestinationPath $RepoDir -Force

Write-Host "==> Validating enriched seed (133 builds, 745 counters, 133 banners) ..." -ForegroundColor Cyan
npm run validate-seed

Write-Host "==> Running typecheck & unit tests ..." -ForegroundColor Cyan
npm --workspace @abouelela/mobile run typecheck
npm --workspace @abouelela/admin run typecheck
npm --workspace @abouelela/mobile run test
npm --workspace @abouelela/admin run test
npm run test:db

Write-Host "==> Committing and pushing MOBA PRO Phase B to GitHub ..." -ForegroundColor Green
git add .
git commit -m "feat(moba-pro): phase B - RLS tightening, real-money payment fulfillment, admin /payments, push tokens, CI & v5 full dataset"
git push origin main

Write-Host "`n[DONE] MOBA PRO Phase B is verified and live on GitHub!" -ForegroundColor Green
