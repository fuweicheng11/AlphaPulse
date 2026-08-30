@echo off
cd /d c:\Users\ZhangZF\1\alphapulse
echo Installing dependencies...
call npm install
echo Starting dev server...
call npm run dev
pause
