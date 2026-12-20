@echo off
cd /d "%~dp0"
if exist "%LOCALAPPDATA%\Programs\nodejs" set "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"
if exist "C:\Program Files\nodejs" set "PATH=C:\Program Files\nodejs;%PATH%"
echo ========================================================
echo Cobb Store Intelligence System
echo ========================================================
echo.
echo Starting your servers safely in the background...
call npx pm2 start ecosystem.config.js
call npx pm2 save >nul 2>&1
timeout /t 2 /nobreak >nul
echo.
echo Checking server status...
call npx pm2 list
echo.
echo Opening your live dashboard in the browser...
start https://cobb-ui.vercel.app
echo.
echo You can safely close this window.
pause
