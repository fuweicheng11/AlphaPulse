"""05_upload_hdfs.py — 批量tar打包上传到HDFS ODS（快速版）"""
import paramiko, tarfile, io as stdio, os, sys
from datetime import datetime

sys.stdout = stdio.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

NODE1 = os.environ.get("SSH_HOST", "192.168.56.101")
SSH_USER = os.environ.get("SSH_USER", "bigdata")
SSH_PASSWORD = os.environ.get("SSH_PASSWORD", "")
HDFS_BIN = "/opt/module/hadoop/bin/hdfs"
HDFS_BASE = "/stock/ods"
DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "raw")

def ssh_cmd(ssh, cmd, t=30):
    stdin, stdout, stderr = ssh.exec_command(cmd, timeout=t)
    return stdout.read().decode(errors='replace'), stderr.read().decode(errors='replace')

def hdfs_put(ssh, local, remote_dir):
    """Upload a single file to HDFS"""
    fname = os.path.basename(local)
    tmp = f"/tmp/{fname}"
    sftp = ssh.open_sftp()
    sftp.put(local, tmp)
    sftp.close()
    ssh_cmd(ssh, f"{HDFS_BIN} dfs -put -f {tmp} {remote_dir}/{fname}")
    ssh_cmd(ssh, f"rm -f {tmp}")

def upload_tar(ssh, local_dir, hdfs_dir, name):
    """Tar a directory, upload, extract files on VM"""
    tar_path = f"/tmp/{name}.tar"
    local_tar = os.path.join(os.path.dirname(local_dir), f"{name}.tar")
    
    # Create tar locally
    print(f"  Packing {name}...")
    with tarfile.open(local_tar, "w") as tar:
        for f in sorted(os.listdir(local_dir)):
            if f.endswith(".csv"):
                tar.add(os.path.join(local_dir, f), arcname=f)
    
    size = os.path.getsize(local_tar) / 1024 / 1024
    print(f"  Uploading {name}.tar ({size:.1f} MB)...")
    
    # Upload tar
    sftp = ssh.open_sftp()
    sftp.put(local_tar, tar_path)
    sftp.close()
    
    # Extract on VM
    ssh_cmd(ssh, f"mkdir -p /tmp/{name}")
    ssh_cmd(ssh, f"tar -xf {tar_path} -C /tmp/{name}")
    
    # Upload each extracted file to HDFS
    out, _ = ssh_cmd(ssh, f"ls /tmp/{name}/*.csv | wc -l")
    count = int(out.strip() or 0)
    print(f"  Putting {count} files to HDFS {hdfs_dir}...")
    ssh_cmd(ssh, f"for f in /tmp/{name}/*.csv; do {HDFS_BIN} dfs -put -f \"$f\" {hdfs_dir}/; done", t=120)
    
    # Cleanup
    ssh_cmd(ssh, f"rm -rf {tar_path} /tmp/{name}")
    os.remove(local_tar)
    print(f"  [OK] {name} uploaded")

def main():
    print(f"[{datetime.now():%H:%M:%S}] Connecting...")
    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(NODE1, username=SSH_USER, password=SSH_PASSWORD, timeout=10)

    # Create dirs
    dirs = [f"{HDFS_BASE}/stock_list", f"{HDFS_BASE}/stock_daily",
            f"{HDFS_BASE}/stock_finance", f"{HDFS_BASE}/macro_index"]
    for d in dirs:
        ssh_cmd(ssh, f"{HDFS_BIN} dfs -mkdir -p {d}")

    # Upload summary files
    print("Uploading summary files...")
    hdfs_put(ssh, f"{DATA_DIR}/stock_list.csv", f"{HDFS_BASE}/stock_list")
    hdfs_put(ssh, f"{DATA_DIR}/stock_daily_all.csv", f"{HDFS_BASE}/stock_daily")
    hdfs_put(ssh, f"{DATA_DIR}/macro_index.csv", f"{HDFS_BASE}/macro_index")

    # Tar upload daily & finance
    upload_tar(ssh, f"{DATA_DIR}/daily", f"{HDFS_BASE}/stock_daily", "stock_daily")
    upload_tar(ssh, f"{DATA_DIR}/finance", f"{HDFS_BASE}/stock_finance", "stock_finance")

    # Verify
    out, _ = ssh_cmd(ssh, f"{HDFS_BIN} dfs -count -h {HDFS_BASE}/stock_daily")
    print(f"\nHDFS stock_daily: {out.strip()}")
    out, _ = ssh_cmd(ssh, f"{HDFS_BIN} dfs -count -h {HDFS_BASE}/stock_finance")
    print(f"HDFS stock_finance: {out.strip()}")

    ssh.close()
    print(f"\n[{datetime.now():%H:%M:%S}] Upload complete!")

if __name__ == "__main__":
    main()
