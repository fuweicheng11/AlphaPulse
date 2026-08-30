"""04_fetch_macro.py — 采集宏观经济数据（Shibor/CPI/PMI/M2/汇率）v2"""
import akshare as ak
import pandas as pd
import os, sys, io
from datetime import datetime

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "raw")
OUT_FILE = os.path.join(DATA_DIR, "macro_index.csv")
os.makedirs(DATA_DIR, exist_ok=True)

def fetch_macro():
    print(f"[{datetime.now():%H:%M:%S}] Fetching macro economic data...")
    results = {}

    # 1. Shibor overnight
    try:
        df = ak.macro_china_shibor_all()
        df = df.rename(columns={"日期": "date", "O/N-定价": "shibor_on", "1Y-定价": "shibor_1y"})
        results["shibor"] = df[["date", "shibor_on", "shibor_1y"]].copy()
        print(f"  Shibor: {len(df)} records")
    except Exception as e:
        print(f"  Shibor: FAILED - {e}")

    # 2. CPI
    try:
        df = ak.macro_china_cpi_yearly()
        df = df[df["商品"] == "中国CPI年率报告"].rename(columns={"日期": "date", "今值": "cpi_yoy", "前值": "cpi_prev"})
        results["cpi"] = df[["date", "cpi_yoy", "cpi_prev"]].dropna(subset=["cpi_yoy"]).copy()
        print(f"  CPI: {len(df)} records")
    except Exception as e:
        print(f"  CPI: FAILED - {e}")

    # 3. PMI
    try:
        df = ak.macro_china_pmi_yearly()
        df = df[df["商品"] == "中国官方制造业PMI"].rename(columns={"日期": "date", "今值": "pmi", "前值": "pmi_prev"})
        results["pmi"] = df[["date", "pmi", "pmi_prev"]].dropna(subset=["pmi"]).copy()
        print(f"  PMI: {len(df)} records")
    except Exception as e:
        print(f"  PMI: FAILED - {e}")

    # 4. M2
    try:
        df = ak.macro_china_money_supply()
        df = df.rename(columns={
            "月份": "date",
            "货币和准货币(M2)-数量(亿元)": "m2",
            "货币和准货币(M2)-同比增长": "m2_growth"
        })
        # Normalize date: 2026年05月份 -> 2026-05
        df["date"] = df["date"].str.replace("年", "-").str.replace("月份", "")
        results["m2"] = df[["date", "m2", "m2_growth"]].copy()
        print(f"  M2: {len(df)} records")
    except Exception as e:
        print(f"  M2: FAILED - {e}")

    # 5. USD/CNY
    try:
        df = ak.fx_spot_quote()
        # Filter USDCNY and last 1 year
        df = df[df["货币对"] == "美元/人民币"].rename(columns={"日期": "date", "买入价": "usdcny_buy", "卖出价": "usdcny_sell"})
        results["fx"] = df[["date", "usdcny_buy", "usdcny_sell"]].copy()
        print(f"  USD/CNY: {len(df)} records")
    except Exception as e:
        print(f"  USD/CNY: FAILED - {e}")

    # Merge on date
    import re
    def norm_date(s):
        if pd.isna(s): return s
        return str(s)[:10]  # Keep YYYY-MM-DD or YYYY年MM月 -> just trunc

    if results:
        merged = None
        for k, df in results.items():
            df = df.copy()
            df["date"] = df["date"].apply(norm_date)
            if merged is None:
                merged = df
            else:
                merged = merged.merge(df, on="date", how="outer")
        merged = merged.sort_values("date")
        merged.to_csv(OUT_FILE, index=False, encoding="utf-8-sig")
        print(f"\n  [OK] Merged {len(merged)} rows -> {OUT_FILE}")
        print(f"  Columns ({len(merged.columns)}): {list(merged.columns)}")
        print(f"  Tail 3:\n{merged.tail(3).to_string(index=False)}")

if __name__ == "__main__":
    fetch_macro()
