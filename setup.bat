@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\download-data.ps1"
if errorlevel 1 goto :error
cd /d "%~dp0app"
echo Installing dependencies...
call npm install --no-audit --no-fund
if errorlevel 1 goto :error
echo Starting Yantu Research Desk...
call npm start
exit /b 0
:error
echo.
echo Failed to install dependencies. Please install Node.js 20+ and try again.
pause
exit /b 1
