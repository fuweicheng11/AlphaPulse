@echo off
echo Starting BrowserTools Server... > C:\Users\ZhangZF\1\bts_result.txt
start "BrowserToolsServer" /min cmd /c "npx @agentdeskai/browser-tools-server@latest > C:\Users\ZhangZF\1\bts_server.log 2>&1"
echo Waiting 15 seconds for server to start... >> C:\Users\ZhangZF\1\bts_result.txt
timeout /t 15 /nobreak >nul
echo Checking ports... >> C:\Users\ZhangZF\1\bts_result.txt
netstat -ano | findstr ":302" >> C:\Users\ZhangZF\1\bts_result.txt 2>&1
echo. >> C:\Users\ZhangZF\1\bts_result.txt
echo === Server Log === >> C:\Users\ZhangZF\1\bts_result.txt
type C:\Users\ZhangZF\1\bts_server.log >> C:\Users\ZhangZF\1\bts_result.txt 2>&1
echo Done >> C:\Users\ZhangZF\1\bts_result.txt