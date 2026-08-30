@echo off
echo Starting BrowserTools Server in background...
start "BrowserToolsServer" /min cmd /c "npx @agentdeskai/browser-tools-server@latest > C:\Users\ZhangZF\1\server_output.log 2>&1"
echo Waiting 25 seconds for server to initialize...
ping -n 25 127.0.0.1 >nul
echo Checking ports... > C:\Users\ZhangZF\1\port_check.txt
echo === Port Check === >> C:\Users\ZhangZF\1\port_check.txt
netstat -ano | findstr ":302" >> C:\Users\ZhangZF\1\port_check.txt 2>&1
echo === Server Output === >> C:\Users\ZhangZF\1\port_check.txt
type C:\Users\ZhangZF\1\server_output.log >> C:\Users\ZhangZF\1\port_check.txt 2>&1
echo Done. Results written to port_check.txt