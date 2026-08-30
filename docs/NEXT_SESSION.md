# 下段对话起手 prompt（本段因上下文爆窗口未推进）

## 现状

- 本段对话起手上下文已 >100%，5 次并发读全部 `result missing`。
- HANDOFF.md §4 待办**无一项推进**。
- 根因：HANDOFF.md 约 300 行 + 系统 prompt 起手线太高，一次读大文件必爆。

## 下段对话第一条消息（严格照抄，不要展开）

```
不要读 HANDOFF.md，也不要读本文件之外的任何 md。
直接按顺序做，每步做完停下等我确认：

第 1 步：read_text_file alphapulse/src/pages/home/components/StockDetail.tsx
        参数 head:60，只读前 60 行。
        报告：文件总行数（若 head 拿不到就估）、import 段有没有 lightweight-charts。

第 2 步：search_files 在 alphapulse/ 搜 "lightweight-charts"，
        确认 package.json 里没装。

第 3 步：停。等我说「继续」再动。
```

## 结构性 TODO（真正解决爆窗口）

- [ ] 把 HANDOFF.md 压到 <60 行（只留 §4 待办 + 本 prompt），细节挪到 `docs/HANDOFF_DETAIL.md`
- [ ] 拆 StockDetail.tsx：主壳 + `sections/Section0X_*.tsx` 子文件，改动只读对应 section
- [ ] 上述两步做完再谈引入 lightweight-charts K 线图

## 设计规范速查（不用再读 HANDOFF §2）

- 涨红跌绿：`text-up` 红 / `text-down` 绿（勿按美股）
- 量词：股票用「支」不用「只」
- 单位：`60 日` 中英数字间加空格
- 文案：「个股 / 盘面 / 判读 / 覆盖范围」，禁 `加载中…` `暂无`
