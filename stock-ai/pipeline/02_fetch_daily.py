"""02_fetch_daily.py — 采集沪深300成分股近1年日线行情（带重试+断点续传）"""
import akshare as ak
import pandas as pd
import os, sys, io, time
from datetime import datetime

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJ_DIR = os.path.join(BASE_DIR, "..")
DATA_DIR = os.path.join(PROJ_DIR, "data", "raw")
DAILY_DIR = os.path.join(DATA_DIR, "daily")
STOCK_LIST = os.path.join(DATA_DIR, "stock_list.csv")

def fetch_one(code, start_date, end_date, retries=3):
    """Fetch one stock with retry"""
    for attempt in range(retries):
        try:
            df = ak.stock_zh_a_hist(
                symbol=code, period="daily",
                start_date=start_date, end_date=end_date,
                adjust="qfq"
            )
            if df.empty:
                return None
            df = df.rename(columns={
                "日期": "trade_date", "开盘": "open", "最高": "high",
                "最低": "low", "收盘": "close", "成交量": "volume",
                "成交额": "amount", "振幅": "amplitude", "涨跌幅": "pct_chg",
                "涨跌额": "change", "换手率": "turnover"
            })
            df["code"] = code
            df = df[["code", "trade_date", "open", "high", "low", "close",
                      "volume", "amount", "pct_chg", "amplitude", "turnover"]]
            out_file = os.path.join(DAILY_DIR, f"{code}.csv")
            df.to_csv(out_file, index=False, encoding="utf-8-sig")
            return df
        except Exception as e:
            if attempt < retries - 1:
                wait = (attempt + 1) * 3  # 3s, 6s, 9s backoff
                time.sleep(wait)
            else:
                return None
    return None

def fetch_all(start_date="20250601", end_date="20260623"):
    """Fetch all stocks, skipping already-completed ones"""
    os.makedirs(DAILY_DIR, exist_ok=True)
    stocks = pd.read_csv(STOCK_LIST, dtype={"code": str})
    codes = stocks["code"].tolist()
    
    # Find already-fetched codes
    existing = {f.replace(".csv", "") for f in os.listdir(DAILY_DIR) if f.endswith(".csv")}
    todo = [c for c in codes if c not in existing]
    
    if not todo:
        print("All stocks already fetched. Merging...")
    else:
        print(f"[{datetime.now():%H:%M:%S}] Need to fetch {len(todo)}/{len(codes)} stocks")
        print(f"  Already have: {len(existing)}, To fetch: {len(todo)}")
        
        success, fail, total = 0, 0, len(todo)
        for i, code in enumerate(todo):
            df = fetch_one(code, start_date, end_date)
            if df is not None:
                success += 1
            else:
                fail += 1
            if (i + 1) % 30 == 0:
                print(f"  [{datetime.now():%H:%M:%S}] {i+1}/{total} done ({success} ok, {fail} fail)")
            time.sleep(1.5)  # slower rate limiting
    
    # Merge all
    print(f"\n[{datetime.now():%H:%M:%S}] Merging all stock files...")
    all_data = []
    for code in codes:
        fpath = os.path.join(DAILY_DIR, f"{code}.csv")
        if os.path.exists(fpath):
            all_data.append(pd.read_csv(fpath, dtype={"code": str}))
    merged = pd.concat(all_data, ignore_index=True)
    merged_file = os.path.join(DATA_DIR, "stock_daily_all.csv")
    merged.to_csv(merged_file, index=False, encoding="utf-8-sig")
    print(f"  [OK] Merged {len(merged)} rows from {len(all_data)} stocks -> {merged_file}")
    return len(all_data), len(merged)

if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1:
        code = sys.argv[1]
        df = fetch_one(code, "20250601", "20260623")
        if df is not None:
            print(df.head())
        else:
            print(f"Failed to fetch {code}")
    else:
        fetch_all()
