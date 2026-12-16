$ErrorActionPreference = "Stop"

function Run-Checked {
  param(
    [Parameter(Mandatory = $true)][string]$Label,
    [Parameter(Mandatory = $true)][scriptblock]$Command
  )
  Write-Host "==> $Label" -ForegroundColor Cyan
  & $Command
  if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ FAILED ($Label) with exit code $LASTEXITCODE. Aborting before commit/push!" -ForegroundColor Red
    exit $LASTEXITCODE
  }
}

Write-Host "=== MOBA PRO Policy & Self-Hosted Banners Update ===" -ForegroundColor Yellow

Run-Checked "1/6 Validate Seed (v5 unified 2.2.23 + strict emblem talents)" { npm run validate-seed }
Run-Checked "2/6 Typecheck Mobile" { npm run typecheck --workspace=@abouelela/mobile }
Run-Checked "3/6 Typecheck Admin" { npm run typecheck --workspace=@abouelela/admin }
Run-Checked "4/6 Mobile Unit & Integration Tests" { npm run test --workspace=@abouelela/mobile }
Run-Checked "5/6 Admin Unit Tests" { npm run test --workspace=@abouelela/admin }
Run-Checked "6/6 Database RLS Tests (PGlite)" { npm run test:db }

Write-Host "✅ All 6 checks passed! Staging and pushing..." -ForegroundColor Green
Run-Checked "git add" { git add CLAUDE.md packages/shared/seed/mlbb-seed.json supabase/migrations/015_seed_remote_hero_banners.sql apps/mobile/src/services/hybridMedia.ts scripts/hero-banners-manifest.json scripts/upload-hero-banners.mjs apps/mobile/src/db/__tests__/engine.test.ts apply-moba-pro-policy-banners.ps1 }
Run-Checked "git commit" { git commit -m "chore(data): approve mlbbhub policy, unify 2.2.23 patch, self-host hero banners" }
Run-Checked "git push" { git push }

Write-Host "🚀 Done! Now run 'node scripts/upload-hero-banners.mjs' with SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY to upload the 133 banners." -ForegroundColor Green
