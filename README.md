# 🚀 AlphaPulse — 基于大数据的股票趋势预测分析平台

> 借鉴同花顺核心功能，构建集 **数据采集 → 数仓建模 → 特征工程 → AI 预测 → 大模型研报 → 可视化** 于一体的股票智能分析平台。

[![React](https://img.shields.io/badge/React-18-61dafb?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646cff?logo=vite)](https://vite.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.x-009688?logo=fastapi)](https://fastapi.tiangolo.com/)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.3-ee4c2c?logo=pytorch)](https://pytorch.org/)

---

## 📌 项目简介

AlphaPulse 是一个面向 A 股（沪深 300 成分股）的智能分析平台，覆盖：

- **数据采集**：Python + akshare 抓取沪深 300 日线行情、财务指标、宏观数据
- **数仓建模**：四层数据仓库（ODS → DWD → DWS → ADS），HDFS + MySQL 存储
- **AI 预测**：iTransformer (ICLR 2024) 多变量时序模型，对个股做涨/跌/平三分类
- **大模型研报**：DeepSeek 自动生成个股分析报告（~50 万字 / 238+ 篇）
- **可视化前端**：React + Three.js（R3F）「杂志级极简排版 + 3D 特征地形」

---

## ✨ 功能特性

| 模块 | 说明 |
|------|------|
| 🎬 Hero 首屏 | 全屏视频背景 + 电影感开场动画 |
| 📊 Dashboard | 大盘概览、涨跌家数、AI 功能卡片 |
| 🔍 市场行情 | 股票搜索、自选股、实时跑马灯 |
| 📈 个股详情 | K 线图、28 维技术指标、3D 特征地形 |
| 🧠 模型判读 | iTransformer 涨/跌/平三分类 + 置信度 |
| 📝 AI 研报 | DeepSeek 五段式中文分析报告 |
| 🌍 宏观面板 | PMI / CPI / M2 / Shibor 趋势与市场状态 |
| 🌐 国际化 | 中 / 英双语切换 |

---

## 🏗️ 技术架构

```
┌────────────────────────────────────────────────┐
│     可视化展示层 — AlphaPulse 前端                │
│  Hero · Dashboard · Market · StockDetail        │
│  Macro · Journal                                │
│  React 18 + TypeScript + Vite + Three.js        │
├────────────────────────────────────────────────┤
│     服务接口层 (FastAPI，30+ 端点)                │
│     股票查询 / 预测 / 报告 / 宏观 / 市场广度        │
├────────────────────────────────────────────────┤
│      AI 建模层 (iTransformer + DeepSeek)          │
│     变量间 Attention 分类 + LLM 报告生成            │
├────────────────────────────────────────────────┤
│     数据计算层 (Spark ETL + PyTorch 特征工程)       │
├────────────────────────────────────────────────┤
│    数据存储层 (HDFS ODS + MySQL agri_ai)          │
├────────────────────────────────────────────────┤
│   数据采集层 (Python + akshare 沪深300)             │
└────────────────────────────────────────────────┘
```

---

## 📁 目录结构

```
xiangmu/
├── alphapulse/               # 前端（Vite + React 18 + TS）
│   ├── src/
│   │   ├── api/client.ts     # API 调用封装
│   │   ├── pages/home/       # 主页及组件
│   │   │   └── components/
│   │   │       ├── Hero.tsx              # 全屏视频 Hero
│   │   │       ├── Work.tsx              # AI 功能卡片
│   │   │       ├── SearchWatchlist.tsx   # 搜索 + 自选股
│   │   │       ├── StockDetail.tsx       # 个股详情
│   │   │       ├── Macro.tsx             # 宏观数据
│   │   │       ├── Journal.tsx           # 研报列表
│   │   │       ├── Navbar.tsx            # 导航栏
│   │   │       └── _atoms/              # 原子组件（K线/3D/Sparkline）
│   │   ├── mocks/stocks.ts   # 模拟数据（无后端可独立运行）
│   │   ├── i18n/             # 中英国际化
│   │   └── router/           # 路由
│   ├── vite.config.ts        # Vite 配置（/api → 8000 代理）
│   └── package.json
├── stock-ai/                 # 后端（Python FastAPI）
│   ├── api/
│   │   ├── main.py           # FastAPI 主程序（30+ 端点）
│   │   └── db.py             # MySQL 连接池
│   ├── model/                # iTransformer 模型
│   │   ├── config.py         # 训练配置
│   │   ├── itransformer.py   # 模型定义
│   │   ├── dataset.py        # 数据加载管道
│   │   ├── train.py          # 训练脚本
│   │   ├── predict.py        # 预测 → MySQL
│   │   └── report.py         # DeepSeek 报告 → MySQL
│   ├── pipeline/             # 数据采集/清洗/入库脚本（00~08）
│   ├── sql/                  # Hive ODS 建表脚本
│   ├── data/                 # 原始/清洗/特征数据（git 忽略）
│   └── requirements.txt
├── static/                   # 静态股票索引
├── scripts/                  # 启动脚本
├── docs/                     # 项目文档
└── .env.example              # 环境变量模板
```

---

## 🚀 快速开始

### 0. 环境要求

| 组件 | 版本要求 |
|------|---------|
| Node.js | >= 20.19 |
| Python | 3.13（模型训练需 `conda` + PyTorch 2.3.1 CUDA） |
| MySQL | 5.7+（存储行情、特征、预测、报告） |
| Hadoop / Spark | 可选（仅数据采集与数仓流程需要） |

### 1. 配置环境变量（重要）

代码已做**敏感信息脱敏**，数据库密码、DeepSeek Key 等一律从环境变量读取，不再硬编码。

```bash
# 复制模板
cp .env.example .env
```

编辑 `.env`，填入真实值：

```ini
DEEPSEEK_API_KEY=sk-你的key
MYSQL_HOST=192.168.56.101
MYSQL_PORT=3306
MYSQL_USER=agri
MYSQL_PASSWORD=你的数据库密码
MYSQL_DATABASE=agri_ai
SSH_HOST=192.168.56.101
SSH_USER=bigdata
SSH_PASSWORD=你的ssh密码
```

> 代码通过 `os.environ.get()` 读取这些变量，请确保启动后端前已将它们注入环境。Windows 下可在当前终端执行 `set MYSQL_PASSWORD=xxx`，或由 IDE / 启动脚本注入。

### 2. 启动后端

```bash
cd stock-ai
pip install -r requirements.txt

# 方式一：直接运行
python api/main.py

# 方式二：uvicorn
python -m uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload
```

后端启动后访问接口文档：http://127.0.0.1:8000/docs

### 3. 启动前端

```bash
cd alphapulse
npm install
npm run dev
```

浏览器打开：**http://localhost:5173**

> 前端通过 Vite 代理将 `/api/*` 转发到 `http://localhost:8000`，无需额外配置 CORS。

### 4. （可选）构建生产版本

```bash
cd alphapulse
npm run build      # 产物输出到 dist/
npm run preview    # 本地预览构建结果
```

---

## 🧠 模型训练与报告生成

模型使用 iTransformer 对个股做三分类预测，报告由 DeepSeek 生成。

```bash
cd stock-ai/model
conda activate z          # 需要 PyTorch 2.3.1 + CUDA

# 训练（含早停，输出 best 权重到 model/checkpoints/）
python train.py

# 批量预测 → 写入 MySQL stock_predict 表
python predict.py

# 生成 DeepSeek 分析报告 → 写入 MySQL stock_report 表
python report.py --all          # 全部个股
python report.py --limit 10     # 只生成前 10 只
```

**模型配置概览**：

| 项目 | 值 |
|------|-----|
| 模型 | iTransformer (ICLR 2024) |
| 输入 | 28 特征 × 20 天窗口 |
| 输出 | 3 分类（涨 / 跌 / 平） |
| 准确率 | 39.97%（随机基线 33%） |
| 参数量 | 614,787 |

---

## 📡 API 接口一览

| 端点 | 说明 |
|------|------|
| `GET /api/v1/hello` | 健康检查 |
| `GET /api/v1/stock/list` | 股票列表（分页） |
| `GET /api/v1/stock/search?q=` | 股票搜索 |
| `GET /api/v1/stock/{code}/info` | 基本信息 + 最新行情 |
| `GET /api/v1/stock/{code}/daily?days=` | 日线 OHLCV |
| `GET /api/v1/stock/{code}/features?days=` | 技术指标 |
| `GET /api/v1/stock/{code}/predict` | 个股 AI 预测 |
| `GET /api/v1/predictions` | 全量预测结果 |
| `GET /api/v1/dashboard/summary` | 大盘概览 |
| `GET /api/v1/macro/overview` | 宏观总览 + 市场状态 |
| `GET /api/v1/macro/series?months=` | 宏观趋势 |
| `GET /api/v1/market/breadth` | 市场广度（涨跌家数） |
| `GET /api/v1/market/movers` | 涨幅榜 + 跌幅榜 + spark |
| `GET /api/v1/model/top-picks` | 模型高置信度选股 |
| `GET /api/v1/report/{code}` | 个股 AI 分析报告 |
| `GET /api/v1/reports` | 报告列表 |

完整接口见启动后的 **http://127.0.0.1:8000/docs**（Swagger UI）。

---

## 📊 数据资产

| 表名 | 行数 | 说明 |
|------|------|------|
| stock_list | 300 | 沪深 300 成分股 |
| stock_daily | 74,478 | 日线行情（前复权） |
| stock_feature | 68,367 | 28 个特征（技术 + 宏观） |
| stock_predict | 291+ | AI 预测结果 |
| stock_report | 238 | DeepSeek 分析报告 |

> 原始数据文件（约 130MB CSV / 模型权重 / SQL 备份）已通过 `.gitignore` 排除，不纳入版本库。如需完整数据，请按 `stock-ai/pipeline/` 脚本重新采集，或联系项目维护者。

---

## ⚠️ 注意事项

1. **敏感信息**：所有密钥 / 密码一律放 `.env`（已被 git 忽略），严禁硬编码提交。
2. **前端编码**：前端文件必须为 UTF-8 无 BOM，禁止使用 PowerShell `Out-File -Encoding UTF8`（会加 BOM）。
3. **涨红跌绿**：中国配色习惯，`text-up` 为红、`text-down` 为绿，定义在 `tailwind.config.js`。
4. **性能**：3D 地形 + K 线图同页时用 IntersectionObserver 懒挂载，避免首屏两个大 Canvas 同时初始化。

---

## 👥 贡献者

- 付维成 · 张泽锋 · 吴云龙 · 张智煌

> 本项目为大数据认知实训课程作业，仅供学习交流，不构成任何投资建议。
