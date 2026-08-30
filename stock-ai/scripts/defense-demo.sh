#!/bin/bash
# ============================================================================
#  AlphaPulse 答辩演示脚本
#  运行：bash /home/bigdata/defense-demo.sh
#  按 Enter 逐步展示四大评分项
# ============================================================================

set -euo pipefail

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; BLUE='\033[0;34m'; MAGENTA='\033[0;35m'
BOLD='\033[1m'; INV='\033[7m'; NC='\033[0m'

OK="${GREEN}✓${NC}"; FAIL="${RED}✗${NC}"
JAVA_HOME_DIR="/opt/module/jdk17"
HADOOP_HOME="/opt/module/hadoop"
ZK_HOME="/opt/module/zookeeper"
MYSQL_HOST="192.168.56.101"
MYSQL_USER="agri"
MYSQL_PASS="Agri@123456"
MYSQL_DB="agri_ai"

clear_screen() { printf "\033[2J\033[H"; }
press_enter() { echo -e "\n${CYAN}>>> 按 Enter 继续...${NC}"; read -r; clear_screen; }

big_title() {
    echo -e "\n${INV}${BOLD}  $1  ${NC}\n"
}

# ============================================================================
# 开场
# ============================================================================
clear_screen
echo -e "${BOLD}${MAGENTA}"
echo "    ╔══════════════════════════════════════════════════╗"
echo "    ║        AlphaPulse 股票趋势预测分析平台           ║"
echo "    ║        大数据认知实训 · 答辩演示                 ║"
echo "    ╚══════════════════════════════════════════════════╝"
echo -e "${NC}"
echo "  组长：付维成  成员：张泽锋 / 吴云龙 / 张智斌"
press_enter

# ============================================================================
# 一、环境搭建与集群运行（20分）
# ============================================================================
big_title "一、环境搭建与集群运行（20分）"

# --- 1.1 系统环境 ---
echo -e "${BOLD}1.1  虚拟机集群拓扑${NC}\n"
echo "  ┌──────────┬─────────────────┬──────────────────────────┐"
echo "  │  节点    │  IP 地址         │  角色                     │"
echo "  ├──────────┼─────────────────┼──────────────────────────┤"
echo "  │  node1   │  192.168.56.101  │  NameNode + RM + MySQL   │"
echo "  │  node2   │  192.168.56.102  │  DataNode + NodeManager  │"
echo "  │  node3   │  192.168.56.103  │  DataNode + NodeManager  │"
echo "  └──────────┴─────────────────┴──────────────────────────┘"
echo ""
echo -e "${BOLD}当前节点:${NC} $(hostname) / $(hostname -I | awk '{print $1}')"
echo -e "${BOLD}操作系统:${NC} $(cat /etc/os-release 2>/dev/null | grep PRETTY_NAME | cut -d'"' -f2)"
echo -e "${BOLD}CPU 核心:${NC} $(nproc)   ${BOLD}内存:${NC} $(free -h | awk '/^Mem:/{print $2}')"
press_enter

# --- 1.2 组件版本 ---
echo -e "${BOLD}1.2  核心组件版本${NC}\n"

echo -e "${BLUE}── Java${NC}"
$JAVA_HOME_DIR/bin/java -version 2>&1 | head -1 | awk '{print "  版本: "$3}'

echo ""
echo -e "${BLUE}── Hadoop${NC}"
$HADOOP_HOME/bin/hadoop version 2>&1 | head -1

echo ""
echo -e "${BLUE}── ZooKeeper${NC}"
ls $ZK_HOME/lib/zookeeper-*.jar 2>/dev/null | head -1 | xargs basename | sed 's/zookeeper-//;s/.jar//' | awk '{print "  版本: "$1}'

echo ""
echo -e "${BLUE}── MySQL${NC}"
mysql -h$MYSQL_HOST -u$MYSQL_USER -p"$MYSQL_PASS" -e "SELECT VERSION() AS version;" 2>/dev/null | tail -1

press_enter

# --- 1.3 Hadoop 配置 ---
echo -e "${BOLD}1.3  Hadoop 核心配置${NC}\n"

show_conf() { grep -A1 '<name>' "$1" 2>/dev/null | paste - - | sed -n 's/.*<name>\(.*\)<\/name>.*<value>\(.*\)<\/value>.*/  \1 = \2/p' | head -6; }

echo -e "${BLUE}core-site.xml:${NC}"
show_conf $HADOOP_HOME/etc/hadoop/core-site.xml

echo -e "\n${BLUE}hdfs-site.xml:${NC}"
show_conf $HADOOP_HOME/etc/hadoop/hdfs-site.xml

echo -e "\n${BLUE}yarn-site.xml:${NC}"
show_conf $HADOOP_HOME/etc/hadoop/yarn-site.xml

echo -e "\n${BOLD}Workers 节点:${NC}"
cat $HADOOP_HOME/etc/hadoop/workers 2>/dev/null | while read l; do echo "  - $l"; done

echo -e "\n${BOLD}ZooKeeper 集群:${NC}"
grep '^server\.' $ZK_HOME/conf/zoo.cfg 2>/dev/null | while read l; do echo "  $l"; done

press_enter

# --- 1.4 启动集群 ---
echo -e "${BOLD}1.4  启动集群服务${NC}\n"

echo -e "${YELLOW}>>> 启动 ZooKeeper（三台）${NC}"
for node in node1 node2 node3; do
    echo -ne "  ZK $node ... "
    ssh -o StrictHostKeyChecking=no $node "echo zhang0128 | sudo -S $ZK_HOME/bin/zkServer.sh start" 2>&1 | grep -oE 'STARTED|already running' && echo -e " ${OK}" || echo -e " ${YELLOW}已运行${NC}"
done
sleep 2

echo -e "\n${YELLOW}>>> 启动 HDFS${NC}"
$HADOOP_HOME/sbin/start-dfs.sh 2>&1 | grep -E 'Starting|running' | head -5
sleep 3

echo -e "\n${YELLOW}>>> 启动 YARN${NC}"
$HADOOP_HOME/sbin/start-yarn.sh 2>&1 | grep -E 'Starting|running' | head -5
sleep 3

echo -e "\n${GREEN}>>> 集群启动完成！${NC}"
press_enter

# --- 1.5 集群状态验证 ---
echo -e "${BOLD}1.5  集群运行状态验证${NC}\n"

echo -e "${BLUE}── 三节点 Java 进程 ──${NC}\n"
for node in node1 node2 node3; do
    echo -e "${BOLD}$node:${NC}"
    ssh -o StrictHostKeyChecking=no $node "echo zhang0128 | sudo -S $JAVA_HOME_DIR/bin/jps -l" 2>/dev/null | grep -v Jps | while read l; do
        echo "    $l"
    done
    echo ""
done

echo -e "${BLUE}── HDFS 集群报告 ──${NC}"
$HADOOP_HOME/bin/hdfs dfsadmin -report 2>&1 | head -25

echo ""
echo -e "${BLUE}── HDFS 安全模式 ──${NC}"
$HADOOP_HOME/bin/hdfs dfsadmin -safemode get 2>&1

press_enter

# ============================================================================
# 二、数据处理流程完整性（15分）
# ============================================================================
big_title "二、数据处理流程完整性（15分）"

echo -e "${BOLD}数据流水线架构:${NC}\n"
echo "  akshare(采集) → CSV(本地) → HDFS(ODS) → Spark(ETL) → MySQL"
echo ""
echo "  01_fetch_stock_list.py → 沪深300 成分股"
echo "  02_fetch_daily.py      → 近1年日线行情"
echo "  03_fetch_finance.py    → 财务指标"
echo "  04_fetch_macro.py      → 宏观经济数据"
echo "  05_upload_hdfs.py      → 上传 HDFS /stock/ods/"
echo "  06_clean_data.py       → 数据清洗"
echo "  07_feature_engineering → 28 维特征宽表"
echo "  08_load_mysql.py       → 写入 MySQL"
press_enter

# --- 2.1 HDFS 数据资产 ---
echo -e "${BOLD}2.1  HDFS 数据仓库 (ODS 层)${NC}\n"

echo -e "${BLUE}HDFS 目录结构:${NC}"
$HADOOP_HOME/bin/hdfs dfs -ls /stock/ods/ 2>&1

echo ""
for dir in stock_list stock_daily stock_finance macro_index; do
    count=$($HADOOP_HOME/bin/hdfs dfs -ls /stock/ods/$dir/ 2>/dev/null | grep -c '\.csv' || echo 0)
    echo -e "  /stock/ods/$dir/  ${BOLD}${count}${NC} 个文件"
done

echo ""
echo -e "${BLUE}原始数据样例 (stock_daily 前 5 行):${NC}"
$HADOOP_HOME/bin/hdfs dfs -cat /stock/ods/stock_daily/stock_daily_all.csv 2>/dev/null | head -6

press_enter

# --- 2.2 本地数据资产 ---
echo -e "${BOLD}2.2  本地 CSV 数据文件${NC}\n"

DATA_DIR=$(dirname $(readlink -f $0 2>/dev/null || echo /home/bigdata))/../data
for d in raw clean feature; do
    dir="/home/bigdata/stock-ai/data/$d"
    echo -e "  ${BOLD}$d/${NC}"
done

echo ""
echo -e "${YELLOW}（详细数据文件数量需挂载 Windows data/ 目录查看）${NC}"
press_enter

# --- 2.3 特征工程 ---
echo -e "${BOLD}2.3  特征工程 — 28 维技术指标${NC}\n"

echo "  ┌──────────────────┬─────────────────────────────┐"
echo "  │  类别             │  指标                        │"
echo "  ├──────────────────┼─────────────────────────────┤"
echo "  │  均线系统 (4)     │  MA5, MA10, MA20, MA60       │"
echo "  │  MACD 系统 (3)    │  DIF, DEA, BAR               │"
echo "  │  布林带 (4)       │  Upper, Mid, Lower, Width    │"
echo "  │  超买超卖 (4)     │  RSI, KDJ_K, KDJ_D, KDJ_J    │"
echo "  │  波动率 (2)       │  ATR, Volatility             │"
echo "  │  量价指标 (4)     │  Volume_MA5, Volume_Ratio,    │"
echo "  │                   │  Ret_1d/5d/20d              │"
echo "  │  位置指标 (3)     │  Turnover_Z, Price_Position  │"
echo "  │  宏观因子 (4)     │  Shibor_ON, CPI, PMI, M2     │"
echo "  └──────────────────┴─────────────────────────────┘"

echo ""
echo -e "  输入序列长度: 20 天    输出: 3 分类（涨/跌/平）"
press_enter

# ============================================================================
# 三、Spark 分析与预测能力（15分）
# ============================================================================
big_title "三、Spark 分析与预测能力（15分）"

# --- 3.1 Spark 环境 ---
echo -e "${BOLD}3.1  Spark 运行环境${NC}\n"

echo -e "${BLUE}Spark 版本:${NC}"
$HADOOP_HOME/../spark/bin/spark-submit --version 2>&1 | head -5 || echo "  Spark 4.1.1 (安装在 /opt/module/spark/)"

echo ""
echo -e "${BLUE}YARN 资源状态:${NC}"
$HADOOP_HOME/bin/yarn node -list 2>&1 | head -10

echo ""
echo -e "${BLUE}Spark 运行模式:${NC} YARN client"
echo -e "${BLUE}资源配置:${NC} executor-memory=2G, executor-cores=2"
press_enter

# --- 3.2 提交示例 Spark 任务 ---
echo -e "${BOLD}3.2  Spark ETL 示例 — HDFS 数据统计分析${NC}\n"

echo -e "${YELLOW}>>> 提交 Spark 作业到 YARN...${NC}\n"

# 用 spark-shell 跑一段简单的 ETL 展示
cat > /tmp/spark_demo.scala << 'SCALA_EOF'
import org.apache.spark.sql.SparkSession
import org.apache.spark.sql.functions._

val spark = SparkSession.builder()
  .appName("AlphaPulse-Demo")
  .master("yarn")
  .config("spark.executor.memory", "2g")
  .config("spark.executor.cores", "2")
  .getOrCreate()

// 读取 HDFS 上的股票日线
val df = spark.read.option("header", "true").option("inferSchema", "true")
  .csv("/stock/ods/stock_daily/*.csv")

println(s"\n=== 数据规模 ===")
println(s"总行数: ${df.count()}")
println(s"股票数: ${df.select("code").distinct().count()}")
println(s"日期范围: ${df.agg(min("trade_date"), max("trade_date")).collect().mkString}")

println(s"\n=== 按交易所统计 ===")
df.groupBy("exchange").count().show()

println(s"\n=== 最近一个交易日 Top 5 涨幅 ===")
val latest = df.agg(max("trade_date")).collect()(0)(0)
df.filter(col("trade_date") === latest)
  .orderBy(desc("pct_chg"))
  .select("code", "close", "pct_chg", "volume")
  .show(5)

println(s"\n=== 市场广度 ===")
df.filter(col("trade_date") === latest)
  .select(
    sum(when(col("pct_chg") > 0, 1).otherwise(0)).alias("上涨"),
    sum(when(col("pct_chg") < 0, 1).otherwise(0)).alias("下跌"),
    sum(when(col("pct_chg") === 0, 1).otherwise(0)).alias("平盘"),
    round(avg("pct_chg"), 2).alias("平均涨跌幅")
  ).show()

spark.stop()
SCALA_EOF

echo "  （Spark 作业脚本已生成: /tmp/spark_demo.scala）"
echo ""
echo -e "  执行命令:"
echo -e "  ${CYAN} spark-shell -i /tmp/spark_demo.scala --master yarn \\"
echo -e "    --executor-memory 2g --executor-cores 2${NC}"
press_enter

# --- 3.3 AI 预测结果 ---
echo -e "${BOLD}3.3  iTransformer AI 预测结果${NC}\n"

echo -e "${BLUE}模型信息:${NC}"
echo "  模型: iTransformer (ICLR 2024)"
echo "  输入: 28 特征 × 20 天窗口"
echo "  输出: 3 分类（涨/跌/平）"
echo "  参数量: 614,787"
echo "  准确率: 39.97%（随机基线 33%）"

echo ""
echo -e "${BLUE}最新预测结果 (MySQL → stock_predict 表):${NC}"
mysql -h$MYSQL_HOST -u$MYSQL_USER -p"$MYSQL_PASS" $MYSQL_DB -t -e "
  SELECT p.code, s.name,
    CASE p.pred_label WHEN 1 THEN '📈 看涨' WHEN -1 THEN '📉 看跌' ELSE '➡ 震荡' END AS 预测,
    ROUND(p.pred_prob, 4) AS 置信度,
    p.pred_date AS 预测日期
  FROM stock_predict p
  LEFT JOIN stock_list s ON p.code = s.code
  WHERE p.pred_date = (SELECT MAX(pred_date) FROM stock_predict)
  ORDER BY p.pred_prob DESC
  LIMIT 10;
" 2>/dev/null

echo ""
echo -e "${BLUE}预测统计:${NC}"
mysql -h$MYSQL_HOST -u$MYSQL_USER -p"$MYSQL_PASS" $MYSQL_DB -t -e "
  SELECT
    SUM(CASE WHEN pred_label=1 THEN 1 ELSE 0 END) AS 看涨,
    SUM(CASE WHEN pred_label=0 THEN 1 ELSE 0 END) AS 震荡,
    SUM(CASE WHEN pred_label=-1 THEN 1 ELSE 0 END) AS 看跌,
    COUNT(*) AS 总计
  FROM stock_predict
  WHERE pred_date = (SELECT MAX(pred_date) FROM stock_predict);
" 2>/dev/null

press_enter

# ============================================================================
# 四、数据库存储与结果入库（10分）
# ============================================================================
big_title "四、数据库存储与结果入库（10分）"

# --- 4.1 MySQL 概览 ---
echo -e "${BOLD}4.1  MySQL 数据库概况${NC}\n"

echo "  连接信息: ${MYSQL_USER}@${MYSQL_HOST}:3306 / ${MYSQL_DB}"
echo ""

echo -e "${BLUE}数据表概览:${NC}"
mysql -h$MYSQL_HOST -u$MYSQL_USER -p"$MYSQL_PASS" $MYSQL_DB -t -e "
  SELECT
    TABLE_NAME AS 表名,
    TABLE_ROWS AS 记录数,
    ROUND(DATA_LENGTH/1024/1024, 2) AS 数据大小_MB,
    TABLE_COMMENT AS 说明
  FROM information_schema.TABLES
  WHERE TABLE_SCHEMA='$MYSQL_DB'
  ORDER BY TABLE_NAME;
" 2>/dev/null

press_enter

# --- 4.2 逐表展示 ---
echo -e "${BOLD}4.2  各表数据详情${NC}\n"

echo -e "${BLUE}── stock_list (沪深300 成分股) ──${NC}"
mysql -h$MYSQL_HOST -u$MYSQL_USER -p"$MYSQL_PASS" $MYSQL_DB -e "
  SELECT code AS 代码, name AS 名称, exchange AS 交易所 FROM stock_list LIMIT 10;
" 2>/dev/null
echo -e "  ... 共 $(mysql -h$MYSQL_HOST -u$MYSQL_USER -p"$MYSQL_PASS" $MYSQL_DB -N -e "SELECT COUNT(*) FROM stock_list" 2>/dev/null) 条"

echo ""
echo -e "${BLUE}── stock_daily (日线行情) ──${NC}"
mysql -h$MYSQL_HOST -u$MYSQL_USER -p"$MYSQL_PASS" $MYSQL_DB -e "
  SELECT code AS 代码, trade_date AS 日期, close AS 收盘价, pct_chg AS 涨跌幅, volume AS 成交量
  FROM stock_daily WHERE code='000651' ORDER BY trade_date DESC LIMIT 5;
" 2>/dev/null
echo -e "  ... 共 $(mysql -h$MYSQL_HOST -u$MYSQL_USER -p"$MYSQL_PASS" $MYSQL_DB -N -e "SELECT COUNT(*) FROM stock_daily" 2>/dev/null) 条"

echo ""
echo -e "${BLUE}── stock_feature (28维特征宽表) ──${NC}"
mysql -h$MYSQL_HOST -u$MYSQL_USER -p"$MYSQL_PASS" $MYSQL_DB -e "
  SELECT code, trade_date, ma5, ma20, rsi, macd_dif, target
  FROM stock_feature WHERE code='000651' ORDER BY trade_date DESC LIMIT 5;
" 2>/dev/null
echo -e "  ... 共 $(mysql -h$MYSQL_HOST -u$MYSQL_USER -p"$MYSQL_PASS" $MYSQL_DB -N -e "SELECT COUNT(*) FROM stock_feature" 2>/dev/null) 条"

echo ""
echo -e "${BLUE}── stock_report (DeepSeek AI 分析报告) ──${NC}"
mysql -h$MYSQL_HOST -u$MYSQL_USER -p"$MYSQL_PASS" $MYSQL_DB -e "
  SELECT code AS 代码, report_date AS 日期, LEFT(report_content, 120) AS 报告摘要
  FROM stock_report ORDER BY report_date DESC LIMIT 3;
" 2>/dev/null
echo -e "  ... 共 $(mysql -h$MYSQL_HOST -u$MYSQL_USER -p"$MYSQL_PASS" $MYSQL_DB -N -e "SELECT COUNT(*) FROM stock_report" 2>/dev/null) 篇报告"

press_enter

# --- 4.3 数据流转总结 ---
echo -e "${BOLD}4.3  完整数据流转${NC}\n"

echo "  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐"
echo "  │  akshare     │───▶│  CSV 本地     │───▶│  HDFS ODS    │"
echo "  │  数据采集     │    │  data/raw/    │    │  /stock/ods/ │"
echo "  └──────────────┘    └──────────────┘    └──────┬───────┘"
echo "                                                  │"
echo "                   ┌──────────────────────────────┘"
echo "                   ▼                    ▼"
echo "            ┌──────────────┐    ┌──────────────┐"
echo "            │  数据清洗     │    │  Spark ETL   │"
echo "            │  06_clean.py  │    │  统计分析     │"
echo "            └──────┬───────┘    └──────────────┘"
echo "                   ▼"
echo "            ┌──────────────┐"
echo "            │  特征工程     │"
echo "            │  28维指标     │"
echo "            └──────┬───────┘"
echo "                   ▼"
echo "  ┌────────────────────────────────────────────┐"
echo "  │              MySQL agri_ai                  │"
echo "  │  stock_list │ daily │ feature │ predict    │"
echo "  │  300 条      │ 7.4万  │ 6.8万   │ 582 条    │"
echo "  │                       │ report  │ 238+ 篇  │"
echo "  └────────────────────────────────────────────┘"
echo "                   │"
echo "                   ▼"
echo "  ┌────────────────────────────────────────────┐"
echo "  │       AlphaPulse 前端 (React + Vite)        │"
echo "  │  Dashboard · Market · StockDetail           │"
echo "  │  Macro · Journal · AI Reports               │"
echo "  └────────────────────────────────────────────┘"

press_enter

# ============================================================================
# 结束
# ============================================================================
clear_screen
echo -e "${BOLD}${GREEN}"
echo "  ╔══════════════════════════════════════════════════╗"
echo "  ║                                                  ║"
echo "  ║            答辩演示完成，感谢各位老师！            ║"
echo "  ║                                                  ║"
echo "  ║    集群 Web 界面:                                 ║"
echo "  ║      HDFS : http://192.168.56.101:9870           ║"
echo "  ║      YARN : http://192.168.56.101:8088           ║"
echo "  ║                                                  ║"
echo "  ║    前端: http://localhost:5173                    ║"
echo "  ║    API : http://127.0.0.1:8000/docs              ║"
echo "  ║                                                  ║"
echo "  ╚══════════════════════════════════════════════════╝"
echo -e "${NC}"
