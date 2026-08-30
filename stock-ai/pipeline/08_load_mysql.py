"""08_load_mysql.py — 将清洗后数据和特征表写入MySQL agri_ai库"""
import pymysql
import pandas as pd
import os, sys, io
from datetime import datetime

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

BASE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(BASE, "..", "data")

MYSQL = {
    "host": os.environ.get("MYSQL_HOST", "192.168.56.101"),
    "port": int(os.environ.get("MYSQL_PORT", "3306")),
    "user": os.environ.get("MYSQL_USER", "agri"),
    "password": os.environ.get("MYSQL_PASSWORD", ""),
    "database": os.environ.get("MYSQL_DATABASE", "agri_ai"),
    "charset": "utf8mb4",
}

def get_conn():
    return pymysql.connect(**MYSQL)

def create_tables():
    conn = get_conn()
    cur = conn.cursor()
    
    # 股票列表
    cur.execute("""
        CREATE TABLE IF NOT EXISTS stock_list (
            code VARCHAR(10) PRIMARY KEY,
            name VARCHAR(50),
            exchange VARCHAR(20),
            update_date VARCHAR(20),
            fetch_time VARCHAR(30)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """)
    
    # 日线行情
    cur.execute("""
        CREATE TABLE IF NOT EXISTS stock_daily (
            id BIGINT AUTO_INCREMENT PRIMARY KEY,
            code VARCHAR(10),
            trade_date DATE,
            open DOUBLE, high DOUBLE, low DOUBLE, close DOUBLE,
            volume BIGINT, amount DOUBLE,
            pct_chg DOUBLE, amplitude DOUBLE, turnover DOUBLE,
            UNIQUE KEY uk_code_date (code, trade_date),
            INDEX idx_code (code),
            INDEX idx_date (trade_date)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """)
    
    # 特征宽表（核心分析表）
    cur.execute("""
        CREATE TABLE IF NOT EXISTS stock_feature (
            id BIGINT AUTO_INCREMENT PRIMARY KEY,
            code VARCHAR(10),
            trade_date DATE,
            ma5 DOUBLE, ma10 DOUBLE, ma20 DOUBLE, ma60 DOUBLE,
            macd_dif DOUBLE, macd_dea DOUBLE, macd_bar DOUBLE,
            rsi DOUBLE,
            boll_upper DOUBLE, boll_mid DOUBLE, boll_lower DOUBLE, boll_width DOUBLE,
            atr DOUBLE,
            volume_ma5 DOUBLE, volume_ratio DOUBLE,
            ret_1d DOUBLE, ret_5d DOUBLE, ret_20d DOUBLE,
            volatility DOUBLE,
            kdj_k DOUBLE, kdj_d DOUBLE, kdj_j DOUBLE,
            turnover_z DOUBLE,
            price_position DOUBLE,
            shibor_on DOUBLE, cpi_yoy DOUBLE, pmi DOUBLE, m2_growth DOUBLE,
            target INT COMMENT '1=up, 0=flat, -1=down',
            UNIQUE KEY uk_code_date (code, trade_date),
            INDEX idx_code (code)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """)
    
    # 预测结果
    cur.execute("""
        CREATE TABLE IF NOT EXISTS stock_predict (
            id BIGINT AUTO_INCREMENT PRIMARY KEY,
            code VARCHAR(10),
            pred_date DATE,
            pred_label INT COMMENT 'predicted: 1/0/-1',
            pred_prob DOUBLE COMMENT 'confidence',
            actual_label INT COMMENT 'actual (nullable for future)',
            model_version VARCHAR(30),
            create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_code_date (code, pred_date)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """)
    
    conn.commit()
    cur.close()
    conn.close()
    print("Tables created/verified.")

def load_csv_to_mysql(csv_path, table, columns, batch=1000):
    """Bulk insert CSV into MySQL"""
    df = pd.read_csv(csv_path)
    df = df.dropna().where(pd.notna(df), None)  # NaN -> None (NULL)
    
    conn = get_conn()
    cur = conn.cursor()
    
    placeholders = ",".join(["%s"] * len(columns))
    col_str = ",".join([f"`{c}`" for c in columns])
    sql = f"REPLACE INTO `{table}` ({col_str}) VALUES ({placeholders})"
    
    rows = df[columns].values.tolist()
    total = len(rows)
    for i in range(0, total, batch):
        batch_rows = rows[i:i+batch]
        cur.executemany(sql, batch_rows)
        conn.commit()
        if (i + batch) % 5000 == 0:
            print(f"  {min(i+batch, total)}/{total} rows")
    
    cur.close()
    conn.close()
    print(f"  [OK] {table}: {total} rows loaded")

def main():
    print(f"[{datetime.now():%H:%M:%S}] Creating MySQL tables...")
    create_tables()

    print("Loading stock list...")
    load_csv_to_mysql(
        os.path.join(DATA, "raw", "stock_list.csv"),
        "stock_list",
        ["code", "name", "exchange", "update_date", "fetch_time"]
    )

    print("Loading daily data...")
    load_csv_to_mysql(
        os.path.join(DATA, "clean", "stock_daily_clean.csv"),
        "stock_daily",
        ["code", "trade_date", "open", "high", "low", "close", "volume", "amount", "pct_chg", "amplitude", "turnover"]
    )

    print("Loading features...")
    load_csv_to_mysql(
        os.path.join(DATA, "feature", "feature_wide.csv"),
        "stock_feature",
        ["code", "trade_date",
         "ma5", "ma10", "ma20", "ma60",
         "macd_dif", "macd_dea", "macd_bar",
         "rsi", "boll_upper", "boll_mid", "boll_lower", "boll_width",
         "atr", "volume_ma5", "volume_ratio",
         "ret_1d", "ret_5d", "ret_20d",
         "volatility", "kdj_k", "kdj_d", "kdj_j",
         "turnover_z", "price_position",
         "shibor_on", "cpi_yoy", "pmi", "m2_growth",
         "target"]
    )

    print(f"\n[{datetime.now():%H:%M:%S}] MySQL load complete!")

if __name__ == "__main__":
    main()
