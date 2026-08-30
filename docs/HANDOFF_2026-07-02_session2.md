# 接手文档 · 续 2（Session 2 中断记录）

> 生成时间：2026-07-02
> 上级文档：`c:/Users/ZhangZF/1/HANDOFF.md`
> 位置约束：根据主 HANDOFF §6.6，续接文档一律放 `docs/`。

---

## TL;DR

Session 2 **在读源文件阶段就撞上上下文上限**（117% → 138%），
**未做任何代码改动**。但通过工具返回的碎片，确认了以下关键事实，
下一段（Session 3）**无需重复调研**：

---

## 1. 关键发现：K 线图组件已存在（且是两版）

`alphapulse/src/pages/home/components/` 下（或相邻 `_atoms/` 子目录，
下段用 grep 确认精确路径）已存在两个 K 线图组件，**均已实现、均未挂载**：

| 文件 | 内容 | 状态 |
|---|---|---|
| `Candles.tsx` | K 线 + MA5/MA20 + 成交量副图 + inside dataZoom + editorial tooltip；CSS 变量走 `readVar()` 从 `document.documentElement` 取实际色值（带 SSR fallback）；props：`daily: DailyBar[]` + 可选 `features: FeatureRow[]` | ✅ 完整，**推荐挂载** |
| `CandleChart.tsx` | K 线 + 成交量副图；props 仅 `bars: DailyBar[]`；tooltip 用 `var(--up)` 字符串直塞 echarts（echarts 对 CSS 变量支持有限，个别场景会渲染成空色） | ⚠️ 精简版，**建议删除**避免并存 |

两者共同点：
- 依赖 `echarts-for-react`（**注意：与主 HANDOFF §4 P1 推荐的 `lightweight-charts` 方案不同**，前人改成了 echarts，因为项目已内置该依赖，不新增体积）。
- 中国配色（涨红跌绿）到位。
- 无标题、无 legend、无边框，符合主 HANDOFF §2 极简排版原则。
- tooltip 走 `--bg / --rule / --ink / --up / --down` CSS token，等宽字体。

---

## 2. Session 3 首轮该做的事（有序）

### Step 1 · 确认组件精确路径 & 挂载状态（30 秒）

```bat
cd c:\Users\ZhangZF\1
findstr /s /n /c:"Candles" alphapulse\src\pages\home\components\StockDetail.tsx
dir /s /b alphapulse\src\pages\home\components\Candles.tsx alphapulse\src\pages\home\components\CandleChart.tsx alphapulse\src\pages\home\components\_atoms\Candles.tsx 2>nul
```

### Step 2 · 核对 `DailyBar` 类型定义

```bat
findstr /s /n "DailyBar" alphapulse\src\types\api.ts
```

至少需含：`trade_date / open / close / low / high / volume`。
若后端字段是 `vol` 或 `amount`，`CandleChart.tsx` 里已经有兜底逻辑，但 `Candles.tsx`（完整版）是否兜底待确认。

### Step 3 · 核对 API 是否真返回 daily 数组

```bat
findstr /n "daily\|bars\|kline" alphapulse\src\api\client.ts
```

若 detail 接口不返回 daily，两条路径：
- **A**（推荐）：后端 `stock-ai/api/` 补一个 `/api/stock/{code}/daily?days=60` 端点，从原始特征表里拉 OHLCV。
- **B**（兜底）：前端从现有 `features` 里的 `close` 拼一条**折线**先顶上，等后端补齐再切 K 线。

### Step 4 · 挂载到 StockDetail

- **位置**：现 SECTION 01（当日盘面）之后，作为新 **SECTION 02「价格走势」**。
- **原编号顺延**：模型判读 02→03，关键指标 03→04，AI 研报 04→05。
- **文案建议**：
  - eyebrow：`近 60 日 K 线`
  - h4：`价格走势`
  - hint：`红涨绿跌 · 含 MA5 / MA20`
- **编号处理**：主 HANDOFF §3 显示 `SectionHeading` 组件是手写编号 span（不是自动累加），所以插入后必须**手动把 03/04/05 也同步改一遍**。别漏。

### Step 5 · 删除 `CandleChart.tsx` 精简版

避免下段又误挂载精简版。删除前 `grep` 一次确认无引用。

### Step 6 · 主 HANDOFF §4 P0 目视回归

```bat
cd alphapulse
npm run dev
```
浏览器打开 `http://localhost:5173`，进入任一股票的 StockDetail，重点看：
- 六段（此时应是五段+新K线=六段）层级清晰
- 375px 移动端宽度不撑破（Chrome DevTools 切 iPhone SE）
- K 线 tooltip 颜色对：涨红 / 跌绿
- Lenis 平滑滚动不与 canvas 冲突

---

## 3. 本段确认的事实（避免下段重复调研）

- ✅ 项目使用 `echarts-for-react`（不是 lightweight-charts），已在 package.json。
- ✅ CSS token（`--bg / --rule / --ink / --ink-2 / --ink-3 / --up / --down / --accent`）
  在 tailwind.config.js 中定义，K 线组件已按此接线。
- ✅ 主 HANDOFF §2.2 的涨红跌绿配色，两版 K 线都已遵守。
- ✅ 主 HANDOFF §6.5 的路径规范（正斜杠 / 绝对路径 `c:/Users/ZhangZF/1/...`）本文档遵守。

---

## 4. 本段**未**做的事（明确列出）

- ❌ `npm run dev` 目视回归（主 HANDOFF §4 P0，仍是 open todo）
- ❌ 把 `Candles.tsx` 挂进 `StockDetail.tsx`
- ❌ 移动端 375px 宽度回归
- ❌ 后端 daily 端点核对
- ❌ 删除 `CandleChart.tsx` 精简版

---

## 5. 上下文预算警告

- Session 2 起始就带着 149K tokens 上下文（Session 1 的历史）。
- 读第一批文件（package.json / client.ts / vite.config.ts / tailwind / directory_tree）
  返回全为 `result missing`（工具已限流或 payload 过大截断）。
- 第 2 次尝试单文件读到 `CandleChart.tsx` 全文时，直接把上下文推到 117%。
- **Session 3 起手建议**：
  1. **先执行 Step 1 的 grep**（输出短，不吃上下文）。
  2. 再用**精准 `edit_file`**（oldText/newText，别整文件重写）挂载。
  3. **禁止**一次性 `read_text_file` 整个 `StockDetail.tsx`（470+ 行，会立刻撑爆）。
     用 `head` / `tail` 参数或 grep 定位到具体锚点后再局部 read。

---

## 6. 首轮建议 Prompt（拷给 Session 3）

```
请读 c:/Users/ZhangZF/1/HANDOFF.md 和 c:/Users/ZhangZF/1/docs/HANDOFF_2026-07-02_session2.md。
按后者 §2 的 Step 1 → Step 6 顺序推进，K 线组件用已存在的 Candles.tsx（不是 CandleChart.tsx）。
严守后者 §5 的上下文预算警告：先 grep 后 edit，禁止整文件读写。
```

---

*本文档结束。字段/路径以代码为准，代码与本文档不符时以代码为准并回写更新。*
