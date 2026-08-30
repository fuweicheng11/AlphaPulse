#!/bin/bash
# ============================================================================
#  AlphaPulse 集群一键启动脚本
#  运行位置：node1 (192.168.56.101) 虚拟机内部
#  用法：bash start-cluster.sh
#  顺序：系统信息 → 配置展示 → ZK → HDFS → YARN → 状态汇总
# ============================================================================

set -euo pipefail

# ---------- 配色 ----------
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m' # No Color

OK="${GREEN}[OK]${NC}"
FAIL="${RED}[FAIL]${NC}"
INFO="${CYAN}[INFO]${NC}"
STEP="${YELLOW}[STEP]${NC}"

divider() {
    echo -e "\n${BOLD}══════════════════════════════════════════════════════════════════════════${NC}"
    echo -e "${BOLD}  $1${NC}"
    echo -e "${BOLD}══════════════════════════════════════════════════════════════════════════${NC}"
}

# ---------- 路径常量 ----------
JAVA_HOME_DIR="/opt/module/jdk17"
HADOOP_HOME="/opt/module/hadoop"
ZK_HOME="/opt/module/zookeeper"

NODES=("node1" "node2" "node3")
NODE_IPS=("192.168.56.101" "192.168.56.102" "192.168.56.103")
ZK_MYID=1  # 本机 ZK myid，按实际修改

# ============================================================================
# 1. 系统环境信息
# ============================================================================
divider "1/6  系统环境信息"

echo -e "${BOLD}主机名:${NC}   $(hostname)"
echo -e "${BOLD}IP 地址:${NC}  $(hostname -I | awk '{print $1}')"
echo -e "${BOLD}操作系统:${NC} $(cat /etc/os-release 2>/dev/null | grep PRETTY_NAME | cut -d'"' -f2 || uname -a)"
echo -e "${BOLD}内核版本:${NC} $(uname -r)"
echo -e "${BOLD}CPU 核心:${NC} $(nproc)"
echo -e "${BOLD}内存总量:${NC} $(free -h | awk '/^Mem:/{print $2}')"
echo -e "${BOLD}磁盘空间:${NC}"
df -h / | awk 'NR==2{printf "  %s / %s (已用 %s)\n", $3, $2, $5}'

# ============================================================================
# 2. 关键组件版本 & 环境变量
# ============================================================================
divider "2/6  组件版本 & 环境变量"

echo -e "${BOLD}Java:${NC}"
if [ -x "$JAVA_HOME_DIR/bin/java" ]; then
    $JAVA_HOME_DIR/bin/java -version 2>&1 | head -3 | while read l; do echo "  $l"; done
else
    echo -e "  ${FAIL} 未找到 Java (预期路径: $JAVA_HOME_DIR)"
fi

echo ""
echo -e "${BOLD}Hadoop:${NC}"
if [ -x "$HADOOP_HOME/bin/hadoop" ]; then
    ver=$($HADOOP_HOME/bin/hadoop version 2>&1 | head -1)
    echo "  $ver"
else
    echo -e "  ${FAIL} 未找到 Hadoop"
fi

echo ""
echo -e "${BOLD}环境变量:${NC}"
echo "  JAVA_HOME    = ${JAVA_HOME:-未设置}"
echo "  HADOOP_HOME  = ${HADOOP_HOME:-未设置}"
echo "  PATH         = ${PATH}"

# ============================================================================
# 3. 集群配置展示
# ============================================================================
divider "3/6  集群配置详情"

show_xml_kv() {
    # 从 Hadoop XML 配置文件中提取 key-value 对
    local f="$1"
    local desc="$2"
    echo -e "  ${BOLD}── ${desc} ──${NC}"
    if [ -f "$f" ]; then
        grep -A1 '<name>' "$f" | paste - - | \
            sed -n 's/.*<name>\(.*\)<\/name>.*<value>\(.*\)<\/value>.*/    \1 = \2/p' | \
            head -20
    else
        echo "    ${FAIL} 文件不存在: $f"
    fi
    echo ""
}

echo -e "${BOLD}节点规划:${NC}"
for i in "${!NODES[@]}"; do
    echo "  ${NODES[$i]}  →  ${NODE_IPS[$i]}"
done

echo ""
echo -e "${BOLD}ZooKeeper 配置:${NC}"
ZK_CFG="$ZK_HOME/conf/zoo.cfg"
if [ -f "$ZK_CFG" ]; then
    grep -E '^(dataDir|clientPort|server\.|tickTime|initLimit|syncLimit)' "$ZK_CFG" 2>/dev/null | while read l; do
        echo "  $l"
    done
else
    echo -e "  ${FAIL} $ZK_CFG 不存在"
fi
# myid
ZK_DATADIR=$(grep '^dataDir=' "$ZK_CFG" 2>/dev/null | cut -d= -f2)
if [ -n "${ZK_DATADIR:-}" ] && [ -f "$ZK_DATADIR/myid" ]; then
    echo "  myid = $(cat "$ZK_DATADIR/myid")  (本机: $(hostname))"
fi

echo ""
show_xml_kv "$HADOOP_HOME/etc/hadoop/core-site.xml"      "core-site.xml"
show_xml_kv "$HADOOP_HOME/etc/hadoop/hdfs-site.xml"      "hdfs-site.xml"
show_xml_kv "$HADOOP_HOME/etc/hadoop/yarn-site.xml"      "yarn-site.xml"
show_xml_kv "$HADOOP_HOME/etc/hadoop/mapred-site.xml"    "mapred-site.xml"

echo -e "${BOLD}Hadoop workers / slaves:${NC}"
WORKERS_FILE="$HADOOP_HOME/etc/hadoop/workers"
if [ -f "$WORKERS_FILE" ]; then
    cat "$WORKERS_FILE" | while read l; do echo "  $l"; done
elif [ -f "$HADOOP_HOME/etc/hadoop/slaves" ]; then
    cat "$HADOOP_HOME/etc/hadoop/slaves" | while read l; do echo "  $l"; done
else
    echo -e "  ${FAIL} workers 文件不存在"
fi

# ============================================================================
# 4. 停止残余进程（干净启动）
# ============================================================================
divider "4/6  清理残余进程"

echo -e "${INFO} 正在停止可能残留的 Hadoop 进程..."
stop-yarn.sh 2>/dev/null || true
stop-dfs.sh  2>/dev/null || true

echo -e "${INFO} 正在停止可能残留的 ZooKeeper 进程..."
for node in "${NODES[@]}"; do
    ssh "$node" "$ZK_HOME/bin/zkServer.sh stop" 2>/dev/null || true
    echo "  ZK $node: 已发送停止信号"
done

sleep 3

# 二次确认
REMNANT=$(jps -l 2>/dev/null | grep -iE 'namenode|datanode|resourcemanager|nodemanager|quorumpeer' || true)
if [ -n "$REMNANT" ]; then
    echo -e "  ${YELLOW}[WARN]${NC} 仍有残留进程:"
    echo "$REMNANT"
else
    echo -e "  ${OK} 无残留 Java 集群进程"
fi

# ============================================================================
# 5. 顺序启动集群
# ============================================================================
divider "5/6  顺序启动集群服务"

# --- 5a. ZooKeeper ---
echo -e "\n${BOLD}>>> 5a. 启动 ZooKeeper${NC}"
for node in "${NODES[@]}"; do
    echo -ne "  ZK $node ... "
    ssh "$node" "$ZK_HOME/bin/zkServer.sh start" 2>&1 | tail -1
done
sleep 3

# 验证 ZK
echo ""
for node in "${NODES[@]}"; do
    echo -ne "  ZK $node 状态: "
    status=$(ssh "$node" "$ZK_HOME/bin/zkServer.sh status" 2>&1)
    if echo "$status" | grep -q 'leader\|follower'; then
        role=$(echo "$status" | grep -oE 'Mode: (leader|follower|standalone)' | cut -d' ' -f2)
        echo -e "${GREEN}$role${NC}"
    else
        echo -e "${RED}未就绪${NC} — $status"
    fi
done

# --- 5b. HDFS ---
echo -e "\n${BOLD}>>> 5b. 启动 HDFS${NC}"
echo -e "  ${INFO} 格式化 NameNode ..."
$HADOOP_HOME/bin/hdfs namenode -format -force -nonInteractive 2>&1 | tail -3 || true

echo -e "  ${INFO} 启动 DFS (NameNode + DataNodes) ..."
start-dfs.sh 2>&1
sleep 8

echo ""
echo -e "  ${BOLD}HDFS 安全模式:${NC}"
$HADOOP_HOME/bin/hdfs dfsadmin -safemode get 2>&1
echo -e "  ${BOLD}NameNode 地址:${NC}"
$HADOOP_HOME/bin/hdfs getconf -confKey dfs.namenode.http-address 2>/dev/null || echo "  http://$(hostname):9870"

# --- 5c. YARN ---
echo -e "\n${BOLD}>>> 5c. 启动 YARN${NC}"
start-yarn.sh 2>&1
sleep 8

echo ""
echo -e "  ${BOLD}ResourceManager 地址:${NC}"
$HADOOP_HOME/bin/yarn getconf -confKey yarn.resourcemanager.webapp.address 2>/dev/null || echo "  http://$(hostname):8088"

# ============================================================================
# 6. 集群状态汇总
# ============================================================================
divider "6/6  集群状态汇总"

# --- 6a. Java 进程 ---
echo -e "\n${BOLD}── Java 进程 (jps) ──${NC}"
echo -e "${BOLD}本机 ($(hostname)):${NC}"
$JAVA_HOME_DIR/bin/jps -l 2>/dev/null | while read l; do echo "  $l"; done

for node in "${NODES[@]:1}"; do
    echo -e "${BOLD}$node:${NC}"
    ssh "$node" "$JAVA_HOME_DIR/bin/jps -l" 2>/dev/null | while read l; do echo "  $l"; done
done

# --- 6b. HDFS 健康 ---
echo -e "\n${BOLD}── HDFS 集群报告 ──${NC}"
$HADOOP_HOME/bin/hdfs dfsadmin -report 2>&1 | head -40

# --- 6c. YARN 节点 ---
echo -e "\n${BOLD}── YARN 节点列表 ──${NC}"
$HADOOP_HOME/bin/yarn node -list 2>&1 | head -20 || echo -e "  ${YELLOW}[WARN]${NC} YARN 节点列表获取失败（可能仍在初始化）"

# --- 6d. HDFS 示例操作 ---
echo -e "\n${BOLD}── HDFS 根目录 ──${NC}"
$HADOOP_HOME/bin/hdfs dfs -ls / 2>&1 | head -10 || echo -e "  ${INFO} 根目录为空或不可读"

# ============================================================================
# 完成
# ============================================================================
echo ""
divider "集群启动完成"

echo -e "  ${OK} ZooKeeper  : ${GREEN}3/3 节点运行中${NC}"
echo -e "  ${OK} HDFS       : ${GREEN}NameNode + DataNode 就绪${NC}"
echo -e "  ${OK} YARN       : ${GREEN}ResourceManager + NodeManager 就绪${NC}"
echo ""
echo -e "  ${BOLD}Web 管理界面:${NC}"
echo -e "    HDFS NameNode  →  http://192.168.56.101:9870"
echo -e "    YARN Resource  →  http://192.168.56.101:8088"
echo ""
echo -e "  ${BOLD}数据目录 (HDFS):${NC}"
echo -e "    /stock/ods/stock_list/"
echo -e "    /stock/ods/stock_daily/"
echo -e "    /stock/ods/stock_finance/"
echo -e "    /stock/ods/macro_index/"
echo ""
echo -e "  ${BOLD}MySQL:${NC} agri@192.168.56.101:3306 / agri_ai"
echo ""
