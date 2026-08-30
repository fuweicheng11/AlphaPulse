"""Helper: batch upload extracted files from VM /tmp to HDFS"""
import os, paramiko, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

def batch_upload(ssh, name, total, batch=50):
    for start in range(0, total, batch):
        end = min(start + batch, total)
        cmd = f"cd /tmp/{name}; i=0; for f in *.csv; do if [ $i -ge {start} ] && [ $i -lt {end} ]; then /opt/module/hadoop/bin/hdfs dfs -put -f $f /stock/ods/{name}/ 2>/dev/null; fi; i=`expr $i + 1`; done; echo ok"
        stdin, stdout, stderr = ssh.exec_command(cmd, timeout=60)
        res = stdout.read().decode(errors='replace').strip()
        print(f"  [{name}] batch {start}-{end}: {res}")

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(os.environ.get("SSH_HOST", "192.168.56.101"), username=os.environ.get("SSH_USER", "bigdata"), password=os.environ.get("SSH_PASSWORD", ""), timeout=10)

print("Uploading stock_daily...")
batch_upload(ssh, "stock_daily", 291)

print("Uploading stock_finance...")
batch_upload(ssh, "stock_finance", 300)

# Verify
stdin, stdout, stderr = ssh.exec_command("/opt/module/hadoop/bin/hdfs dfs -count /stock/ods/stock_daily", timeout=15)
print(f"\nHDFS stock_daily: {stdout.read().decode().strip()}")
stdin, stdout, stderr = ssh.exec_command("/opt/module/hadoop/bin/hdfs dfs -count /stock/ods/stock_finance", timeout=15)
print(f"HDFS stock_finance: {stdout.read().decode().strip()}")

ssh.close()
print("Done!")
