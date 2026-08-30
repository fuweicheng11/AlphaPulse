"""数据加载：MySQL -> 全局标准化 -> 滑动窗口"""

import numpy as np
import pymysql
from sklearn.preprocessing import StandardScaler
import torch
from torch.utils.data import Dataset, DataLoader
from collections import Counter
import config


def load_raw_data():
    conn = pymysql.connect(**config.MYSQL_CONFIG)
    try:
        cur = conn.cursor()
        cols = ", ".join(config.FEATURE_COLS)
        sql = "SELECT code, trade_date, " + cols + ", " + config.TARGET_COL + " FROM stock_feature ORDER BY code, trade_date"
        cur.execute(sql)
        rows = cur.fetchall()
    finally:
        conn.close()

    stock_data = {}
    for row in rows:
        code = row[0]
        date = str(row[1])
        vals = [float(v) if v is not None else 0.0 for v in row[2:-1]]
        target = row[-1]
        if code not in stock_data:
            stock_data[code] = []
        stock_data[code].append((date, vals, target))
    return stock_data


def build_sequences(stock_data, scaler=None):
    """用全局 StandardScaler 标准化，按时间点划分 train/val/test"""
    all_feats = []
    for items in stock_data.values():
        for _, feats, _ in items:
            all_feats.append(feats)
    all_feats = np.array(all_feats, dtype=np.float32)

    if scaler is None:
        scaler = StandardScaler()
        scaler.fit(all_feats)
    scaled = scaler.transform(all_feats)

    # 放回各股票
    idx = 0
    sequences = []
    for code, items in stock_data.items():
        n = len(items)
        feats_arr = scaled[idx:idx + n]
        dates = [d for d, _, _ in items]
        targets = [t for _, _, t in items]
        idx += n

        for i in range(config.SEQ_LEN, n - config.PRED_HORIZON + 1):
            X = feats_arr[i - config.SEQ_LEN:i]
            y_val = targets[i + config.PRED_HORIZON - 1]
            end_date = dates[i + config.PRED_HORIZON - 1]
            if y_val is None or np.isnan(y_val):
                continue
            y_label = config.LABEL_MAP.get(int(y_val), 1)
            sequences.append((X, y_label, end_date))

    train_X, train_y = [], []
    val_X, val_y = [], []
    test_X, test_y = [], []

    for X, y_label, end_date in sequences:
        if end_date <= config.TRAIN_END:
            train_X.append(X); train_y.append(y_label)
        elif end_date <= config.VAL_END:
            val_X.append(X); val_y.append(y_label)
        else:
            test_X.append(X); test_y.append(y_label)

    def to_array(X_list, y_list):
        if not X_list:
            return np.empty((0, len(config.FEATURE_COLS), config.SEQ_LEN), dtype=np.float32), np.empty((0,), dtype=np.int64)
        return np.array(X_list, dtype=np.float32).transpose(0, 2, 1), np.array(y_list, dtype=np.int64)

    return to_array(train_X, train_y), to_array(val_X, val_y), to_array(test_X, test_y), scaler


class StockDataset(Dataset):
    def __init__(self, X, y):
        self.X = torch.from_numpy(X)
        self.y = torch.from_numpy(y)

    def __len__(self):
        return len(self.X)

    def __getitem__(self, idx):
        return self.X[idx], self.y[idx]


def load_and_prepare():
    print("Loading data...")
    stock_data = load_raw_data()
    print("  Stocks:", len(stock_data))

    print("Building sequences (global StandardScaler)...")
    (X_train, y_train), (X_val, y_val), (X_test, y_test), scaler = build_sequences(stock_data)

    print("  Train:", X_train.shape[0])
    print("  Val:", X_val.shape[0])
    print("  Test:", X_test.shape[0])

    counter = Counter(y_train.tolist())
    total = sum(counter.values())
    weights = [total / max(counter.get(i, 1), 1) for i in range(config.NUM_CLASSES)]
    class_weights = torch.tensor(weights, dtype=torch.float32)
    print("  Class dist:", dict(counter))

    train_loader = DataLoader(StockDataset(X_train, y_train), batch_size=config.BATCH_SIZE, shuffle=True, pin_memory=True)
    val_loader = DataLoader(StockDataset(X_val, y_val), batch_size=config.BATCH_SIZE, shuffle=False, pin_memory=True)
    test_loader = DataLoader(StockDataset(X_test, y_test), batch_size=config.BATCH_SIZE, shuffle=False, pin_memory=True)

    return train_loader, val_loader, test_loader, class_weights, scaler, (len(config.FEATURE_COLS), config.SEQ_LEN)
