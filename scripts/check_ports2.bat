@echo off
cd /d "c:\Users\ZhangZF\1\alphapulse"
echo === Checking port 5173 ===
netstat -ano | findstr ":5173" | findstr "LISTENING"
echo === Checking port 8000 ===
netstat -ano | findstr ":8000" | findstr "LISTENING"
pause
