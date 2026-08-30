"""06_clean_data.py — 数据清洗：去重、空值填充、类型转换、异常过滤"""
import pandas as pd
import numpy as np
import os, sys, io
from datetime import datetime

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

BASE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(BASE, "..", "data", "raw")
CLEAN = os.path.join(BASE, "..", "data", "clean")
os.makedirs(CLEAN, exist_ok=True)

def clean_daily():
    """清洗日线数据 - 第3步最核心的ETL"""
    print(f"[{datetime.now():%H:%M:%S}] Cleaning daily data...")
    df = pd.read_csv(os.path.join(RAW, "stock_daily_all.csv"), dtype={"code": str})
    before = len(df)

    # 1. 去重
    df = df.drop_duplicates(subset=["code", "trade_date"])

    # 2. 过滤停牌日（成交量为0或价格为0）
    df = df[(df["volume"] > 0) & (df["close"] > 0)]

    # 3. 过滤异常涨跌幅（超过±20%可能是数据错误或ST股）
    df = df[df["pct_chg"].between(-20, 20)]

    # 4. 填充缺失的成交额（用 close * volume * 100 估算）
    mask = df["amount"].isna() | (df["amount"] == 0)
    df.loc[mask, "amount"] = df.loc[mask, "close"] * df.loc[mask, "volume"] * 100

    # 5. 日期排序
    df = df.sort_values(["code", "trade_date"]).reset_index(drop=True)

    out = os.path.join(CLEAN, "stock_daily_clean.csv")
    df.to_csv(out, index=False, encoding="utf-8-sig")
    after = len(df)
    print(f"  [OK] {before} -> {after} rows (removed {before-after}), saved to {out}")
    print(f"  Date range: {df['trade_date'].min()} ~ {df['trade_date'].max()}")
    print(f"  Stocks: {df['code'].nunique()}")
    return df

def clean_macro():
    """清洗宏观数据 - 前向填充缺失值"""
    print(f"\n[{datetime.now():%H:%M:%S}] Cleaning macro data...")
    df = pd.read_csv(os.path.join(RAW, "macro_index.csv"))
    before = len(df)

    # 日期排序
    df["date"] = pd.to_datetime(df["date"], errors="coerce")
    df = df.dropna(subset=["date"]).sort_values("date")

    # 前向填充（ffill）缺失的经济指标
    numeric_cols = df.select_dtypes(include=[np.number]).columns
    df[numeric_cols] = df[numeric_cols].fillna(method="ffill").fillna(method="bfill")

    # 只保留2025年后的数据
    df = df[df["date"] >= "2025-01-01"]

    out = os.path.join(CLEAN, "macro_clean.csv")
    df.to_csv(out, index=False, encoding="utf-8-sig")
    print(f"  [OK] {before} -> {len(df)} rows, saved to {out}")
    return df

if __name__ == "__main__":
    clean_daily()
    clean_macro()
    print(f"\n[{datetime.now():%H:%M:%S}] Cleaning complete!")
