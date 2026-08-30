"""FastAPI \u2014 \u80a1\u7968\u8d8b\u52bf\u9884\u6d4b\u5e73\u53f0\u6570\u636e\u63a5\u53e3"""
import sys, io, os, csv
from pathlib import Path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

from fastapi import FastAPI, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from typing import Any
import functools, time

# 连接池（替代原来每次新建连接的方式）
from db import query, pool_stats

app = FastAPI(title="StockAI API", version="2.1")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ===================== 简易 TTL 缓存 =====================
_ttl_cache: dict[str, tuple[float, Any]] = {}

def cached(ttl_seconds: int):
    """装饰器：在内存中缓存函数返回值 TTL 秒"""
    def decorator(fn):
        @functools.wraps(fn)
        async def wrapper(*args, **kwargs):
            key = f"{fn.__name__}:{args}:{kwargs}"
            now = time.time()
            if key in _ttl_cache:
                expired, val = _ttl_cache[key]
                if now < expired:
                    return val
            result = await fn(*args, **kwargs)
            _ttl_cache[key] = (now + ttl_seconds, result)
            return result
        return wrapper
    return decorator


def safe_float(value):
    if value in (None, ""):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def safe_str(value):
    if value is None:
        return None
    return str(value)


def normalize_code(code: str) -> str:
    """统一股票代码格式：
    - 纯数字补到 6 位（'1' -> '000001', '858' -> '000858'）
    - 已经 6 位或带 .SZ/.SH 后缀的保持不变
    - 非法输入原样返回（让 SQL 查不到比抛错更友好）
    """
    if not code:
        return code
    s = str(code).strip().upper()
    # 已经带后缀（000858.SZ / 600519.SH）—— 取主代码部分
    if "." in s:
        main, _, _ = s.partition(".")
        s = main
    # 纯数字补零
    if s.isdigit():
        return s.zfill(6)
    return s


def normalize_exchange(raw, code: str = "") -> str:
    """统一交易所字段为 SH / SZ / BJ。"""
    if not raw:
        # 从 code 兜底
        if code:
            if code.startswith(("6", "9")):
                return "SH"
            if code.startswith(("0", "3")):
                return "SZ"
            if code.startswith(("8", "4")):
                return "BJ"
        return ""
    s = str(raw).strip().upper()
    if s in ("SH", "SZ", "BJ"):
        return s
    if "上海" in str(raw):
        return "SH"
    if "深圳" in str(raw):
        return "SZ"
    if "北京" in str(raw):
        return "BJ"
    # 从 code 推
    if code:
        if code.startswith(("6", "9")):
            return "SH"
        if code.startswith(("0", "3")):
            return "SZ"
        if code.startswith(("8", "4")):
            return "BJ"
    return s


def normalize_stock_row(row: dict) -> dict:
    """对返回包含 code/exchange 字段的 dict 做出口规范化。"""
    if not isinstance(row, dict):
        return row
    if "code" in row and row["code"] is not None:
        row["code"] = normalize_code(row["code"])
    if "exchange" in row:
        row["exchange"] = normalize_exchange(row.get("exchange"), row.get("code", ""))
    return row


MACRO_CSV_PATH = Path(__file__).resolve().parent.parent / "data" / "clean" / "macro_clean.csv"


def load_macro_csv_rows():
    if not MACRO_CSV_PATH.exists():
        return []

    rows = []
    with MACRO_CSV_PATH.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            rows.append(row)
    return rows


def normalize_macro_row(row):
    return {
        "date": safe_str(row.get("date")),
        "shibor_on": safe_float(row.get("shibor_on")),
        "shibor_1y": safe_float(row.get("shibor_1y")),
        "cpi_yoy": safe_float(row.get("cpi_yoy")),
        "cpi_prev": safe_float(row.get("cpi_prev")),
        "pmi": safe_float(row.get("pmi")),
        "pmi_prev": safe_float(row.get("pmi_prev")),
        "m2": safe_float(row.get("m2")),
        "m2_growth": safe_float(row.get("m2_growth")),
    }


def macro_data_rows():
    try:
        rows = query(
            "SELECT `date`, shibor_on, shibor_1y, cpi_yoy, cpi_prev, pmi, pmi_prev, m2, m2_growth "
            "FROM macro_index "
            "WHERE shibor_on IS NOT NULL OR shibor_1y IS NOT NULL OR cpi_yoy IS NOT NULL OR pmi IS NOT NULL OR m2_growth IS NOT NULL "
            "ORDER BY `date` ASC"
        )
        if rows:
            return [normalize_macro_row(r) for r in rows]
    except Exception:
        pass

    csv_rows = load_macro_csv_rows()
    csv_rows.sort(key=lambda r: r.get("date") or "")
    return [normalize_macro_row(r) for r in csv_rows]


def latest_macro_row():
    rows = macro_data_rows()
    return rows[-1] if rows else None


def macro_regime(row: dict[str, Any] | None) -> dict[str, Any]:
    if not row:
        return {
            "regime_label": "Data Pending",
            "regime_score": 0,
            "policy_bias": "Unknown",
            "growth_state": "Unknown",
            "inflation_state": "Unknown",
            "liquidity_state": "Unknown",
            "risk_state": "Unknown",
            "headline": "宏观数据尚未加载",
        }

    shibor_on = safe_float(row.get("shibor_on"))
    shibor_1y = safe_float(row.get("shibor_1y"))
    cpi_yoy = safe_float(row.get("cpi_yoy"))
    cpi_prev = safe_float(row.get("cpi_prev"))
    pmi = safe_float(row.get("pmi"))
    pmi_prev = safe_float(row.get("pmi_prev"))
    m2_growth = safe_float(row.get("m2_growth"))

    if shibor_on is None:
        policy_bias = "Unknown"
        liquidity_state = "Unknown"
    elif shibor_on <= 1.5:
        policy_bias = "Easing"
        liquidity_state = "Loose"
    elif shibor_on <= 2.3:
        policy_bias = "Neutral"
        liquidity_state = "Neutral"
    else:
        policy_bias = "Tight"
        liquidity_state = "Tight"

    if pmi is None:
        growth_state = "Unknown"
    elif pmi >= 50:
        growth_state = "Expansion"
    elif pmi >= 48:
        growth_state = "Softening"
    else:
        growth_state = "Contraction"

    if cpi_yoy is None:
        inflation_state = "Unknown"
    elif cpi_yoy <= 0:
        inflation_state = "Deflationary"
    elif cpi_yoy < 2:
        inflation_state = "Benign"
    elif cpi_yoy < 3:
        inflation_state = "Moderate"
    else:
        inflation_state = "Sticky"

    if pmi is not None and pmi_prev is not None and pmi > pmi_prev:
        risk_state = "Improving"
    elif pmi is not None and pmi_prev is not None and pmi < pmi_prev:
        risk_state = "Cooling"
    else:
        risk_state = "Stable"

    score = 50
    if policy_bias == "Easing":
        score += 12
    elif policy_bias == "Tight":
        score -= 10
    if growth_state == "Expansion":
        score += 10
    elif growth_state == "Contraction":
        score -= 12
    if inflation_state in ("Deflationary", "Benign"):
        score += 6
    elif inflation_state == "Sticky":
        score -= 8
    if m2_growth is not None and m2_growth >= 10:
        score += 5
    score = max(0, min(100, score))

    if score >= 70:
        regime_label = "Risk On"
    elif score >= 55:
        regime_label = "Balanced"
    elif score >= 40:
        regime_label = "Defensive"
    else:
        regime_label = "Stress"

    headline_map = {
        "Risk On": "流动性与增长共振，市场环境偏积极",
        "Balanced": "增长与政策处于平衡区间，风格切换更重要",
        "Defensive": "增长偏弱，策略更适合控制回撤",
        "Stress": "宏观压力偏大，风险偏好需要重新定价",
    }

    return {
        "regime_label": regime_label,
        "regime_score": score,
        "policy_bias": policy_bias,
        "growth_state": growth_state,
        "inflation_state": inflation_state,
        "liquidity_state": liquidity_state,
        "risk_state": risk_state,
        "headline": headline_map[regime_label],
    }


def macro_series_rows(months: int):
    rows = macro_data_rows()
    seen = set()
    result = []
    for r in rows:
        month_key = str(r["date"])[:7]
        if month_key not in seen:
            seen.add(month_key)
            result.append(r)
    return result[-months:]


# ===================== 健康检查 =====================

@app.get("/api/v1/hello")
async def hello():
    return {"code": 200, "message": "StockAI API v2.0 running", "data": None}


# ===================== 股票基础 =====================

@app.get("/api/v1/stock/list")
async def stock_list(page: int = Query(1, ge=1), page_size: int = Query(50, ge=1, le=300)):
    offset = (page - 1) * page_size
    rows = query("SELECT code, name, exchange FROM stock_list ORDER BY code LIMIT %s OFFSET %s", (page_size, offset))
    total = query("SELECT COUNT(*) as cnt FROM stock_list")[0]["cnt"]
    rows = [normalize_stock_row(r) for r in rows]
    return {"code": 200, "message": "success", "data": rows, "total": total, "page": page, "page_size": page_size}


@app.get("/api/v1/stock/search")
async def stock_search(q: str = Query(..., min_length=1, max_length=50)):
    raw = q.strip()
    candidates = {raw, "%" + raw + "%"}
    # 数字 → 同时支持 '858' / '000858' / '858%' 三种命中
    if raw.isdigit():
        candidates.add(raw.zfill(6))
        candidates.add("%" + raw.zfill(6) + "%")
        candidates.add(str(int(raw)))  # 去前导 0 的版本（万一库里就是不带 0 的）
        candidates.add("%" + str(int(raw)) + "%")
    # 构 OR 模糊匹配
    placeholders = ["code LIKE %s OR name LIKE %s"] * len(candidates)
    where = " OR ".join(placeholders)
    params = []
    for c in candidates:
        params.extend([c, c])
    rows = query(
        "SELECT DISTINCT code, name, exchange FROM stock_list WHERE " + where + " ORDER BY code LIMIT 20",
        tuple(params),
    )
    rows = [normalize_stock_row(r) for r in rows]
    return {"code": 200, "message": "success", "data": rows, "count": len(rows)}


@app.get("/api/v1/stock/{code}/info")
async def stock_info(code: str):
    code = normalize_code(code)
    # 同时尝试 6 位 zfill 和裸数字，覆盖混合存储
    candidates = {code}
    if code.isdigit():
        candidates.add(str(int(code)))
    placeholders = ", ".join(["%s"] * len(candidates))
    row = query(f"SELECT code, name, exchange FROM stock_list WHERE code IN ({placeholders})", tuple(candidates))
    if not row:
        raise HTTPException(404, "Stock not found")
    basic = normalize_stock_row(row[0])
    latest = query(
        "SELECT trade_date, open, high, low, close, volume, amount, pct_chg, turnover "
        f"FROM stock_daily WHERE code IN ({placeholders}) AND close IS NOT NULL "
        "ORDER BY trade_date DESC LIMIT 1",
        tuple(candidates),
    )
    return {"code": 200, "message": "success", "data": {"basic": basic, "latest": latest[0] if latest else None}}


# ===================== 日线行情 =====================

@app.get("/api/v1/stock/{code}/daily")
async def stock_daily(code: str, days: int = Query(30, ge=1, le=365)):
    code = normalize_code(code)
    candidates = {code}
    if code.isdigit():
        candidates.add(str(int(code)))
    placeholders = ", ".join(["%s"] * len(candidates))
    rows = query(
        "SELECT trade_date, open, high, low, close, volume, amount, pct_chg, amplitude, turnover "
        f"FROM stock_daily WHERE code IN ({placeholders}) ORDER BY trade_date DESC LIMIT %s",
        tuple(list(candidates) + [days]),
    )
    rows.reverse()
    return {"code": 200, "message": "success", "data": rows, "count": len(rows)}


# ===================== 技术特征 =====================

FEATURE_COLS = [
    "trade_date", "ma5", "ma10", "ma20", "ma60",
    "macd_dif", "macd_dea", "macd_bar",
    "rsi", "boll_upper", "boll_mid", "boll_lower", "boll_width",
    "atr", "volume_ma5", "volume_ratio",
    "ret_1d", "ret_5d", "ret_20d", "volatility",
    "kdj_k", "kdj_d", "kdj_j",
    "turnover_z", "price_position",
]


@app.get("/api/v1/stock/{code}/features")
async def stock_features(code: str, days: int = Query(30, ge=1, le=365)):
    code = normalize_code(code)
    candidates = {code}
    if code.isdigit():
        candidates.add(str(int(code)))
    placeholders = ", ".join(["%s"] * len(candidates))
    cols_sql = ", ".join(FEATURE_COLS)
    rows = query(
        "SELECT " + cols_sql + f" FROM stock_feature WHERE code IN ({placeholders}) ORDER BY trade_date DESC LIMIT %s",
        tuple(list(candidates) + [days]),
    )
    rows.reverse()
    return {"code": 200, "message": "success", "data": rows, "count": len(rows)}


# ===================== 预测数据 =====================

@app.get("/api/v1/predictions")
async def predictions(date: str = None):
    if not date:
        latest = query("SELECT DISTINCT pred_date FROM stock_predict ORDER BY pred_date DESC LIMIT 1")
        date = str(latest[0]["pred_date"]) if latest else None
    if not date:
        return {"code": 404, "message": "No predictions", "data": []}
    rows = query(
        "SELECT p.code, s.name, p.pred_label, ROUND(p.pred_prob,4) as confidence, p.model_version "
        "FROM stock_predict p LEFT JOIN stock_list s ON p.code=s.code "
        "WHERE p.pred_date=%s ORDER BY p.pred_prob DESC",
        (date,),
    )
    rows = [normalize_stock_row(r) for r in rows]
    return {"code": 200, "message": "success", "data": rows, "count": len(rows), "pred_date": date}


@app.get("/api/v1/stock/{code}/predict")
async def stock_predict(code: str):
    code = normalize_code(code)
    candidates = {code}
    if code.isdigit():
        candidates.add(str(int(code)))
    placeholders = ", ".join(["%s"] * len(candidates))
    row = query(
        "SELECT pred_date, pred_label, ROUND(pred_prob,4) as confidence, model_version "
        f"FROM stock_predict WHERE code IN ({placeholders}) ORDER BY pred_date DESC LIMIT 1",
        tuple(candidates),
    )
    return {"code": 200, "message": "success", "data": row[0] if row else None}


# ===================== Dashboard =====================

@app.get("/api/v1/dashboard/summary")
@cached(120)  # 2分钟缓存，Dashboard数据变化慢
async def dashboard():
    total_stocks = query("SELECT COUNT(*) as cnt FROM stock_list")[0]["cnt"]
    total_features = query("SELECT COUNT(*) as cnt FROM stock_feature")[0]["cnt"]
    pred_date_row = query("SELECT MAX(pred_date) as pred_date FROM stock_predict")[0]
    pred_date = str(pred_date_row["pred_date"]) if pred_date_row["pred_date"] else None
    if pred_date:
        p = query(
            "SELECT COUNT(*) as cnt, SUM(CASE WHEN pred_label=1 THEN 1 ELSE 0 END) as up, "
            "SUM(CASE WHEN pred_label=-1 THEN 1 ELSE 0 END) as down "
            "FROM stock_predict WHERE pred_date=%s",
            (pred_date,),
        )[0]
        up_count = p["up"] or 0
        down_count = p["down"] or 0
        total_pred = p["cnt"] or 0
    else:
        up_count = down_count = total_pred = 0
    return {
        "code": 200, "message": "success",
        "data": {
            "total_stocks": total_stocks,
            "total_feature_rows": total_features,
            "latest_pred_date": pred_date or "N/A",
            "up_count": up_count, "down_count": down_count,
            "flat_count": total_pred - up_count - down_count,
        },
    }


# ===================== Macro Data =====================

@app.get("/api/v1/macro/overview")
@cached(300)  # 5分钟缓存，宏观数据日级别更新
async def macro_overview():
    row = latest_macro_row()
    if not row:
        return {"code": 200, "message": "success", "data": macro_regime(None)}

    regime = macro_regime(row)
    overview = {
        "trade_date": safe_str(row.get("date")),
        "latest": normalize_macro_row(row),
        "regime": regime,
        "takeaways": [
            f"Policy: {regime['policy_bias']}",
            f"Growth: {regime['growth_state']}",
            f"Inflation: {regime['inflation_state']}",
            f"Liquidity: {regime['liquidity_state']}",
        ],
    }
    return {"code": 200, "message": "success", "data": overview}


@app.get("/api/v1/macro/series")
async def macro_series(months: int = Query(12, ge=1, le=60)):
    rows = macro_series_rows(months)
    return {"code": 200, "message": "success", "data": rows, "count": len(rows)}


@app.get("/api/v1/macro/analysis")
async def macro_analysis():
    row = latest_macro_row()
    regime = macro_regime(row)
    takeaways = [
        {"title": "Policy", "value": regime["policy_bias"], "detail": "Short-end funding cost and policy stance."},
        {"title": "Growth", "value": regime["growth_state"], "detail": "PMI level and direction tell us whether growth is expanding or fading."},
        {"title": "Inflation", "value": regime["inflation_state"], "detail": "CPI and its change from the prior period show inflation pressure."},
        {"title": "Liquidity", "value": regime["liquidity_state"], "detail": "Shibor and M2 together describe liquidity conditions."},
    ]

    market_impact = [
        "Loose policy usually supports growth and higher-beta assets.",
        "When PMI improves while CPI stays tame, cyclicals and manufacturing gain room.",
        "When liquidity tightens, dividend and low-volatility styles usually hold up better.",
    ]

    sector_rotation = ["Growth / Tech", "Cyclicals / Manufacturing", "Dividend / Defense"]

    next_events = [
        {"date": "Next release", "event": "Watch the next CPI / PMI / M2 releases", "importance": "High"},
        {"date": "Policy", "event": "Watch central bank open-market operations", "importance": "High"},
        {"date": "Rates", "event": "Track funding rates and long-end yields", "importance": "Medium"},
    ]

    risks = [
        "Single macro prints can be noisy, so use trends.",
        "Policy and data both have lags; market reaction can lead fundamentals.",
        "If external shocks intensify, add FX and overseas rates to the framework.",
    ]

    return {
        "code": 200,
        "message": "success",
        "data": {
            "regime": regime,
            "takeaways": takeaways,
            "market_impact": market_impact,
            "sector_rotation": sector_rotation,
            "next_events": next_events,
            "risks": risks,
            "conclusion": regime["headline"],
        },
    }


@app.get("/api/v1/macro/latest")
async def macro_latest():
    row = latest_macro_row()
    if not row:
        return {"code": 200, "message": "success", "data": None}
    return {"code": 200, "message": "success", "data": normalize_macro_row(row)}


@app.get("/api/v1/macro/trend")
async def macro_trend(months: int = Query(12, ge=1, le=60)):
    rows = macro_series_rows(months)
    return {"code": 200, "message": "success", "data": rows, "count": len(rows)}


# ===================== 市场广度 =====================

@app.get("/api/v1/market/breadth")
async def market_breadth():
    latest_date = query("SELECT MAX(trade_date) as dt FROM stock_daily")[0]["dt"]
    if not latest_date:
        return {"code": 404, "message": "No market data"}
    rows = query(
        "SELECT SUM(CASE WHEN pct_chg>0 THEN 1 ELSE 0 END) as up_count, "
        "SUM(CASE WHEN pct_chg<0 THEN 1 ELSE 0 END) as down_count, "
        "SUM(CASE WHEN pct_chg=0 THEN 1 ELSE 0 END) as flat_count, "
        "ROUND(AVG(pct_chg),2) as avg_pct_chg, "
        "ROUND(SUM(amount)/100000000,2) as total_amount_yi "
        "FROM stock_daily WHERE trade_date=%s",
        (latest_date,),
    )
    result = dict(rows[0])
    result["trade_date"] = str(latest_date)
    return {"code": 200, "message": "success", "data": result}


# ===================== 涨幅榜 =====================

@app.get("/api/v1/market/top-gainers")
async def top_gainers(limit: int = Query(10, ge=1, le=50)):
    latest_date = query("SELECT MAX(trade_date) as dt FROM stock_daily")[0]["dt"]
    if not latest_date:
        return {"code": 404, "message": "No market data"}
    rows = query(
        "SELECT d.code, s.name, d.close, d.pct_chg, d.volume, d.amount, d.turnover "
        "FROM stock_daily d LEFT JOIN stock_list s ON d.code=s.code "
        "WHERE d.trade_date=%s ORDER BY d.pct_chg DESC LIMIT %s",
        (latest_date, limit),
    )
    return {"code": 200, "message": "success", "data": rows, "count": len(rows)}


# ===================== 跌幅榜 =====================

@app.get("/api/v1/market/top-losers")
async def top_losers(limit: int = Query(10, ge=1, le=50)):
    latest_date = query("SELECT MAX(trade_date) as dt FROM stock_daily")[0]["dt"]
    if not latest_date:
        return {"code": 404, "message": "No market data"}
    rows = query(
        "SELECT d.code, s.name, d.close, d.pct_chg, d.volume, d.amount, d.turnover "
        "FROM stock_daily d LEFT JOIN stock_list s ON d.code=s.code "
        "WHERE d.trade_date=%s ORDER BY d.pct_chg ASC LIMIT %s",
        (latest_date, limit),
    )
    return {"code": 200, "message": "success", "data": rows, "count": len(rows)}


# ===================== Movers + Sparkline（前端 Dashboard 用） =====================
# 为 Work 页面提供：每只票最近 N 天收盘价，前端画 sparkline。
# 避免前端对每只票单独调 /daily（N+1 问题）。

def _movers_with_spark(latest_date, order: str, limit: int, spark_days: int):
    """order: 'gainers' | 'losers'"""
    sort_dir = "DESC" if order == "gainers" else "ASC"
    movers = query(
        f"SELECT d.code, s.name, d.close, d.pct_chg, d.volume, d.amount, d.turnover "
        f"FROM stock_daily d LEFT JOIN stock_list s ON d.code=s.code "
        f"WHERE d.trade_date=%s ORDER BY d.pct_chg {sort_dir} LIMIT %s",
        (latest_date, limit),
    )
    if not movers:
        return []

    codes = [r["code"] for r in movers]
    placeholders = ",".join(["%s"] * len(codes))
    sparks = query(
        f"SELECT code, trade_date, close FROM stock_daily "
        f"WHERE code IN ({placeholders}) "
        f"AND trade_date >= DATE_SUB(%s, INTERVAL %s DAY) "
        f"ORDER BY code, trade_date ASC",
        (*codes, latest_date, spark_days + 5),
    )
    by_code: dict[str, list[float]] = {}
    for s in sparks:
        by_code.setdefault(s["code"], []).append(float(s["close"]))
    for code in codes:
        by_code.setdefault(code, [])
        # 截到最近 spark_days 条
        by_code[code] = by_code[code][-spark_days:]

    for m in movers:
        m["spark"] = by_code.get(m["code"], [])
    return movers


@app.get("/api/v1/market/movers")
async def market_movers(
    limit: int = Query(5, ge=1, le=20),
    spark_days: int = Query(20, ge=5, le=60),
):
    """同一次请求返回涨幅榜 + 跌幅榜 + 每只股的 spark（最近 N 天收盘价数组）。"""
    latest_date_row = query("SELECT MAX(trade_date) as dt FROM stock_daily")
    if not latest_date_row or not latest_date_row[0]["dt"]:
        return {"code": 404, "message": "No market data", "data": None}
    latest_date = latest_date_row[0]["dt"]

    gainers = _movers_with_spark(latest_date, "gainers", limit, spark_days)
    losers = _movers_with_spark(latest_date, "losers", limit, spark_days)

    return {
        "code": 200,
        "message": "success",
        "data": {
            "trade_date": str(latest_date),
            "spark_days": spark_days,
            "gainers": gainers,
            "losers": losers,
        },
    }


# ===================== Model picks（Work 页面"模型挑选" section） =====================

@app.get("/api/v1/model/top-picks")
async def model_top_picks(
    limit: int = Query(5, ge=1, le=20),
    direction: str = Query("up", pattern="^(up|down)$"),
    spark_days: int = Query(20, ge=5, le=60),
):
    """iTransformer 高置信度看涨/看跌票，附 sparkline。"""
    latest_pred = query("SELECT MAX(pred_date) as dt FROM stock_predict")[0]["dt"]
    if not latest_pred:
        return {"code": 404, "message": "No predictions", "data": None}

    label = 1 if direction == "up" else -1
    picks = query(
        "SELECT p.code, s.name, p.pred_label, ROUND(p.pred_prob,4) as confidence, "
        "p.model_version, d.close, d.pct_chg, d.turnover "
        "FROM stock_predict p LEFT JOIN stock_list s ON p.code=s.code "
        "LEFT JOIN stock_daily d ON d.code=p.code AND d.trade_date = ("
        "  SELECT MAX(trade_date) FROM stock_daily WHERE code=p.code"
        ") "
        "WHERE p.pred_date=%s AND p.pred_label=%s "
        "ORDER BY p.pred_prob DESC LIMIT %s",
        (latest_pred, label, limit),
    )
    if not picks:
        return {
            "code": 200,
            "message": "success",
            "data": {
                "pred_date": str(latest_pred),
                "direction": direction,
                "picks": [],
            },
        }

    codes = [r["code"] for r in picks]
    placeholders = ",".join(["%s"] * len(codes))
    sparks = query(
        f"SELECT code, trade_date, close FROM stock_daily "
        f"WHERE code IN ({placeholders}) "
        f"AND trade_date >= DATE_SUB(%s, INTERVAL %s DAY) "
        f"ORDER BY code, trade_date ASC",
        (*codes, latest_pred, spark_days + 5),
    )
    by_code: dict[str, list[float]] = {}
    for s in sparks:
        by_code.setdefault(s["code"], []).append(float(s["close"]))
    for p in picks:
        p["spark"] = by_code.get(p["code"], [])[-spark_days:]

    return {
        "code": 200,
        "message": "success",
        "data": {
            "pred_date": str(latest_pred),
            "direction": direction,
            "picks": picks,
        },
    }



# ===================== 认证状态 =====================

@app.get("/api/v1/auth/status")
async def auth_status():
    return {
        "authEnabled": False,
        "loggedIn": True,
        "passwordSet": False,
        "passwordChangeable": False,
        "setupState": "disabled",
    }


# ===================== AI 分析报告 =====================

@app.get("/api/v1/report/{code}")
async def stock_report(code: str):
    row = query("SELECT code, report_date, report_content, model_name, create_time FROM stock_report WHERE code=%s ORDER BY report_date DESC LIMIT 1", (code,))
    if not row:
        raise HTTPException(404, "No report for this stock")
    return {"code": 200, "message": "success", "data": row[0]}


@app.get("/api/v1/reports")
async def reports_latest(limit: int = Query(10, ge=1, le=500)):
    rows = query("SELECT r.code, s.name, r.report_date, LEFT(r.report_content, 6000) as preview, r.model_name FROM stock_report r LEFT JOIN stock_list s ON r.code=s.code ORDER BY r.report_date DESC, r.create_time DESC LIMIT %s", (limit,))
    return {"code": 200, "message": "success", "data": rows, "count": len(rows)}


# ============================================================
# 前端匹配路由 — 之前后端缺少导致加载失败
# ============================================================

@app.get("/api/v1/market/dashboard")
async def market_dashboard():
    """前端 fetchDashboard() 调用，复用 dashboard/summary 逻辑"""
    return await dashboard()


@app.get("/api/v1/market/indices")
async def market_indices():
    """前端 fetchIndices() 调用，当前返回空"""
    return {"code": 200, "message": "success", "data": []}


@app.get("/api/v1/journal/papers")
async def journal_papers(page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100)):
    """前端 fetchJournals() 调用，复用报告数据"""
    offset = (page - 1) * page_size
    rows = query(
        "SELECT r.code, s.name, r.report_date, LEFT(r.report_content, 6000) as preview, r.model_name "
        "FROM stock_report r LEFT JOIN stock_list s ON r.code=s.code "
        "ORDER BY r.report_date DESC, r.create_time DESC LIMIT %s OFFSET %s",
        (page_size, offset),
    )
    total = query("SELECT COUNT(*) as cnt FROM stock_report")[0]["cnt"]
    return {"code": 200, "message": "success", "data": {"items": rows, "total": total}}


@app.get("/api/v1/market/sectors")
async def market_sectors():
    """前端 fetchSectorRotation() 调用，当前返回空"""
    return {"code": 200, "message": "success", "data": {"sectors": [], "update_date": ""}}


@app.get("/api/v1/stock/detail")
async def stock_detail(code: str = Query(...), history_days: int = Query(90), spark_days: int = Query(20)):
    """前端 fetchStockDetail() 调用 — 聚合个股基础+日线+特征+预测+报告"""
    from fastapi import HTTPException
    code = normalize_code(code)
    candidates = {code}
    if code.isdigit():
        candidates.add(str(int(code)))
    ph = ", ".join(["%s"] * len(candidates))

    # 基础信息
    basic_row = query(f"SELECT code, name, exchange FROM stock_list WHERE code IN ({ph})", tuple(candidates))
    if not basic_row:
        raise HTTPException(404, "Stock not found")
    basic = normalize_stock_row(basic_row[0])

    # 最新行情
    latest = query(
        f"SELECT trade_date, open, high, low, close, volume, amount, pct_chg, turnover "
        f"FROM stock_daily WHERE code IN ({ph}) AND close IS NOT NULL "
        "ORDER BY trade_date DESC LIMIT 1",
        tuple(candidates),
    )
    latest = latest[0] if latest else None

    # 日线
    daily = query(
        f"SELECT trade_date, open, high, low, close, volume, amount, pct_chg, amplitude, turnover "
        f"FROM stock_daily WHERE code IN ({ph}) ORDER BY trade_date DESC LIMIT %s",
        tuple(list(candidates) + [history_days]),
    )
    daily.reverse()

    # 预测
    pred = query(
        f"SELECT pred_date, pred_label, ROUND(pred_prob,4) as confidence, model_version "
        f"FROM stock_predict WHERE code IN ({ph}) ORDER BY pred_date DESC LIMIT 1",
        tuple(candidates),
    )
    pred = pred[0] if pred else None

    # 报告
    report = query(
        "SELECT code, report_date, report_content, model_name, create_time "
        "FROM stock_report WHERE code IN ({ph}) ORDER BY report_date DESC LIMIT 1".replace("{ph}", ph),
        tuple(candidates),
    )
    report = report[0] if report else None

    return {
        "code": 200, "message": "success",
        "data": {
            "basic": basic,
            "latest": latest,
            "daily": daily,
            "spark": [float(r["close"]) for r in daily[-spark_days:]] if daily else [],
            "predict": pred,
            "report": report,
        },
    }


# ============================================================
# Catch-all: 未实现端点统一返回 200，避免前端请求报错
# ============================================================

# ============================================================
# Stub endpoints: 未实现但前端频繁调用的关键API
# ============================================================

@app.get("/api/v1/agent/skills")
async def stub_agent_skills():
    return {"code": 200, "message": "success", "data": {"skills": [], "default_skill_id": ""}}


@app.get("/api/v1/agent/chat/sessions")
async def stub_agent_sessions(limit: int = 50):
    return {"code": 200, "message": "success", "data": {"sessions": []}}


@app.get("/api/v1/system/config/setup/status")
async def stub_setup_status():
    return {"code": 200, "message": "success", "data": {"setup_state": "completed", "auth_enabled": False}}


@app.get("/api/v1/stocks/watchlist")
async def stub_watchlist():
    return {"code": 200, "message": "success", "data": {"watchlist": [], "count": 0}}


@app.get("/api/v1/history")
async def stub_history():
    return {"code": 200, "message": "success", "data": {"records": [], "total": 0}}


@app.get("/api/v1/history/stocks")
async def stub_history_stocks():
    return {"code": 200, "message": "success", "data": {"stocks": [], "total": 0}}


@app.get("/api/v1/analysis/tasks")
async def stub_analysis_tasks():
    return {"code": 200, "message": "success", "data": {"tasks": [], "total": 0}}


@app.get("/api/v1/system/config")
async def stub_system_config():
    return {"code": 200, "message": "success", "data": {"items": [], "config_version": "0", "mask_token": "******"}}


@app.api_route("/api/v1/{path:path}", methods=["GET", "POST", "PUT", "DELETE", "PATCH"])
async def catch_all_unimplemented(path: str):
    return {"code": 200, "message": "not implemented", "data": {}}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)



