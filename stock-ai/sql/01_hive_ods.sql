-- 01_hive_ods.sql — 股票趋势预测平台 ODS 层建表 DDL
-- 执行方式: hive -f sql/01_hive_ods.sql
-- 前提: HDFS 目录已创建 /stock/ods/

-- ============================================
-- 1. 股票列表维表
-- ============================================
CREATE DATABASE IF NOT EXISTS stock_ods;
USE stock_ods;

DROP TABLE IF EXISTS ods_stock_list;
CREATE EXTERNAL TABLE ods_stock_list (
    code         STRING COMMENT '股票代码',
    name         STRING COMMENT '股票名称',
    exchange     STRING COMMENT '交易所',
    update_date  STRING COMMENT '更新日期',
    fetch_time   STRING COMMENT '采集时间'
)
COMMENT '沪深300成分股列表'
ROW FORMAT SERDE 'org.apache.hadoop.hive.serde2.OpenCSVSerde'
WITH SERDEPROPERTIES (
    "separatorChar" = ",",
    "quoteChar"     = "\"",
    "escapeChar"    = "\\"
)
STORED AS TEXTFILE
LOCATION 'hdfs://node1:8020/stock/ods/stock_list'
TBLPROPERTIES ("skip.header.line.count"="1");

-- ============================================
-- 2. 日线行情表
-- ============================================
DROP TABLE IF EXISTS ods_stock_daily;
CREATE EXTERNAL TABLE ods_stock_daily (
    code         STRING COMMENT '股票代码',
    trade_date   STRING COMMENT '交易日期',
    open         DOUBLE COMMENT '开盘价',
    high         DOUBLE COMMENT '最高价',
    low          DOUBLE COMMENT '最低价',
    close        DOUBLE COMMENT '收盘价(前复权)',
    volume       BIGINT COMMENT '成交量(手)',
    amount       DOUBLE COMMENT '成交额(元)',
    pct_chg      DOUBLE COMMENT '涨跌幅(%)',
    amplitude    DOUBLE COMMENT '振幅(%)',
    turnover     DOUBLE COMMENT '换手率(%)'
)
COMMENT '日线行情表(前复权)'
PARTITIONED BY (dt STRING COMMENT '采集日期分区')
ROW FORMAT SERDE 'org.apache.hadoop.hive.serde2.OpenCSVSerde'
WITH SERDEPROPERTIES (
    "separatorChar" = ",",
    "quoteChar"     = "\""
)
STORED AS TEXTFILE
LOCATION 'hdfs://node1:8020/stock/ods/stock_daily'
TBLPROPERTIES ("skip.header.line.count"="1");

-- ============================================
-- 3. 财务指标表
-- ============================================
DROP TABLE IF EXISTS ods_stock_finance;
CREATE EXTERNAL TABLE ods_stock_finance (
    code         STRING COMMENT '股票代码',
    report_date  STRING COMMENT '报告期(如20260331)',
    roe          DOUBLE COMMENT '净资产收益率(%)',
    revenue      DOUBLE COMMENT '营业总收入(元)',
    net_profit   DOUBLE COMMENT '归母净利润(元)',
    debt_ratio   DOUBLE COMMENT '资产负债率(%)',
    gross_margin DOUBLE COMMENT '毛利率(%)',
    eps          DOUBLE COMMENT '基本每股收益(元)'
)
COMMENT '财务指标表'
ROW FORMAT SERDE 'org.apache.hadoop.hive.serde2.OpenCSVSerde'
WITH SERDEPROPERTIES (
    "separatorChar" = ",",
    "quoteChar"     = "\""
)
STORED AS TEXTFILE
LOCATION 'hdfs://node1:8020/stock/ods/stock_finance'
TBLPROPERTIES ("skip.header.line.count"="1");

-- ============================================
-- 4. 宏观经济指标表
-- ============================================
DROP TABLE IF EXISTS ods_macro_index;
CREATE EXTERNAL TABLE ods_macro_index (
    date         STRING COMMENT '日期',
    shibor_on    DOUBLE COMMENT 'Shibor隔夜(%)',
    shibor_1y    DOUBLE COMMENT 'Shibor 1年期(%)',
    cpi_yoy      DOUBLE COMMENT 'CPI同比(%)',
    cpi_prev     DOUBLE COMMENT 'CPI前值(%)',
    pmi          DOUBLE COMMENT '制造业PMI',
    pmi_prev     DOUBLE COMMENT 'PMI前值',
    m2           DOUBLE COMMENT 'M2数量(亿元)',
    m2_growth    DOUBLE COMMENT 'M2同比增长(%)'
)
COMMENT '宏观经济指标表'
ROW FORMAT SERDE 'org.apache.hadoop.hive.serde2.OpenCSVSerde'
WITH SERDEPROPERTIES (
    "separatorChar" = ",",
    "quoteChar"     = "\""
)
STORED AS TEXTFILE
LOCATION 'hdfs://node1:8020/stock/ods/macro_index'
TBLPROPERTIES ("skip.header.line.count"="1");
