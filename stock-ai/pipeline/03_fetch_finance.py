"""03_fetch_finance.py — 采集沪深300成分股核心财务指标 v2"""
import akshare as ak
import pandas as pd
import os, sys, io, time
from datetime import datetime

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "raw")
FINANCE_DIR = os.path.join(DATA_DIR, "finance")
STOCK_LIST = os.path.join(DATA_DIR, "stock_list.csv")

TARGET_INDICATORS = {
    "净资产收益率(ROE)": "roe",
    "营业总收入": "revenue",
    "归母净利润": "net_profit",
    "资产负债率": "debt_ratio",
    "毛利率": "gross_margin",
    "基本每股收益": "eps",
}

def fetch_one(code, retries=3):
    for attempt in range(retries):
        try:
            raw = ak.stock_financial_abstract(symbol=code)
            # Find indicators of interest
            out_rows = []
            for _, row in raw.iterrows():
                indicator = row["指标"]
                if indicator in TARGET_INDICATORS:
                    col = TARGET_INDICATORS[indicator]
                    # Get the last 4 quarterly columns
                    date_cols = [c for c in raw.columns if c not in ("选项", "指标")]
                    for dc in date_cols[:4]:  # latest 4 quarters
                        if pd.notna(row[dc]):
                            out_rows.append({"code": code, "report_date": dc, col: row[dc]})
            if not out_rows:
                return None
            df = pd.DataFrame(out_rows)
            # Pivot to one row per report_date
            df = df.groupby(["code", "report_date"], as_index=False).first()
            df.to_csv(os.path.join(FINANCE_DIR, f"{code}.csv"), index=False, encoding="utf-8-sig")
            return df
        except Exception as e:
            if attempt < retries - 1:
                time.sleep(2)
            else:
                return None
    return None

def fetch_all():
    os.makedirs(FINANCE_DIR, exist_ok=True)
    stocks = pd.read_csv(STOCK_LIST, dtype={"code": str})
    codes = stocks["code"].tolist()
    existing = {f.replace(".csv", "") for f in os.listdir(FINANCE_DIR) if f.endswith(".csv")}
    todo = [c for c in codes if c not in existing]

    if not todo:
        print("All finance data already fetched.")
        return

    print(f"[{datetime.now():%H:%M:%S}] Fetching finance data for {len(todo)} stocks ({len(existing)} already done)")
    success, fail = 0, 0
    for i, code in enumerate(todo):
        df = fetch_one(code)
        if df is not None:
            success += 1
        else:
            fail += 1
        if (i + 1) % 50 == 0:
            print(f"  [{datetime.now():%H:%M:%S}] {i+1}/{len(todo)} done ({success} ok, {fail} fail)")
        time.sleep(1)

    total_files = len(os.listdir(FINANCE_DIR))
    print(f"  [DONE] Total finance files: {total_files}, This run: {success} ok, {fail} fail")

if __name__ == "__main__":
    fetch_all()
