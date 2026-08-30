"""DeepSeek 个股分析报告生成器"""

import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import pymysql
# import httpx
from openai import OpenAI
import config

API_KEY = os.environ.get("DEEPSEEK_API_KEY", "")
API_BASE = os.environ.get("DEEPSEEK_API_BASE", "https://api.deepseek.com/v1")
MODEL = os.environ.get("DEEPSEEK_MODEL", "deepseek-chat")

# 禁用代理直连

client = OpenAI(api_key=API_KEY, base_url=API_BASE)


def get_db():
    return pymysql.connect(**config.MYSQL_CONFIG, cursorclass=pymysql.cursors.DictCursor)


def fetch_stock_data(code):
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute("SELECT name, exchange FROM stock_list WHERE code=%s", (code,))
        stock = cur.fetchone()
        if not stock:
            return None

        cur.execute(
            "SELECT trade_date, open, high, low, close, volume, pct_chg, turnover "
            "FROM stock_daily WHERE code=%s ORDER BY trade_date DESC LIMIT 5",
            (code,),
        )
        daily = cur.fetchall()
        daily.reverse()

        cur.execute(
            "SELECT trade_date, ma5, ma10, ma20, ma60, macd_dif, macd_dea, macd_bar, "
            "rsi, boll_upper, boll_mid, boll_lower, kdj_k, kdj_d, kdj_j, "
            "volume_ratio, volatility, price_position "
            "FROM stock_feature WHERE code=%s ORDER BY trade_date DESC LIMIT 1",
            (code,),
        )
        feat = cur.fetchone()

        cur.execute(
            "SELECT pred_label, pred_prob, model_version FROM stock_predict "
            "WHERE code=%s ORDER BY pred_date DESC LIMIT 1",
            (code,),
        )
        pred = cur.fetchone()

        cur.execute(
            "SELECT trade_date, shibor_on, cpi_yoy, pmi, m2_growth "
            "FROM stock_feature WHERE shibor_on IS NOT NULL ORDER BY trade_date DESC LIMIT 1"
        )
        macro = cur.fetchone()

    finally:
        conn.close()

    return {"code": code, "name": stock["name"], "exchange": stock["exchange"],
            "daily": daily, "features": feat, "prediction": pred, "macro": macro}


def format_context(data):
    d = data["daily"]; f = data["features"]; p = data.get("prediction") or {}; m = data.get("macro") or {}
    latest = d[-1] if d else {}

    lines = [
        "=== " + data["code"] + " " + data["name"] + " (" + data["exchange"] + ") ===",
        "",
        "【最新行情】" + str(latest.get("trade_date", "N/A")),
        "  收盘: " + str(round(latest.get("close", 0), 2)),
        "  涨跌幅: " + str(round(latest.get("pct_chg", 0), 2)) + "%",
        "  成交量: " + str(round(latest.get("volume", 0) / 10000, 0)) + "万手",
        "  换手率: " + str(round(latest.get("turnover", 0), 2)) + "%",
        "",
        "近5日:",
    ]
    for r in d[-5:]:
        chg = round(r.get("pct_chg", 0), 2)
        lines.append("  " + str(r["trade_date"]) + " 收" + str(round(r["close"], 2)) + " " + ("+%.2f%%" % chg if chg >= 0 else "%.2f%%" % chg))

    if f:
        lines.extend([
            "",
            "【技术指标】",
            "  MA5=%.2f MA10=%.2f MA20=%.2f MA60=%.2f" % (f["ma5"], f["ma10"], f["ma20"], f["ma60"]),
            "  MACD DIF=%.3f DEA=%.3f BAR=%.3f" % (f["macd_dif"], f["macd_dea"], f["macd_bar"]),
            "  RSI=%.1f" % f["rsi"],
            "  布林 上%.2f 中%.2f 下%.2f" % (f["boll_upper"], f["boll_mid"], f["boll_lower"]),
            "  KDJ K=%.1f D=%.1f J=%.1f" % (f["kdj_k"], f["kdj_d"], f["kdj_j"]),
            "  股价位置 %.1f%% (60日)" % (f["price_position"] * 100),
            "  波动率 %.2f" % f["volatility"],
        ])

    if p:
        lb = {1: "看涨", -1: "看跌", 0: "震荡"}.get(p["pred_label"], "N/A")
        lines.extend([
            "",
            "【AI预测】",
            "  方向: " + lb,
            "  置信度: %.1f%%" % (p["pred_prob"] * 100),
            "  模型: " + str(p.get("model_version", "N/A")),
        ])

    if m:
        lines.extend([
            "",
            "【宏观】(" + str(m["trade_date"]) + ")",
            "  Shibor隔夜: %.3f%%" % m["shibor_on"],
            "  CPI同比: %.1f%%" % m["cpi_yoy"],
            "  PMI: %.1f" % m["pmi"],
            "  M2增速: %.2f%%" % m["m2_growth"],
        ])
    return "\n".join(lines)


SYSTEM_PROMPT = """你是一位专业的A股分析师。根据股票技术数据、AI预测和宏观环境，生成简洁的个股分析报告。

要求：
1. 中文 Markdown 格式
2. 包含：**行情速览**、**技术面分析**、**AI预测解读**、**宏观影响**、**风险提示**
3. 总字数 300-500 字，语言专业但易懂
4. 末尾注明「以上分析基于AI模型和历史数据，不构成投资建议」
"""


def generate_report(code):
    data = fetch_stock_data(code)
    if not data:
        return None
    ctx = format_context(data)
    try:
        resp = client.chat.completions.create(
            model=MODEL,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": "请生成分析报告：\n\n" + ctx},
            ],
            temperature=0.7,
            max_tokens=1200,
        )
        return resp.choices[0].message.content
    except Exception as e:
        print("  [ERR] " + str(e)[:120])
        return None


def save_report(code, date, content):
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute(
            "INSERT INTO stock_report (code, report_date, report_content, model_name) "
            "VALUES (%s,%s,%s,%s) ON DUPLICATE KEY UPDATE report_content=VALUES(report_content), create_time=NOW()",
            (code, date, content, MODEL),
        )
        conn.commit()
    finally:
        conn.close()


def main(codes=None, limit=5):
    if codes is None:
        conn = get_db()
        try:
            cur = conn.cursor()
            cur.execute(
                "SELECT code FROM stock_predict WHERE pred_date=(SELECT MAX(pred_date) FROM stock_predict) "
                "ORDER BY pred_prob DESC LIMIT " + str(limit)
            )
            codes = [r["code"] for r in cur.fetchall()]
        finally:
            conn.close()

    from datetime import date
    today = str(date.today())
    ok = 0
    print("Generating " + str(len(codes)) + " reports...")

    for i, code in enumerate(codes):
        print("[" + str(i + 1) + "/" + str(len(codes)) + "] " + code + "...", end=" ", flush=True)
        report = generate_report(code)
        if report:
            save_report(code, today, report)
            ok += 1
            print("OK (" + str(len(report)) + "c)")
        else:
            print("FAILED")
        if i < len(codes) - 1:
            time.sleep(1.5)

    print("\nDone: " + str(ok) + "/" + str(len(codes)))


if __name__ == "__main__":
    import argparse
    p = argparse.ArgumentParser()
    p.add_argument("--codes", nargs="*")
    p.add_argument("--limit", type=int, default=10)
    p.add_argument("--all", action="store_true")
    args = p.parse_args()
    main(codes=args.codes, limit=291 if args.all else args.limit)
