$MaxTasksTonight = 8
$LogFile = "D:\APP\overnight.log"
Set-Location "D:\APP"

if (-not (Test-Path "PROGRESS.md")) {
    "# MOBA PRO — Progress Log`n" | Out-File -FilePath "PROGRESS.md" -Encoding UTF8
}

"=== Run Started: $(Get-Date) ===" | Tee-Object -FilePath $LogFile -Append

for ($i = 1; $i -le $MaxTasksTonight; $i++) {
    $tasksContent = Get-Content -Path "ROADMAP.md" -Raw -Encoding UTF8
    if ($tasksContent -notmatch "- \[ \]") {
        "All tasks in ROADMAP.md are completed! Stopping." | Tee-Object -FilePath $LogFile -Append
        break
    }

    "`n--- [Iteration $i / $MaxTasksTonight] $(Get-Date) ---" | Tee-Object -FilePath $LogFile -Append

    $prompt = "Read CLAUDE.md, PROGRESS.md, and ROADMAP.md. Execute ONLY the first unchecked '- [ ]' task completely with production quality. Run TypeScript checks (npx tsc --noEmit) and fix any errors. Update ROADMAP.md to '- [x]', log a short summary in PROGRESS.md, and create a clean git commit. Do not start the next task."

    claude -p $prompt --dangerously-skip-permissions 2>&1 | Tee-Object -FilePath $LogFile -Append

    if ($LASTEXITCODE -ne 0) {
        "Claude exited with code $LASTEXITCODE (possible rate limit). Waiting 15 minutes before retry..." | Tee-Object -FilePath $LogFile -Append
        Start-Sleep -Seconds 900
    } else {
        "Iteration $i finished cleanly. Cooling down 15 seconds..." | Tee-Object -FilePath $LogFile -Append
        Start-Sleep -Seconds 15
    }
}

"=== Run Finished: $(Get-Date) ===" | Tee-Object -FilePath $LogFile -Append
