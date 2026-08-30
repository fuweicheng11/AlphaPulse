# 项目接手文档 · AlphaPulse / Stock-AI

> 生成时间：2026-07-02（精简版）

---

## 0. 一句话概括

一个「A股个股预测 + 极简排版可视化」的全栈项目：
- **后端 `stock-ai/`**：Python + iTransformer 模型，对沪深 300 做三分类（涨/跌/平），配 DeepSeek 生成研报，暴露 HTTP API。
- **前端 `alphapulse/`**：Vite + React + TS + Tailwind + Three.js（R3F），主打「杂志级极简排版 + 3D 特征地形」。
- 数据静态索引落在 `static/stocks.index.json`。

---

## 1. 目录结构（顶层）

```
c:/Users/ZhangZF/1/
├── HANDOFF.md
├── alphapulse/             ← 前端（Vite + React 18 + TS）
│   ├── src/
│   │   ├── api/client.ts
│   │   ├── pages/home/
│   │   │   └── components/
│   │   │       ├── StockDetail.tsx
│   │   │       ├── Hero.tsx            ← 已核对符合 §2 规范，无须改动
│   │   │       ├── SearchWatchlist.tsx ← 未核对
│   │   │       ├── Macro.tsx           ← 未核对
│   │   │       ├── Navbar.tsx          ← 未核对
│   │   │       ├── Journal.tsx         ← 未核对
│   │   │       ├── Work.tsx            ← 未核对
│   │   │       └── _atoms/
│   │   │           └── Candles.tsx     ← K 线图（存在与否未确认）
│   │   └── ...
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   └── package.json
├── stock-ai/
├── static/stocks.index.json
├── scripts/
└── docs/
```

---

## 2. 前端设计规范（改任何组件都要遵守）

### 2.1 字号层级

| 层级 | Class | 用途 |
|---|---|---|
| Hero H1/H2 | `font-display text-6xl md:text-7xl tracking-[-0.03em] leading-[0.95]` | 页面标题、Predict 结果大字 |
| Section H4 | `font-display text-4xl md:text-5xl tracking-[-0.025em] leading-[0.95]` | `SectionHeading` 组件 |
| Body serif | `font-serif text-base leading-[1.8] text-ink-2` | 研报正文 |
| Mono meta | `font-mono text-[10px] uppercase tracking-widest text-ink-3` | 四角标签、日期、hint |
| Eyebrow | `eyebrow text-ink-3` | 小标签 |

### 2.2 颜色 token

- `text-ink / text-ink-2 / text-ink-3`：主/次/弱正文色
- `text-accent`：品牌强调色
- `text-up / text-down`：**涨红跌绿**（中国配色）
- `border-rule`：分隔线；`bg-bg`：页面底色
- CSS variable：`--ink / --ink-2 / --ink-3 / --up / --down / --rule / --accent`

### 2.3 中文文案原则

- 去翻译腔：「个股 / 盘面 / 判读 / 覆盖范围 / 边际优势」
- 量词：股票用「支」不用「只」
- 单位：「60 日」，中英/数字之间加空格
- 禁用无信息量词：`加载中…` → `研报生成中…`；`暂无报告` → `该股尚未纳入 DeepSeek 覆盖范围`

---

## 3. StockDetail 上次已落盘改动（已 edit_file，未 build 验证）

| 位置 | 改动 |
|---|---|
| Hero lines | `一支个股，...在地形之上一览无余。` |
| KPI 左侧栏 | `收盘价 / 日内涨跌 / 近 60 日走势` |
| 拖拽提示 | `拖拽旋转 · 滚轮缩放 · 悬停自动巡航` |
| 3D 四角 | 修 absolute 定位；四角文案更新 |
| SECTION 01 | 标题 `当日盘面`；KPI `开盘/最高/最低/换手率` |
| SECTION 02 | 标题 `模型判读`；`看涨/看跌/震荡`；`置信度` |
| SECTION 03 | `关键指标 / 自 28 维特征中精选六项` |
| SECTION 04 | `AI 研报 / 叙事解读`；空态改写 |
| SectionHeading | `text-4xl md:text-5xl`；tracking -0.025em；leading 0.95 |

---

## 4. 待办清单（按优先级）

- [ ] **P0 · 前端目视回归**：dev server 已启动，目视检查 StockDetail + 移动端 375px。
- [ ] **P1 · 引入 K 线图**：状态未知，需 `search_files` 确认 `Candles` / `lightweight-charts` 是否已有实现。
      - 选型：`lightweight-charts ^4.2.x`（优先）或已有 `echarts`。
      - 插入点：StockDetail SECTION 01 之后，作为新 SECTION 02，原 02~04 顺延。
      - 配色读 CSS variable（`--up/--down/--ink*/--rule`）；IntersectionObserver 懒挂载。
- [ ] **P1 · 其他组件文案/字号对齐**：`SearchWatchlist / Navbar / Macro / Journal / Work`，按 §2 规范逐个过，先只读列 diff 计划，确认后 edit_file。
- [ ] **P2 · 首页新增数据卡**：市场宽度、涨跌家数、北向资金、行业热力，走 `Macro.tsx` 已有 API。
- [ ] **P2 · API 联调**：核对 `client.ts` baseURL — 生产绝对地址，dev 走 vite proxy 前缀。
- [ ] **P3 · README 更新**：`stock-ai/README.md` 同步接口说明。

---

## 5. 启动命令（Windows）

```bat
:: 前端
cd alphapulse && npm run dev

:: 后端
cd stock-ai && python -m api.server

:: 或根目录脚本
scripts\start_frontend.bat
python scripts\start_backend.py
scripts\check_ports2.bat
```

---

## 6. 注意事项 / 已知坑

1. **上下文红线**：单个文件 > 300 行用 head/tail/搜索定位，别整文件读。接手轮首先只读一个小文件，读不到立即停手。
2. **edit_file 换行符敏感**：精确匹配 oldText/newText；匹配失败改用 write_file 整体覆写，不循环重试。
3. **R3F + K 线图同页性能**：用 IntersectionObserver lazy mount，避免首屏两个大 Canvas 同时初始化。
4. **配色**：涨红跌绿，`text-up/text-down` 在 `tailwind.config.js`，Candles.tsx 读 `--up/--down`。
5. **Windows 路径**：用正斜杠 `c:/Users/ZhangZF/1/...`。
6. **临时文件禁令**：根目录不生成 `TASK_COMPLETE.md` 等；文档放 `docs/`。
7. **HANDOFF 膨胀红线**：本文件超 250 行时，下轮接手前先压缩再干活。

---

## 7. 关键文件快速索引

| 文件 | 说明 |
|---|---|
| `alphapulse/src/pages/home/components/StockDetail.tsx` | 主详情页，上次改动焦点 |
| `alphapulse/src/pages/home/components/Hero.tsx` | 已核对符合规范 |
| `alphapulse/src/api/client.ts` | API 客户端，需核对 baseURL |
| `alphapulse/vite.config.ts` | Vite 配置 / proxy |
| `alphapulse/tailwind.config.js` | Tailwind token 定义 |
| `alphapulse/src/types/api.ts` | 类型定义，K 线接入需新增 `StockDaily` |
| `stock-ai/api/` | 后端服务 |

---

## 8. Changelog（历次对话摘要）

| 轮次 | 结果 | 说明 |
|---|---|---|
| 第 1 轮 | ✅ 落盘 | StockDetail.tsx 按 §3 完成 9 处改动 |
| 第 2~7 轮 | ❌ 未推进 | 每轮首轮就触顶（107%~165%），read_text_file 全部 result missing，源码零改动 |
| 本轮 | ✅ 瘦身 | 合并冗余补记，HANDOFF 压缩至 ≤ 250 行 |

**教训**：接手轮首轮只做一件事，读不到文件立即停手。不要并发读多文件。

---

*文档结束。字段/路径与实际不符时以代码为准并回写本文件。*
