@echo off
echo ============================================
echo  AlphaPulse Frontend Launcher
echo ============================================
echo.

cd /d c:\Users\ZhangZF\1\alphapulse

echo [1/2] Installing missing dependencies (jszip, react-simple-typewriter)...
call npm install
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: npm install failed!
    pause
    exit /b 1
)
echo.

echo [2/2] Starting Vite dev server...
echo.
echo ============================================
echo  Frontend URL: http://localhost:5173/
echo ============================================
echo.
call npx vite --host
pause
