const { spawn } = require('child_process');
const fs = require('fs');

// Launch browser-tools-server as a detached process
const child = spawn('cmd', ['/c', 'npx', '@agentdeskai/browser-tools-server@latest'], {
  detached: true,
  stdio: 'ignore',
  shell: true
});

child.unref();

// Write PID to file immediately
fs.writeFileSync('C:\\Users\\ZhangZF\\1\\bts_launched.txt', `Launched PID: ${child.pid}\nTimestamp: ${new Date().toISOString()}\n`);

// Wait 12 seconds then check ports
setTimeout(() => {
  const { execSync } = require('child_process');
  let result = '';
  try {
    const netstat = execSync('netstat -ano', { encoding: 'utf8' });
    const ports302 = netstat.split('\n').filter(l => l.match(/:302\d.*LISTENING/));
    result += `Ports 302x LISTENING:\n${ports302.length > 0 ? ports302.join('\n') : 'NONE FOUND'}\n\n`;
    
    // Also check all 302x ports (any state)
    const all302 = netstat.split('\n').filter(l => l.includes(':302'));
    result += `All 302x entries:\n${all302.length > 0 ? all302.join('\n') : 'NONE'}\n`;
  } catch(e) {
    result += `Error: ${e.message}\n`;
  }
  
  fs.appendFileSync('C:\\Users\\ZhangZF\\1\\bts_launched.txt', result);
  console.log(result);
}, 12000);