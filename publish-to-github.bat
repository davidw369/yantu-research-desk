@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================
echo   Publish Yantu Research Desk to GitHub
echo ============================================================
echo.
echo  Before running, make sure the empty repository exists:
echo  https://github.com/new?name=yantu-research-desk
echo  Create it WITHOUT README / .gitignore / license.
echo.
echo  The first push may open a browser window for GitHub sign-in.
echo.
pause

git init -b main
if errorlevel 1 goto :error

git remote remove origin 2>nul
git remote add origin https://github.com/davidw369/yantu-research-desk.git
if errorlevel 1 goto :error

git add -A
if errorlevel 1 goto :error

git commit -m "Publish Yantu local research desk with portable release workflow"
if errorlevel 1 (
  echo No new changes to commit, continuing with push.
)

git push -u origin main
if errorlevel 1 goto :error

echo.
echo Source uploaded. GitHub Actions will build yantu-portable.zip
echo and attach it to release v1.0.0 within a few minutes.
echo Releases: https://github.com/davidw369/yantu-research-desk/releases
echo.
pause
exit /b 0

:error
echo.
echo Publish failed. Check the messages above and try again.
pause
exit /b 1
