"""01_fetch_stock_list.py — 获取沪深300成分股列表"""
import akshare as ak
import pandas as pd
import os, sys, io
from datetime import datetime

# Fix encoding for Windows console
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "data", "raw")
OUT_FILE = os.path.join(OUT_DIR, "stock_list.csv")

def fetch():
    os.makedirs(OUT_DIR, exist_ok=True)
    print(f"[{datetime.now():%H:%M:%S}] Fetching CSI 300 stock list...")

    df = ak.index_stock_cons_csindex(symbol="000300")
    df = df.rename(columns={
        "成分券代码": "code",
        "成分券名称": "name",
        "交易所": "exchange",
        "日期": "update_date",
    })
    df = df[["code", "name", "exchange", "update_date"]].copy()
    df["fetch_time"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    df.to_csv(OUT_FILE, index=False, encoding="utf-8-sig")
    print(f"  [OK] Saved {len(df)} records -> {OUT_FILE}")
    print(f"  Sample:\n{df.head(5).to_string(index=False)}")
    return df

if __name__ == "__main__":
    fetch()
