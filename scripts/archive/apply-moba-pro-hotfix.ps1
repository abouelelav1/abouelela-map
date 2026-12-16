# MOBA PRO — Critical Hotfix (Fixes ALL 4 issues reported by Claude review)
# Place moba-pro-hotfix-v1.zip inside D:\APP and run:
#   powershell -ExecutionPolicy Bypass -File .\apply-moba-pro-hotfix.ps1

$ErrorActionPreference = "Stop"
$RepoDir = "D:\APP"
$ZipPath = Join-Path $RepoDir "moba-pro-hotfix-v1.zip"

function Run-Checked([string]$Label, [scriptblock]$Cmd) {
    Write-Host "==> $Label ..." -ForegroundColor Cyan
    & $Cmd
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[FAILED] $Label exited with code $LASTEXITCODE. Aborting commit & push!" -ForegroundColor Red
        exit $LASTEXITCODE
    }
}

Set-Location $RepoDir

if (-not (Test-Path $ZipPath)) {
    Write-Host "[ERROR] Put moba-pro-hotfix-v1.zip inside $RepoDir first." -ForegroundColor Red
    exit 1
}

Write-Host "==> Extracting MOBA PRO Hotfix into $RepoDir ..." -ForegroundColor Cyan
Expand-Archive -Path $ZipPath -DestinationPath $RepoDir -Force

Run-Checked "validate-seed (strict emblem talent check)" { npm run validate-seed }
Run-Checked "mobile typecheck" { npm --workspace @abouelela/mobile run typecheck }
Run-Checked "admin typecheck" { npm --workspace @abouelela/admin run typecheck }
Run-Checked "mobile unit tests (must be 96/96)" { npm --workspace @abouelela/mobile run test }
Run-Checked "admin unit tests (must be 74/74)" { npm --workspace @abouelela/admin run test }
Run-Checked "database & RLS tests (PGlite 001->015)" { npm run test:db }

Write-Host "==> ALL CHECKS GREEN! Committing & pushing hotfix to GitHub ..." -ForegroundColor Green
git add .
git commit -m "fix(moba-pro): fix build emblem talents, 014 RLS/PGlite/fulfillment checks, fail-closed Play receipt & strict PS1 exit codes"
git push origin main

Write-Host "`n[DONE] Hotfix verified (100% green) and pushed to GitHub!" -ForegroundColor Green
