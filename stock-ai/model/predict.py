"""预测脚本：加载模型 → 预测最新数据 → 写入 stock_predict 表"""

import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy as np
import pymysql
import torch
from sklearn.preprocessing import StandardScaler
import config
from itransformer import iTransformer


def load_checkpoint(path):
    ckpt = torch.load(path, map_location="cpu", weights_only=False)
    scaler = StandardScaler()
    scaler.mean_ = np.array(ckpt["scaler_mean"], dtype=np.float32)
    scaler.scale_ = np.array(ckpt["scaler_scale"], dtype=np.float32)
    feature_cols = ckpt["feature_cols"]
    n_vars = ckpt["n_vars"]
    seq_len = ckpt["seq_len"]

    model = iTransformer(
        n_vars=n_vars, seq_len=seq_len,
        d_model=config.D_MODEL, n_heads=config.N_HEADS, n_layers=config.N_LAYERS,
        d_ff=config.D_FF, dropout=config.DROPOUT, num_classes=config.NUM_CLASSES,
    )
    model.load_state_dict(ckpt["model_state_dict"])
    model.eval()
    return model, scaler, feature_cols, n_vars, seq_len


def predict_all():
    """预测所有股票的最新方向并写入 MySQL"""
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    ckpt_path = os.path.join(config.MODEL_DIR, config.MODEL_NAME + ".pt")
    print("Loading model:", ckpt_path)
    model, scaler, feature_cols, n_vars, seq_len = load_checkpoint(ckpt_path)
    model = model.to(device)

    # 从 MySQL 加载最新数据
    conn = pymysql.connect(**config.MYSQL_CONFIG)
    try:
        cur = conn.cursor()
        cols_sql = ", ".join(feature_cols)
        sql = "SELECT code, trade_date, " + cols_sql + " FROM stock_feature ORDER BY code, trade_date"
        cur.execute(sql)
        rows = cur.fetchall()
    finally:
        conn.close()

    # 按股票分组
    stock_data = {}
    for row in rows:
        code = row[0]
        date = str(row[1])
        vals = [float(v) if v is not None else 0.0 for v in row[2:]]
        if code not in stock_data:
            stock_data[code] = []
        stock_data[code].append((date, vals))

    # 预测每只股票
    from datetime import date as dt
    today = str(dt.today())
    predictions = []

    for code, items in stock_data.items():
        if len(items) < seq_len:
            continue
        # 取最近 seq_len 天的特征
        recent = items[-seq_len:]
        X_raw = np.array([v for _, v in recent], dtype=np.float32)
        X_scaled = scaler.transform(X_raw)
        X_tensor = torch.from_numpy(X_scaled.T).unsqueeze(0).to(device)  # (1, V, L)

        with torch.no_grad():
            logits = model(X_tensor)
            probs = torch.softmax(logits, dim=1)
            pred = logits.argmax(dim=1).item()
            confidence = probs[0, pred].item()

        original_label = config.LABEL_REV[pred]
        predictions.append((code, today, original_label, round(confidence, 4)))

    print("Predictions:", len(predictions))
    if predictions:
        up = sum(1 for p in predictions if p[2] == 1)
        down = sum(1 for p in predictions if p[2] == -1)
        flat = len(predictions) - up - down
        print("  Up:", up, "Down:", down, "Flat:", flat)

    # 写入 MySQL
    conn = pymysql.connect(**config.MYSQL_CONFIG)
    try:
        cur = conn.cursor()
        cur.executemany(
            "INSERT INTO stock_predict (code, pred_date, pred_label, pred_prob, model_version, create_time) "
            "VALUES (%s, %s, %s, %s, %s, NOW()) "
            "ON DUPLICATE KEY UPDATE pred_label=VALUES(pred_label), pred_prob=VALUES(pred_prob), model_version=VALUES(model_version), create_time=NOW()",
            [(code, pred_date, pred_label, pred_prob, config.MODEL_NAME) for code, pred_date, pred_label, pred_prob in predictions]
        )
        conn.commit()
        print("Wrote", cur.rowcount, "predictions to stock_predict")
    finally:
        conn.close()

    return predictions


if __name__ == "__main__":
    predict_all()
