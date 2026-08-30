"""07_feature_engineering.py — 计算12+技术指标，输出特征宽表"""
import pandas as pd
import numpy as np
import os, sys, io
from datetime import datetime

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

BASE = os.path.dirname(os.path.abspath(__file__))
CLEAN = os.path.join(BASE, "..", "data", "clean")
FEATURE = os.path.join(BASE, "..", "data", "feature")
os.makedirs(FEATURE, exist_ok=True)

def compute_features(df):
    """Compute 12 technical indicators per stock"""
    df = df.sort_values(["code", "trade_date"]).reset_index(drop=True)
    grouped = df.groupby("code", group_keys=False)

    # 1. Moving Averages
    for w in [5, 10, 20, 60]:
        df[f"ma{w}"] = grouped["close"].transform(lambda x: x.rolling(w, min_periods=1).mean())

    # 2. MACD (12,26,9)
    ema12 = grouped["close"].transform(lambda x: x.ewm(span=12, adjust=False).mean())
    ema26 = grouped["close"].transform(lambda x: x.ewm(span=26, adjust=False).mean())
    df["macd_dif"] = ema12 - ema26
    df["macd_dea"] = df.groupby("code")["macd_dif"].transform(lambda x: x.ewm(span=9, adjust=False).mean())
    df["macd_bar"] = 2 * (df["macd_dif"] - df["macd_dea"])

    # 3. RSI (14-day)
    delta = grouped["close"].transform(lambda x: x.diff())
    gain = delta.clip(lower=0)
    loss = (-delta).clip(lower=0)
    avg_gain = gain.groupby(df["code"]).transform(lambda x: x.ewm(alpha=1/14, adjust=False).mean())
    avg_loss = loss.groupby(df["code"]).transform(lambda x: x.ewm(alpha=1/14, adjust=False).mean())
    rs = avg_gain / avg_loss.replace(0, np.nan)
    df["rsi"] = 100 - (100 / (1 + rs))
    df["rsi"] = df["rsi"].fillna(50)

    # 4. Bollinger Bands (20-day, 2 std)
    ma20 = df.groupby("code")["close"].transform(lambda x: x.rolling(20, min_periods=1).mean())
    std20 = df.groupby("code")["close"].transform(lambda x: x.rolling(20, min_periods=1).std())
    df["boll_upper"] = ma20 + 2 * std20
    df["boll_mid"] = ma20
    df["boll_lower"] = ma20 - 2 * std20
    df["boll_width"] = (df["boll_upper"] - df["boll_lower"]) / df["boll_mid"] * 100

    # 5. ATR (14-day Average True Range)
    high, low, close = df["high"], df["low"], df["close"]
    prev_close = grouped["close"].transform(lambda x: x.shift(1))
    tr = np.maximum(high - low, np.maximum(abs(high - prev_close), abs(low - prev_close)))
    df["atr"] = tr.groupby(df["code"]).transform(lambda x: x.rolling(14, min_periods=1).mean())

    # 6. Volume indicators
    df["volume_ma5"] = grouped["volume"].transform(lambda x: x.rolling(5, min_periods=1).mean())
    df["volume_ratio"] = df["volume"] / df["volume_ma5"].replace(0, np.nan)

    # 7. Price momentum
    df["ret_1d"] = grouped["close"].transform(lambda x: x.pct_change())
    df["ret_5d"] = grouped["close"].transform(lambda x: x.pct_change(5))
    df["ret_20d"] = grouped["close"].transform(lambda x: x.pct_change(20))

    # 8. Volatility (20-day annualized)
    df["volatility"] = grouped["ret_1d"].transform(lambda x: x.rolling(20, min_periods=1).std() * np.sqrt(250)) * 100

    # 9. KDJ
    low_n = grouped["low"].transform(lambda x: x.rolling(9, min_periods=1).min())
    high_n = grouped["high"].transform(lambda x: x.rolling(9, min_periods=1).max())
    rsv = (df["close"] - low_n) / (high_n - low_n).replace(0, np.nan) * 100
    df["kdj_k"] = rsv.groupby(df["code"]).transform(lambda x: x.ewm(com=2, adjust=False).mean()).fillna(50)
    df["kdj_d"] = df.groupby("code")["kdj_k"].transform(lambda x: x.ewm(com=2, adjust=False).mean()).fillna(50)
    df["kdj_j"] = 3 * df["kdj_k"] - 2 * df["kdj_d"]

    # 10. Turnover rate classification
    df["turnover_z"] = grouped["turnover"].transform(lambda x: (x - x.rolling(20, min_periods=1).mean()) / x.rolling(20, min_periods=1).std().replace(0, 1))

    # 11. Price position (close vs 60-day range)
    high_60 = grouped["high"].transform(lambda x: x.rolling(60, min_periods=1).max())
    low_60 = grouped["low"].transform(lambda x: x.rolling(60, min_periods=1).min())
    df["price_position"] = (df["close"] - low_60) / (high_60 - low_60).replace(0, np.nan) * 100

    # Drop rows with too many NaN (first few days per stock)
    df = df.dropna(subset=["ret_1d", "volume_ratio", "atr"]).reset_index(drop=True)

    return df

def create_target(df):
    """Create prediction target: next-day direction (1=up, 0=flat, -1=down)"""
    df = df.sort_values(["code", "trade_date"])
    df["future_close"] = df.groupby("code")["close"].transform(lambda x: x.shift(-1))
    df["future_ret"] = (df["future_close"] - df["close"]) / df["close"] * 100
    # Target: 1 if next day return > 0.5%, -1 if < -0.5%, else 0
    df["target"] = np.select(
        [df["future_ret"] > 0.5, df["future_ret"] < -0.5],
        [1, -1], default=0
    )
    # Drop last row per stock (no future data)
    df = df.dropna(subset=["future_ret"]).reset_index(drop=True)
    return df

def main():
    print(f"[{datetime.now():%H:%M:%S}] Loading cleaned data...")
    daily = pd.read_csv(os.path.join(CLEAN, "stock_daily_clean.csv"), dtype={"code": str})
    macro = pd.read_csv(os.path.join(CLEAN, "macro_clean.csv"))

    print(f"Computing features for {daily['code'].nunique()} stocks...")
    daily = compute_features(daily)

    # Merge macro data
    macro["date"] = pd.to_datetime(macro["date"]).dt.strftime("%Y-%m-%d")
    daily = daily.merge(macro, left_on="trade_date", right_on="date", how="left", suffixes=("", "_macro"))
    daily = daily.drop(columns=["date_macro"], errors="ignore")

    # Create target
    daily = create_target(daily)

    # Feature columns (exclude raw and target)
    feature_cols = [c for c in daily.columns if c not in (
        "code", "trade_date", "open", "high", "low", "close", "volume", "amount",
        "future_close", "future_ret", "target", "date"
    )]

    # Save
    out = os.path.join(FEATURE, "feature_wide.csv")
    daily.to_csv(out, index=False, encoding="utf-8-sig")
    print(f"\n[OK] Feature table: {len(daily)} rows, {len(feature_cols)} features")
    print(f"  Target distribution: +1={sum(daily['target']==1)}, 0={sum(daily['target']==0)}, -1={sum(daily['target']==-1)}")
    print(f"  Saved to {out}")

    # Save feature list for reference
    with open(os.path.join(FEATURE, "feature_list.txt"), "w", encoding="utf-8") as f:
        for i, col in enumerate(feature_cols):
            f.write(f"{i+1}. {col}\n")
    print(f"  Feature list: {len(feature_cols)} features saved to feature_list.txt")

if __name__ == "__main__":
    main()
