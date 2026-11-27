@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-portable.ps1"
if errorlevel 1 goto :error
echo.
echo Portable build finished. See yantu-portable.zip in the repository root.
pause
exit /b 0
:error
echo.
echo Build failed. Please make sure Node.js 20+ is installed and run "cd app && npm install" first.
pause
exit /b 1
