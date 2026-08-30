"""启动HDFS/YARN集群服务"""
import os, paramiko, time, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

SSH_HOST = os.environ.get("SSH_HOST", "192.168.56.101")
SSH_USER = os.environ.get("SSH_USER", "bigdata")
SSH_PASSWORD = os.environ.get("SSH_PASSWORD", "")

def run(ssh, cmd, timeout=30):
    stdin, stdout, stderr = ssh.exec_command(cmd, timeout=timeout)
    out = stdout.read().decode(errors='replace')
    err = stderr.read().decode(errors='replace')
    return out, err

def start_node1():
    print("Connecting to node1...")
    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(SSH_HOST, username=SSH_USER, password=SSH_PASSWORD, timeout=10)
    
    # Use sudo (bigdata might have sudo rights)
    # Or try interactive shell for su
    print("Starting Zookeeper (all 3 nodes)...")
    # Try sudo first
    for host in ["node1", "node2", "node3"]:
        cmd = f"ssh -o StrictHostKeyChecking=no {host} '/opt/module/zookeeper/bin/zkServer.sh start' 2>&1"
        out, err = run(ssh, cmd)
        print(f"  ZK {host}: {out.strip()[:100]}")
    
    time.sleep(3)
    
    print("Starting HDFS...")
    cmd = f"echo {SSH_PASSWORD} | sudo -S /opt/module/hadoop/sbin/start-dfs.sh 2>&1"
    out, err = run(ssh, cmd)
    print(f"  HDFS: {out.strip()[:200]}")
    
    time.sleep(5)
    
    print("Starting YARN...")
    cmd = f"echo {SSH_PASSWORD} | sudo -S /opt/module/hadoop/sbin/start-yarn.sh 2>&1"
    out, err = run(ssh, cmd)
    print(f"  YARN: {out.strip()[:200]}")
    
    time.sleep(3)
    
    # Check jps
    out, err = run(ssh, f"echo {SSH_PASSWORD} | sudo -S /opt/module/jdk17/bin/jps -l 2>&1")
    print(f"\n=== jps ===\n{out[:500]}")
    
    # Check HDFS
    out, err = run(ssh, "/opt/module/hadoop/bin/hdfs dfsadmin -report 2>&1 | head -10")
    print(f"\n=== HDFS Report ===\n{out[:500]}")
    
    ssh.close()

if __name__ == "__main__":
    start_node1()
