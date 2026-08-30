/**
 * SearchWatchlist —— 02 / WATCHLIST
 *
 * 6 个设计升级（用户："全做"）：
 *   A. Split-screen 编辑布局：左 1/3 标题 + 最近搜索 + ⌘K 提示；右 2/3 自选行 + sparkline
 *   B. CommandPalette ⌘K 全局搜索（接入已写好的 atom）
 *   C. 行 accordion 展开：grid-template-rows 0fr→1fr，单一打开，含 60d K 线 + AI 标签 + 报告首句
 *   D. 空态推荐：随机 4 只 HS300 + hover "+" 按钮
 *   E. ScrollBeam 分隔（已写好 atom）
 *   F. 添加仪式感：+ 按钮 scale 弹跳 + accent 1px 横扫线
 *
 * 数据：
 *   - 自选默认 5 只（茅台 / 五粮液 / 平安银行 / 招商银行 / 比亚迪），localStorage 持久化 alphapulse:watchlist
 *   - movers API 拿 spark；展开后懒加载 stock daily 60d + predict + report
 *
 * 风格：Bloomberg 单色派（warm white ▲ / 暗灰 ▼），accent 仅作视觉缝线。
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  fetchStockDaily,
  fetchStockInfo,
  fetchStockList,
  fetchStockPredict,
  fetchStockReport,
} from "@/api/client";
import type {
  DailyBar,
  StockSearchItem,
} from "@/types/api";
import CinemaHeading from "./_atoms/CinemaHeading";
import CommandPalette from "./_atoms/CommandPalette";
import ScrollBeam from "./_atoms/ScrollBeam";
import Sparkline from "./_atoms/Sparkline";
import CandleChart from "./_atoms/CandleChart";

// ─── 默认自选（用户初次进入时的引子）─────────────────────────
const DEFAULTS: StockSearchItem[] = [
  { code: "600519", name: "贵州茅台", exchange: "SH" },
  { code: "000858", name: "五粮液", exchange: "SZ" },
  { code: "000001", name: "平安银行", exchange: "SZ" },
  { code: "600036", name: "招商银行", exchange: "SH" },
  { code: "002594", name: "比亚迪", exchange: "SZ" },
];

const STORAGE_KEY = "alphapulse:watchlist";

// ─── 工具：读写 localStorage 自选 ─────────────────────────────
function loadWatchlist(): StockSearchItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch {
    /* ignore */
  }
  return DEFAULTS;
}

function saveWatchlist(list: StockSearchItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

// ─── 行数据合并 ─────────────────────────────────────────────
interface RowData {
  code: string;
  name: string;
  exchange: string;
  close: number | null;
  pct_chg: number | null;
  spark: number[];
  amount: number | null;
}

// 单只股票的实时数据（info + 20d daily 拼 spark）
interface QuoteSnapshot {
  close: number | null;
  pct_chg: number | null;
  amount: number | null;
  spark: number[];
}

async function fetchQuote(code: string): Promise<QuoteSnapshot> {
  // info 和 daily 独立 fetch，info 404 不影响 daily
  const [info, daily] = await Promise.allSettled([
    fetchStockInfo(code).catch(() => null),
    fetchStockDaily(code, 30).catch(() => null),
  ]);
  const latest =
    info.status === "fulfilled" && info.value
      ? info.value.data?.latest
      : null;
  const bars =
    daily.status === "fulfilled" && daily.value ? daily.value.data || [] : [];

  // 后端 daily 已 reverse 为时间正序（最老 → 最新）
  // 从末尾向前找第一个 close 非空的 bar 作为 fallback
  let fallback: (typeof bars)[number] | null = null;
  for (let i = bars.length - 1; i >= 0; i--) {
    const b = bars[i];
    if (b && b.close != null && Number.isFinite(b.close)) {
      fallback = b;
      break;
    }
  }
  // spark 过滤掉 null/NaN
  const spark = bars
    .map((b) => b.close)
    .filter((v): v is number => v != null && Number.isFinite(v));

  return {
    close: latest?.close ?? fallback?.close ?? null,
    pct_chg: latest?.pct_chg ?? fallback?.pct_chg ?? null,
    amount: latest?.amount ?? fallback?.amount ?? null,
    spark,
  };
}

// 强制 normalize exchange 字段为 "SH" / "SZ"
function normalizeExchange(raw: string, code: string): string {
  const s = (raw || "").toUpperCase();
  if (s === "SH" || s === "SZ" || s === "BJ") return s;
  // 中文兜底
  if (raw?.includes("上海")) return "SH";
  if (raw?.includes("深圳")) return "SZ";
  if (raw?.includes("北京")) return "BJ";
  // 从 code 前缀推
  if (code.startsWith("6") || code.startsWith("9")) return "SH";
  if (code.startsWith("0") || code.startsWith("3")) return "SZ";
  if (code.startsWith("8") || code.startsWith("4")) return "BJ";
  return s || "—";
}

export default function SearchWatchlist() {
  const [watchlist, setWatchlist] = useState<StockSearchItem[]>(() =>
    loadWatchlist(),
  );
  const [quotes, setQuotes] = useState<Map<string, QuoteSnapshot>>(new Map());
  const [loading, setLoading] = useState(true);
  const [expandedCode, setExpandedCode] = useState<Set<string>>(new Set());
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [addingCode, setAddingCode] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<StockSearchItem[]>(
    [],
  );

  // ── 持久化 watchlist ──────────────────────────────────────
  useEffect(() => {
    saveWatchlist(watchlist);
  }, [watchlist]);

  // ── 拉每只 watchlist 的实时行情 + 20d spark ────────────────
  useEffect(() => {
    if (watchlist.length === 0) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      const results = await Promise.all(
        watchlist.map(async (w) => [w.code, await fetchQuote(w.code)] as const),
      );
      if (cancelled) return;
      setQuotes((prev) => {
        const next = new Map(prev);
        for (const [code, q] of results) next.set(code, q);
        return next;
      });
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [watchlist]);

  // ── 空态推荐：随机 4 只 HS300 ───────────────────────────────
  useEffect(() => {
    if (watchlist.length > 0) return;
    let cancelled = false;
    async function go() {
      try {
        // 随机分页让结果有变化
        const page = Math.floor(Math.random() * 6) + 1;
        const res = await fetchStockList(page, 50);
        if (cancelled) return;
        const pool = res.data || [];
        // 洗牌取 4
        const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 4);
        setRecommendations(shuffled);
      } catch {
        if (!cancelled) setRecommendations([]);
      }
    }
    go();
    return () => {
      cancelled = true;
    };
  }, [watchlist.length]);

  // ── 组装表格行（合并 watchlist × quotes）─────────────────────
  const rows: RowData[] = useMemo(() => {
    return watchlist.map((w) => {
      const q = quotes.get(w.code);
      return {
        code: w.code,
        name: w.name,
        exchange: normalizeExchange(w.exchange, w.code),
        close: q?.close ?? null,
        pct_chg: q?.pct_chg ?? null,
        spark: q?.spark ?? [],
        amount: q?.amount ?? null,
      };
    });
  }, [watchlist, quotes]);

  // ── 添加 / 移除 ──────────────────────────────────────────
  const handleAdd = useCallback((stock: StockSearchItem) => {
    setWatchlist((prev) => {
      if (prev.find((p) => p.code === stock.code)) return prev;
      return [stock, ...prev];
    });
    // 触发添加仪式动画
    setAddingCode(stock.code);
    window.setTimeout(() => setAddingCode(null), 900);
  }, []);

  const handleRemove = useCallback(
    (code: string) => {
      setWatchlist((prev) => prev.filter((p) => p.code !== code));
      if (expandedCode === code) setExpandedCode(null);
    },
    [expandedCode],
  );

  const toggleExpand = useCallback((code: string) => {
    setExpandedCode((prev) => {
      const next = new Set(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
  }, []);

  return (
    <section
      id="watchlist"
      className="relative bg-bg pt-32 pb-40"
      data-halo
    >
      {/* ── 顶部 ScrollBeam 分隔 ───────────────────────── */}
      <div className="max-w-terminal mx-auto px-8 lg:px-16">
        <ScrollBeam />
      </div>

      {/* ── Cinema 标题区 ─────────────────────────────── */}
      <div className="max-w-terminal mx-auto px-8 lg:px-16">
        <CinemaHeading
          eyebrow="自选"
          indexLabel="02"
          hint={
            <span className="font-mono text-[10px] text-ink-3">
              按{" "}
              <kbd className="border border-rule px-1.5 py-0.5 text-ink">
                ⌘K
              </kbd>{" "}
              搜索
            </span>
          }
          inline
          lines={[
            { text: "精选自选，" },
            { text: "日日在列，", italic: true, tone: "ink-mute" },
            { text: "静候时机。", tone: "accent" },
          ]}
          paragraph={null}
        />
      </div>

      {/* ── 主体 Split-Screen ──────────────────────────── */}
      <div className="max-w-terminal mx-auto mt-20 px-8 lg:px-16">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          {/* 左 1/3 —— 命令面板入口 + 速记 */}
          <aside className="lg:col-span-3">
            <LeftRail
              count={watchlist.length}
              onOpenPalette={() => setPaletteOpen(true)}
            />
          </aside>

          {/* 右 2/3 —— 自选行 */}
          <main className="lg:col-span-9">
            {watchlist.length === 0 ? (
              <EmptyState
                recommendations={recommendations}
                onAdd={handleAdd}
              />
            ) : (
              <div className="border-t border-rule">
                {rows.map((row, i) => (
                  <HolderRow
                    key={row.code}
                    row={row}
                    rank={i + 1}
                    loading={loading}
                    expanded={expandedCode.has(row.code)}
                    isAdding={addingCode === row.code}
                    onToggle={() => toggleExpand(row.code)}
                    onRemove={() => handleRemove(row.code)}
                  />
                ))}
                {/* 表尾 + 按钮 */}
                <div className="flex items-center justify-between border-t border-rule px-2 py-5">
                  <span className="eyebrow text-ink-3">
                    共 {rows.length} 支 · 点击展开 · × 移除
                  </span>
                  <button
                    type="button"
                    onClick={() => setPaletteOpen(true)}
                    className="group inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-ink-2 transition-colors hover:text-accent"
                  >
                    <span className="inline-block h-px w-6 bg-ink-3 transition-all group-hover:w-10 group-hover:bg-accent" />
                    添加
                    <span className="text-base leading-none">+</span>
                  </button>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* ── CommandPalette 全局搜索 ────────────────────── */}
      <CommandPalette
        holdings={watchlist}
        onPick={handleAdd}
        externalOpen={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
    </section>
  );
}

// ════════════════════════════════════════════════════════════
// LeftRail —— 左侧编辑栏
// ════════════════════════════════════════════════════════════
function LeftRail({
  count,
  onOpenPalette,
}: {
  count: number;
  onOpenPalette: () => void;
}) {
  return (
    <div className="sticky top-32 space-y-10">
      {/* 大数字 —— 编辑感 */}
      <div>
        <span className="eyebrow text-ink-3">当前自选</span>
        <div className="mt-2 flex items-baseline gap-3">
          <span className="kpi-num-accent text-7xl">{count}</span>
          <span className="font-mono text-xs uppercase tracking-widest text-ink-3">
            支
          </span>
        </div>
      </div>

      {/* ⌘K 提示卡 —— 唯一的卡，作为入口 */}
      <button
        type="button"
        onClick={onOpenPalette}
        className="group block w-full border border-rule p-5 text-left transition-colors hover:border-accent/40 hover:bg-bg-2"
      >
        <div className="flex items-center justify-between">
          <span className="eyebrow text-ink-2 group-hover:text-accent">
            ⌘ 命令面板
          </span>
          <span className="font-mono text-[10px] text-ink-3">⌘K</span>
        </div>
        <p className="mt-4 font-display text-xl leading-snug text-ink">
          搜索任意 HS300 股票
        </p>
        <p className="mt-2 font-serif text-sm italic text-ink-3">
          支持代码、名称与拼音搜索
        </p>
        <div className="mt-5 inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-ink-3 group-hover:text-accent">
          <span className="inline-block h-px w-6 bg-ink-3 group-hover:bg-accent" />
          点击打开
        </div>
      </button>

      {/* 引语 —— 编辑感小段 */}
      <blockquote className="border-l border-accent/50 pl-5 font-serif text-sm italic leading-relaxed text-ink-2">
        "多元化是对无知的对冲。
        <br />
        <span className="not-italic text-ink-3">— 沃伦·巴菲特</span>
      </blockquote>

      {/* 行说明 */}
      <div className="space-y-3 font-mono text-[10px] uppercase tracking-widest text-ink-3">
        <Legend symbol="▲" tone="ink" label="上涨 · 收盘 ↑" />
        <Legend symbol="▼" tone="ink-mute" label="下跌 · 收盘 ↓" />
        <Legend symbol="—" tone="ink-mute" label="持平 · 无变动" />
        <Legend symbol="·" tone="accent" label="20 日趋势线" />
      </div>
    </div>
  );
}

function Legend({
  symbol,
  tone,
  label,
}: {
  symbol: string;
  tone: "ink" | "ink-mute" | "accent";
  label: string;
}) {
  const cls =
    tone === "ink"
      ? "text-ink"
      : tone === "accent"
        ? "text-accent"
        : "text-ink-2";
  return (
    <div className="flex items-center gap-3">
      <span className={`${cls} font-mono w-3 text-center`}>{symbol}</span>
      <span>{label}</span>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// HolderRow —— 单行（hover + 行展开）
// ════════════════════════════════════════════════════════════
function HolderRow({
  row,
  rank,
  loading,
  expanded,
  isAdding,
  onToggle,
  onRemove,
}: {
  row: RowData;
  rank: number;
  loading: boolean;
  expanded: boolean;
  isAdding: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const direction =
    row.pct_chg === null
      ? "flat"
      : row.pct_chg > 0
        ? "up"
        : row.pct_chg < 0
          ? "down"
          : "flat";
  const symbol = direction === "up" ? "▲" : direction === "down" ? "▼" : "—";
  const pctColor =
    direction === "up"
      ? "text-up"
      : direction === "down"
        ? "text-down"
        : "text-ink-2";

  return (
    <div className="relative border-b border-rule">
      {/* 添加仪式：accent 一笔横扫从左到右 */}
      {isAdding && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px overflow-hidden"
        >
          <span
            className="absolute left-0 top-0 h-px w-full bg-accent"
            style={{
              animation: "rowSweep 0.9s cubic-bezier(0.16,1,0.3,1) both",
            }}
          />
        </span>
      )}

      {/* 主行 —— grid 12 列 */}
      <button
        type="button"
        onClick={onToggle}
        className="group relative grid w-full grid-cols-12 items-center gap-4 px-2 py-5 text-left transition-all hover:pl-5"
      >
        {/* 左侧 accent 1px 入场线（hover 出现） */}
        <span
          aria-hidden
          className={`pointer-events-none absolute left-0 top-1/2 h-8 w-px origin-top -translate-y-1/2 bg-accent transition-transform duration-300 ${
            expanded
              ? "scale-y-100"
              : "scale-y-0 group-hover:scale-y-100"
          }`}
        />

        {/* 1. rank */}
        <span className="col-span-1 font-mono text-xs text-ink-3 tabular-nums">
          {String(rank).padStart(2, "0")}
        </span>

        {/* 2. 名称 + 代码 */}
        <span className="col-span-4 flex flex-col">
          <span className="font-display text-lg leading-tight text-ink">
            {row.name}
          </span>
          <span className="mt-1 font-mono text-[10px] uppercase tracking-wider text-ink-3">
            {row.code} · {row.exchange}
          </span>
        </span>

        {/* 3. 收盘价 */}
        <span className="col-span-2 text-right font-mono text-sm text-ink tabular-nums">
          {row.close !== null
            ? `¥${row.close.toFixed(2)}`
            : loading
              ? <span className="text-ink-3">…</span>
              : <span className="text-ink-3">—</span>}
        </span>

        {/* 4. Δ% */}
        <span
          className={`col-span-2 text-right font-mono text-sm tabular-nums ${pctColor}`}
        >
          {row.pct_chg !== null ? (
            <>
              {symbol}{" "}
              {row.pct_chg >= 0 ? "+" : ""}
              {row.pct_chg.toFixed(2)}%
            </>
          ) : (
            <span className="text-ink-3">—</span>
          )}
        </span>

        {/* 5. Sparkline */}
        <span className="col-span-2 flex justify-end">
          <Sparkline
            values={row.spark}
            width={96}
            height={26}
            trend={direction as "up" | "down" | "flat"}
            stroke={
              direction === "up"
                ? "var(--up)"
                : direction === "down"
                  ? "var(--down)"
                  : "var(--flat)"
            }
          />
        </span>

        {/* 6. 展开/移除 控制柄 */}
        <span className="col-span-1 flex items-center justify-end gap-2">
          <span
            aria-hidden
            className={`inline-block font-mono text-xs text-ink-3 transition-transform duration-300 ${
              expanded ? "rotate-90 text-accent" : "group-hover:text-ink"
            }`}
          >
            ›
          </span>
        </span>
      </button>

      {/* Accordion 展开 —— grid-rows 0fr→1fr 平滑 */}
      <div
        className="grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{
          gridTemplateRows: expanded ? "1fr" : "0fr",
        }}
      >
        <div className="min-h-0 overflow-hidden">
          {expanded && (
            <ExpandedDetail
              code={row.code}
              name={row.name}
              onRemove={onRemove}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// ExpandedDetail —— 展开内容（懒拉 60d daily + predict + report）
// ════════════════════════════════════════════════════════════
function ExpandedDetail({
  code,
  name,
  onRemove,
}: {
  code: string;
  name: string;
  onRemove: () => void;
}) {
  const [daily, setDaily] = useState<DailyBar[] | null>(null);
  const [pred, setPred] = useState<{
    label: number;
    conf: number;
    date: string;
  } | null>(null);
  const [reportLine, setReportLine] = useState<string | null>(null);
  const [reportDate, setReportDate] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setErr(null);
    setDaily(null);
    setPred(null);
    setReportLine(null);

    (async () => {
      try {
        const [d, p, r] = await Promise.allSettled([
          fetchStockDaily(code, 60),
          fetchStockPredict(code),
          fetchStockReport(code),
        ]);
        if (cancelled) return;
        if (d.status === "fulfilled" && d.value.data) setDaily(d.value.data);
        if (p.status === "fulfilled" && p.value.data) {
          setPred({
            label: p.value.data.pred_label,
            conf: p.value.data.confidence,
            date: p.value.data.pred_date,
          });
        }
        if (r.status === "fulfilled" && r.value.data) {
          const raw = r.value.data.report_content || "";
          // 1. 剥 markdown fence (```markdown ... ```)
          // 2. 剥 # / ## 标题前缀
          // 3. 剥 markdown 加粗 / 斜体 / 链接残留
          // 4. 按句号 / 换行 切，取第一段有内容的句子
          const cleaned = raw
            .replace(/```[\s\S]*?\n/g, "") // 开围栏 ```xxx\n
            .replace(/```/g, "") // 收围栏
            .replace(/^#+\s*/gm, "") // 标题井号
            .replace(/\*\*(.+?)\*\*/g, "$1") // **加粗**
            .replace(/\*(.+?)\*/g, "$1") // *斜体*
            .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // [link](url)
            .replace(/>\s*/g, ""); // 引用前缀

          const firstLine = cleaned
            .split(/[\n。]/)
            .map((s) => s.trim())
            .filter((s) => s.length >= 8)[0]; // 长度 ≥8 跳过太短的"摘要："之类
          if (firstLine) setReportLine(firstLine.slice(0, 180));
          setReportDate(r.value.data.report_date || null);
        }
      } catch (e) {
        if (!cancelled) setErr((e as Error).message || "fetch error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code]);

  // 后端 daily 已 ORDER BY trade_date DESC 后 reverse 成正序（最老 → 最新）
  // 此处不能再 reverse，否则 sparkline 左侧变最新、右侧变最老。
  const closes = daily ? daily.map((b) => b.close) : [];
  const dates = daily ? daily.map((b) => b.trade_date) : [];
  const validDaily = daily
    ? daily.filter(
        (b) =>
          Number.isFinite(b.open) &&
          Number.isFinite(b.high) &&
          Number.isFinite(b.low) &&
          Number.isFinite(b.close),
      )
    : [];

  const predLabel = labelOf(pred?.label);
  const predTone =
    pred?.label === 2 || pred?.label === 1
      ? "text-up"
      : pred?.label === 0 || pred?.label === -1
        ? "text-down"
        : "text-ink-2";
  const confValue = pred?.conf;
  const confDisplay =
    confValue != null && Number.isFinite(confValue)
      ? `${(confValue * 100).toFixed(1)}%`
      : "—";
  const confWidth =
    confValue != null && Number.isFinite(confValue)
      ? `${Math.max(0, Math.min(100, confValue * 100))}%`
      : "0%";

  return (
    <div className="grid grid-cols-1 gap-10 border-t border-rule px-2 pb-10 pt-8 lg:grid-cols-12 lg:gap-12">
      {/* 左：60d K线 */}
      <div className="lg:col-span-7">
        <div className="flex items-baseline justify-between">
          <span className="eyebrow text-ink-2">近 60 日 K 线</span>
          <span className="font-mono text-[10px] text-ink-3">
            {dates.length ? `${dates[0]} → ${dates[dates.length - 1]}` : "—"}
          </span>
        </div>
        <div className="mt-3 border border-rule p-4">
          {validDaily.length >= 2 ? (
            <CandleChart bars={validDaily} height={220} />
          ) : (
            <div className="flex h-[220px] items-center justify-center font-mono text-xs text-ink-3">
              {err ? "— 数据暂不可用 —" : "行情载入中…"}
            </div>
          )}
        </div>
      </div>

      {/* 右：AI 预测 + 报告首句 + 操作 */}
      <div className="lg:col-span-5 flex flex-col gap-6">
        {/* 预测 */}
        <div>
          <div className="flex items-baseline justify-between">
            <span className="eyebrow text-ink-2">模型判读</span>
            {pred && (
              <span className="font-mono text-[10px] uppercase tracking-widest text-ink-3">
                目标日 · {pred.date}
              </span>
            )}
          </div>
          <div className="mt-3 flex items-baseline gap-3">
            <span className={`font-display text-3xl ${predTone}`}>
              {predLabel}
            </span>
            <span className="font-mono text-xs text-ink-3 tabular-nums">
              {confDisplay}
            </span>
          </div>
          {/* 置信度 bar */}
          <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-rule">
            <div
              className="h-full rounded-full bg-accent transition-all duration-700"
              style={{
                width: confWidth,
              }}
            />
          </div>
        </div>

        {/* DeepSeek 报告首句 */}
        <div>
          <div className="flex items-baseline justify-between">
            <span className="eyebrow text-ink-2">AI 研报</span>
            {reportDate && (
              <span className="font-mono text-[10px] text-ink-3">
                {reportDate}
              </span>
            )}
          </div>
          <p className="mt-3 font-serif text-sm leading-relaxed text-ink">
            {reportLine ? (
              <>
                <span className="text-accent">"</span>
                {reportLine}
                <span className="text-accent">"</span>
              </>
            ) : (
              <span className="italic text-ink-3">
                {err ? "该股尚未纳入 DeepSeek 覆盖范围" : "研报生成中…"}
              </span>
            )}
          </p>
        </div>

        {/* 行动条 */}
        <div className="mt-auto flex items-center gap-5 pt-2">
          <a
            href="#detail"
            onClick={() => {
              try {
                const raw = localStorage.getItem("alphapulse:watchlist");
                const list = raw ? JSON.parse(raw) : [];
                const filtered = Array.isArray(list)
                  ? list.filter((x: { code?: string }) => x?.code !== code)
                  : [];
                const next = [
                  { code, name },
                  ...filtered,
                ].slice(0, 12);
                localStorage.setItem("alphapulse:watchlist", JSON.stringify(next));
                window.dispatchEvent(
                  new StorageEvent("storage", {
                    key: "alphapulse:watchlist",
                    newValue: JSON.stringify(next),
                  }),
                );
              } catch (e) {
                console.error("Failed to update watchlist in localStorage", e);
              }
            }}
            className="group inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-ink transition-colors hover:text-accent"
          >
            <span className="inline-block h-px w-6 bg-ink-3 transition-all group-hover:w-10 group-hover:bg-accent" />
            打开详情
            <span className="text-base leading-none">→</span>
          </a>
          <button
            type="button"
            onClick={onRemove}
            className="font-mono text-xs uppercase tracking-widest text-ink-3 transition-colors hover:text-down"
            aria-label={"remove " + name}
          >
            × 移除
          </button>
        </div>
      </div>
    </div>
  );
}

function labelOf(l: number | undefined) {
  if (l === 2 || l === 1) return "看涨";
  if (l === 0 || l === -1) return "看跌";
  if (l === 1) return "震荡";
  return "—";
}

// ════════════════════════════════════════════════════════════
// EmptyState —— 自选空时的推荐
// ════════════════════════════════════════════════════════════
function EmptyState({
  recommendations,
  onAdd,
}: {
  recommendations: StockSearchItem[];
  onAdd: (s: StockSearchItem) => void;
}) {
  return (
    <div className="border-t border-rule pt-12">
      <div className="max-w-prose">
        <p className="font-display text-4xl leading-tight text-ink">
          自选还{" "}
          <span className="italic text-ink-3">空着。</span>
        </p>
        <p className="mt-4 font-serif text-base leading-relaxed text-ink-2">
          挑几支真正想跟的票 —— 精选，胜过广撒网。
          下面是从沪深 300 中随机取的四支，供你起步参考。
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-px bg-rule sm:grid-cols-2">
        {recommendations.length === 0
          ? Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="bg-bg p-6 font-mono text-xs text-ink-3"
              >
                同步中…
              </div>
            ))
          : recommendations.map((s) => (
              <RecommendationCell key={s.code} stock={s} onAdd={onAdd} />
            ))}
      </div>
    </div>
  );
}

function RecommendationCell({
  stock,
  onAdd,
}: {
  stock: StockSearchItem;
  onAdd: (s: StockSearchItem) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onAdd(stock)}
      className="group relative flex items-center justify-between bg-bg p-6 text-left transition-colors hover:bg-bg-2"
    >
      <span>
        <span className="block font-display text-xl text-ink">
          {stock.name}
        </span>
        <span className="mt-1 block font-mono text-[10px] uppercase tracking-widest text-ink-3">
          {stock.code} · {stock.exchange}
        </span>
      </span>
      <span
        className="font-mono text-base text-ink-3 transition-all group-hover:scale-110 group-hover:text-accent"
        style={{ transformOrigin: "center" }}
      >
        + 添加
      </span>
      {/* hover 出现 accent 底线 */}
      <span
        aria-hidden
        className="absolute bottom-0 left-0 h-px w-0 bg-accent transition-all duration-500 group-hover:w-full"
      />
    </button>
  );
}

// ════════════════════════════════════════════════════════════
// 全局动画注入（row sweep）
// ════════════════════════════════════════════════════════════
declare global {
  interface Window {
    __watchlistKfInjected?: boolean;
  }
}

if (typeof document !== "undefined" && !window.__watchlistKfInjected) {
  const style = document.createElement("style");
  style.setAttribute("data-watchlist-kf", "");
  style.innerHTML = `
@keyframes rowSweep {
  0%   { transform: translateX(-100%); opacity: 0; }
  20%  { opacity: 1; }
  100% { transform: translateX(0%); opacity: 0; }
}
`;
  document.head.appendChild(style);
  window.__watchlistKfInjected = true;
}
