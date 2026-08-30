"""iTransformer (ICLR 2024) 配置 - v3 混合优化版"""
import os

MYSQL_CONFIG = {
    "host": os.environ.get("MYSQL_HOST", "192.168.56.101"),
    "port": int(os.environ.get("MYSQL_PORT", "3306")),
    "user": os.environ.get("MYSQL_USER", "agri"),
    "password": os.environ.get("MYSQL_PASSWORD", ""),
    "database": os.environ.get("MYSQL_DATABASE", "agri_ai"),
    "charset": "utf8mb4",
}

FEATURE_COLS = [
    "ma5", "ma10", "ma20", "ma60",
    "macd_dif", "macd_dea", "macd_bar",
    "rsi",
    "boll_upper", "boll_mid", "boll_lower", "boll_width",
    "atr", "volume_ma5", "volume_ratio",
    "ret_1d", "ret_5d", "ret_20d", "volatility",
    "kdj_k", "kdj_d", "kdj_j",
    "turnover_z", "price_position",
    "shibor_on", "cpi_yoy", "pmi", "m2_growth",
]

TARGET_COL = "target"
SEQ_LEN = 20               # 缩短序列减少过拟合
PRED_HORIZON = 1

TRAIN_END = "2026-04-30"
VAL_END = "2026-05-31"

# === 模型 ===
D_MODEL = 128
N_HEADS = 4
N_LAYERS = 3
D_FF = 512
DROPOUT = 0.25

# === 训练 ===
BATCH_SIZE = 256
LEARNING_RATE = 5e-4
WEIGHT_DECAY = 2e-3
EPOCHS = 120
PATIENCE = 20
GRAD_CLIP = 1.0

MODEL_DIR = "model/checkpoints"
MODEL_NAME = "itransformer_best"
NUM_CLASSES = 3
LABEL_MAP = {-1: 0, 0: 1, 1: 2}
LABEL_REV = {0: -1, 1: 0, 2: 1}
