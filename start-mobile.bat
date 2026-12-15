@echo off
title MOBA PRO - Mobile Launcher
cd /d "%~dp0"
echo ====================================================
echo   MOBA PRO - Starting Expo Mobile Server
echo   Scan the QR code with Expo Go on your phone
echo ====================================================
echo.

REM Clean up any stale Metro node process listening on port 8081
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8081 ^| findstr LISTENING') do (
  taskkill /F /PID %%a >nul 2>&1
)

cd /d "%~dp0apps\mobile"
call npx expo start --clear --port 8081

echo.
echo [INFO] Expo server stopped.
pause
