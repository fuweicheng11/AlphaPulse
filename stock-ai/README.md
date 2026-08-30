# 🚀 AlphaPulse — 基于大数据的股票趋势预测分析平台

> 课程：大数据认知实训 | 组长：付维成 | 成员：张泽锋 / 吴云龙 / 张智斌 | 指导：兰鹰
---

## 🎯 项目目标

借鉴同花顺核心功能，构建集**数据采集 → 数仓建模 → 特征工程 → AI预测 → 大模型报告 → 可视化**于一体的股票智能分析平台。

- 覆盖沪深300成分股日线行情、财务指标、宏观数据、新闻舆情
- 四层数据仓库（ODS → DWD → DWS → ADS），HDFS + MySQL 存储
- iTransformer (ICLR 2024) 多变量时序模型，3 分类准确率 40%（随机基线 33%）
- DeepSeek 大模型自动生成 291 份个股分析报告（~50 万字）
- AlphaPulse 前端：React + TypeScript + Vite，高端金融终端风格

---

## 🛠️ 技术架构
```
┌────────────────────────────────────────────────┐
│     可视化展示层 — AlphaPulse 前端                │
│  Hero · Dashboard · Market · StockDetail        │
│  Macro · Journal                                │
│  Space Grotesk + Inter + JetBrains Mono         │
│  全屏视频背景 · 玻璃拟态导航 · 实时跑马灯          │
├────────────────────────────────────────────────┤
│     服务接口层 (FastAPI 17 端点)                   │
│     股票查询 / 预测 / 报告 / 宏观 / 市场广度        │
├────────────────────────────────────────────────┤
│      AI 建模层 (iTransformer + DeepSeek)          │
│     变量间Attention 分类 + LLM 报告生成            │
├────────────────────────────────────────────────┤
│     数据计算层 (Spark ETL + PyTorch 特征工程)       │
├────────────────────────────────────────────────┤
│    数据存储层 (HDFS ODS + MySQL agri_ai)          │
├────────────────────────────────────────────────┤
│   数据采集层 (Python + akshare 沪深300)             │
└────────────────────────────────────────────────┘
```

---

## 🚀 环境

| 组件 | 说明 |
|------|------|
| 虚拟机集群 | node1(192.168.56.101)/node2(102)/node3(103) |
| Hadoop | 3.3.4 / Hive 4.0.1 / Spark 4.1.1 |
| MySQL | agri@192.168.56.101:3306（密码见 `.env`，从环境变量读取） |
| Python API | F:\Python\python.exe (3.13) |
| Python 模型 | conda activate z (PyTorch 2.3.1 CUDA) |
| Node.js | >= 20.19 |
| 前端 | AlphaPulse: React + TypeScript + Vite |
| 字体 | Space Grotesk / Inter / JetBrains Mono |
| 图表 | Remix Icon 4.5 + Font Awesome 6 |

---

## 📡 FastAPI 接口

| 端点 | 说明 |
|------|------|
| `/api/v1/stocks` | 股票列表 / 搜索 |
| `/api/v1/stock/{code}/info` | 基本信息 + 最新行情 |
| `/api/v1/stock/{code}/daily?days=` | 日线 OHLCV |
| `/api/v1/stock/{code}/features?days=` | 24 个技术指标 |
| `/api/v1/stock/{code}/predict` | 个股 AI 预测 |
| `/api/v1/predictions` | 全量预测结果 |
| `/api/v1/dashboard/summary` | 大盘概览 |
| `/api/v1/macro/latest` | 最新宏观指标 |
| `/api/v1/macro/trend` | 宏观趋势 |
| `/api/v1/market/breadth` | 市场广度（涨跌家数） |
| `/api/v1/market/top-gainers` | 涨幅榜 |
| `/api/v1/market/top-losers` | 跌幅榜 |
| `/api/v1/report/{code}` | AI 分析报告 |
| `/api/v1/reports` | 报告列表 |
| `/api/v1/auth/status` | 认证状态 |

---

## 🧩 模型

| 项目 | 值 |
|------|-----|
| 模型 | iTransformer (ICLR 2024) |
| 输入 | 28 特征 × 20 天窗口 |
| 输出 | 3 分类（涨/跌/平） |
| 准确率 | 39.97%（随机基线 33%） |
| F1-macro | 36.55% |
| 参数量 | 614,787 |
| 训练轮次 | 3 轮调优（全局 Scaler + 强正则化） |
| 权重 | `model/checkpoints/itransformer_best.pt` |

---

## 🚀 快速启动
```powershell
# 终端 1：后端
cd C:\Users\ZhangZF\1\stock-ai
F:\Python\python.exe api/main.py        # → http://127.0.0.1:8000/docs

# 终端 2：AlphaPulse 前端
cd C:\Users\ZhangZF\1\alphapulse
npm run dev                              # → http://localhost:5173

# 终端 3：模型预测 + 报告（需 conda z）
cd C:\Users\ZhangZF\1\stock-ai\model
conda activate z
python predict.py                        # 预测 → MySQL
python report.py --all                   # 批量报告 → MySQL
```

---

## 📁 项目结构

```
stock-ai/
├── api/main.py                         # FastAPI 后端（17 端点）
├── model/
│   ├── config.py                        # 训练配置
│   ├── itransformer.py                  # iTransformer 模型
│   ├── dataset.py                       # 数据加载管道
│   ├── train.py                         # 训练脚本（GPU + 早停）
│   ├── predict.py                       # 预测 → MySQL
│   ├── report.py                        # DeepSeek 报告 → MySQL
│   └── checkpoints/
│       └── itransformer_best.pt         # 训练好权重
├── alphapulse/                          # AlphaPulse 前端
│   └── src/
│       ├── pages/home/
│       │   ├── page.tsx                 # 主页布局
│       │   └── components/
│       │       ├── Hero.tsx             # 全屏视频 Hero
│       │       ├── Work.tsx             # Dashboard 功能卡片
│       │       ├── SearchWatchlist.tsx   # 市场行情 + 自选股
│       │       ├── StockDetail.tsx       # 个股指标详情
│       │       ├── Macro.tsx            # 宏观数据
│       │       ├── Journal.tsx          # 研报订阅
│       │       └── Navbar.tsx           # 玻璃拟态导航
│       ├── mocks/stocks.ts             # 模拟股票数据
│       ├── i18n/                        # 国际化
│       └── router/                      # 路由
├── pipeline/                            # 数据采集脚本
├── data/raw/                            # 原始 CSV 数据
└── docs/
     ├── 接手文档.md                       # 新人入口（含完整启动指南）
     ├── 项目进度日志.md                   # 完整操作记录
     └── ...                              # 其他设计文档
```

---

## 📊 MySQL 数据表
| 表名 | 行数 | 说明 |
|------|------|------|
| stock_list | 300 | 沪深300 成分股 |
| stock_daily | 74,478 | 日线行情（前复权） |
| stock_feature | 68,367 | 28 个特征（技术+宏观） |
| stock_predict | 291+ | AI 预测结果 |
| stock_report | 238 | DeepSeek 分析报告（~50 万字） |

---

## 📋 协作规范（Agent 必须遵守）
1. 每步操作必须更新 `docs/项目进度日志.md` 和 `docs/接手文档.md`
2. 先读文档再动手，接手文档确保新对话可无缝继续
3. 数据采集优先于建模，数据不到位不往下一步走
4. Model 训练用 `conda activate z`，API/Web 用 `F:\Python\python.exe`
5. 前端文件编码必须为 UTF-8 无 BOM，禁止使用 PowerShell `Out-File -Encoding UTF8`（会加 BOM）
