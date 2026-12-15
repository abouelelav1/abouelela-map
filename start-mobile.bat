@echo off
chcp 65001 >nul
title ABOUELELA MAP - Mobile Launcher

cd /d "%~dp0"

if not exist "package.json" (
    echo [ERROR] Please place start-mobile.bat inside the abouelela-map project folder.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [INFO] Installing dependencies for the first time...
    call npm install
    if errorlevel 1 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
)

set PORT=8081
for /f %%P in ('powershell -NoProfile -Command "$p=8081; while (Get-NetTCPConnection -LocalPort $p -ErrorAction SilentlyContinue) { $p++ }; $p"') do set PORT=%%P

echo ==================================================
echo   ABOUELELA MAP - Starting Expo on port %PORT%
echo   Scan the QR code with Expo Go on your phone
echo ==================================================
echo.

cd /d "%~dp0apps\mobile"
call npx expo start --clear --port %PORT%

echo.
echo [INFO] Expo server stopped.
pause
