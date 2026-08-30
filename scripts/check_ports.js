const { execSync } = require('child_process');
const fs = require('fs');

const result = { timestamp: new Date().toISOString() };

try {
  const netstat = execSync('netstat -ano', { encoding: 'utf8' });
  const lines = netstat.split('\n').filter(l => l.match(/:302\d/));
  result.ports_302x = lines.length > 0 ? lines : ['None found'];
  
  const allListening = netstat.split('\n').filter(l => l.includes('LISTENING'));
  result.total_listening_ports = allListening.length;
  result.listing_sample = allListening.slice(0, 20);
} catch (e) {
  result.error = e.message;
}

fs.writeFileSync('C:\\Users\\ZhangZF\\1\\port_status.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));