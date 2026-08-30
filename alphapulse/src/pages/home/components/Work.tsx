/**
 * Work (Dashboard) —— 编辑式数据排版，不是仪表盘表格
 *
 * 结构：
 *   01  顶部 eyebrow + 大字章节标题 + 一段编辑文字
 *   02  KPI 行（4 个翻牌数字，唯一允许的"机械感"区块）
 *   03  TODAY'S HEROES   —— 实际涨幅 top 5（行 + sparkline + 行间编辑短句）
 *   04  UNDER PRESSURE   —— 实际跌幅 top 5（同上）
 *   05  MODEL'S TOP PICKS —— iTransformer 高置信度看涨（带 confidence bar）
 *
 * 互动设计：
 *   - KPI 数字进入视口时 0→真实值翻牌（useCountUp）
 *   - 每行 sparkline 进入视口才描线
 *   - 行 hover：左侧 accent 1px 线滑入 + 行字微推进 2px
 *   - 区块标题大字进入视口时 fade-up
 */
import { useEffect, useState } from "react";
import {
  fetchDashboard,
  fetchMarketBreadth,
  fetchMovers,
  fetchModelTopPicks,
} from "@/api/client";
import type {
  DashboardSummary,
  MarketBreadth,
  ModelPick,
  StockMoverWithSpark,
} from "@/types/api";
import { useCountUp, useInView } from "@/lib/hooks";
import Sparkline from "./_atoms/Sparkline";
import CinemaHeading from "./_atoms/CinemaHeading";

// ─── 文案：行间编辑短句（按位置插入） ─────────────────────
const HEROES_BEATS: Record<number, string> = {};

const PRESSURE_BEATS: Record<number, string> = {};

const PICKS_BEATS: Record<number, string> = {};

// ─── helpers ────────────────────────────────────────────
function fmtPct(v: number | null | undefined, digits = 2) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return `${v >= 0 ? "+" : ""}${v.toFixed(digits)}%`;
}

function fmtPrice(v: number | null | undefined) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return v.toFixed(2);
}

function fmtAmount(v: number | null | undefined) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  const yi = v / 100000000;
  if (yi >= 1) return `${yi.toFixed(2)}亿`;
  return `${(v / 10000).toFixed(1)}万`;
}

function trend(v: number | null | undefined): "up" | "down" | "flat" {
  if (v === null || v === undefined || Number.isNaN(v)) return "flat";
  if (v > 0.01) return "up";
  if (v < -0.01) return "down";
  return "flat";
}

function trendInk(t: "up" | "down" | "flat") {
  return t === "up" ? "text-up" : t === "down" ? "text-down" : "text-flat";
}

function trendSymbol(t: "up" | "down" | "flat") {
  return t === "up" ? "▲" : t === "down" ? "▼" : "—";
}

// ─── KPI 翻牌单元 ───────────────────────────────────────
function KpiCell({
  label,
  target,
  digits = 0,
  suffix,
  symbol,
  symbolClass,
  divider,
}: {
  label: string;
  target: number | null;
  digits?: number;
  suffix?: string;
  symbol?: string;
  symbolClass?: string;
  divider?: boolean;
}) {
  const [ref, inView] = useInView<HTMLDivElement>(0.3);
  const value = useCountUp(target, 1100, digits, inView);

  return (
    <div ref={ref} className={divider ? "border-l border-rule pl-6 md:pl-10" : ""}>
      <div className="font-mono text-2xl md:text-4xl text-ink leading-none tabular-nums">
        {target === null ? "—" : value}
        {suffix && <span className="text-ink/40 ml-1">{suffix}</span>}
        {symbol && <span className={`ml-2 text-xl ${symbolClass ?? ""}`}>{symbol}</span>}
      </div>
      <div className="eyebrow mt-3">{label}</div>
    </div>
  );
}

// ─── 一行 mover ─────────────────────────────────────────
function MoverRow({
  rank,
  code,
  name,
  close,
  pctChg,
  amount,
  spark,
  beat,
}: {
  rank: number;
  code: string;
  name: string;
  close: number | null;
  pctChg: number | null;
  amount: number | null;
  spark: number[];
  beat?: string;
}) {
  const t = trend(pctChg);
  return (
    <>
      {beat && (
        <div className="my-4 flex items-center gap-4 pl-2">
          <span className="rule-accent" />
          <span className="eyebrow text-ink-3 italic">{beat}</span>
          <span className="flex-1 h-px bg-rule" />
        </div>
      )}
      <a
        href={`#detail`}
        className="group relative grid grid-cols-12 items-baseline gap-4 py-5 transition-all duration-300 hover:pl-3"
        style={{ borderBottom: "1px solid var(--rule)" }}
      >
        {/* hover 时左侧滑入的 accent 1px */}
        <span
          aria-hidden
          className="absolute left-0 top-1/2 h-8 w-px -translate-y-1/2 scale-y-0 origin-center bg-accent transition-transform duration-300 group-hover:scale-y-100"
        />

        {/* rank */}
        <span className="col-span-1 eyebrow text-ink-3 tabular-nums">
          {String(rank + 1).padStart(2, "0")}
        </span>

        {/* name + code */}
        <span className="col-span-4 flex flex-col gap-1">
          <span className="font-display text-lg text-ink group-hover:text-accent transition-colors">
            {name || "—"}
          </span>
          <span className="font-mono text-xs text-ink-3">{code}</span>
        </span>

        {/* price */}
        <span className="col-span-2 text-right font-mono text-base text-ink tabular-nums">
          ¥{fmtPrice(close)}
        </span>

        {/* pct change */}
        <span
          className={`col-span-2 text-right font-mono text-base tabular-nums ${trendInk(t)}`}
        >
          {trendSymbol(t)} {fmtPct(pctChg)}
        </span>

        {/* sparkline */}
        <span className="col-span-2 flex justify-end text-ink-2 group-hover:text-accent transition-colors">
          <Sparkline values={spark} trend={t} />
        </span>

        {/* turnover/amount on hover hint (right edge) */}
        <span className="col-span-1 text-right eyebrow text-ink-3 hidden md:inline">
          {fmtAmount(amount)}
        </span>
      </a>
    </>
  );
}

// ─── 一行 model pick（带置信度 bar） ────────────────────
function PickRow({
  rank,
  pick,
  beat,
}: {
  rank: number;
  pick: ModelPick;
  beat?: string;
}) {
  const t = trend(pick.pct_chg);
  const confPct = Math.round((pick.confidence ?? 0) * 100);
  return (
    <>
      {beat && (
        <div className="my-4 flex items-center gap-4 pl-2">
          <span className="rule-accent" />
          <span className="eyebrow text-ink-3 italic">{beat}</span>
          <span className="flex-1 h-px bg-rule" />
        </div>
      )}
      <a
        href="#detail"
        className="group relative grid grid-cols-12 items-baseline gap-4 py-5 transition-all duration-300 hover:pl-3"
        style={{ borderBottom: "1px solid var(--rule)" }}
      >
        <span
          aria-hidden
          className="absolute left-0 top-1/2 h-8 w-px -translate-y-1/2 scale-y-0 origin-center bg-accent transition-transform duration-300 group-hover:scale-y-100"
        />

        <span className="col-span-1 eyebrow text-ink-3 tabular-nums">
          {String(rank + 1).padStart(2, "0")}
        </span>

        <span className="col-span-3 flex flex-col gap-1">
          <span className="font-display text-lg text-ink group-hover:text-accent transition-colors">
            {pick.name || "—"}
          </span>
          <span className="font-mono text-xs text-ink-3">{pick.code}</span>
        </span>

        {/* confidence bar 占 4 列 —— accent 进度条 */}
        <span className="col-span-3 flex items-center gap-3">
          <span className="relative h-1 flex-1 bg-rule overflow-hidden">
            <span
              className="absolute inset-y-0 left-0 bg-accent transition-all duration-700 group-hover:bg-ink"
              style={{ width: `${confPct}%` }}
            />
          </span>
          <span className="font-mono text-xs text-accent tabular-nums w-10 text-right">
            {confPct}%
          </span>
        </span>

        <span className="col-span-1 text-right font-mono text-sm text-ink tabular-nums">
          ¥{fmtPrice(pick.close)}
        </span>

        <span className={`col-span-2 text-right font-mono text-sm tabular-nums ${trendInk(t)}`}>
          {trendSymbol(t)} {fmtPct(pick.pct_chg)}
        </span>

        <span className="col-span-2 flex justify-end text-ink-2 group-hover:text-accent transition-colors">
          <Sparkline values={pick.spark} trend={t} />
        </span>
      </a>
    </>
  );
}

// ─── 区块标题（带 accent rule） ─────────────────────────
function SectionHeader({
  index,
  eyebrow,
  title,
  hint,
}: {
  index: string;
  eyebrow: string;
  title: string;
  hint?: string;
}) {
  const [ref, inView] = useInView<HTMLDivElement>(0.2);
  return (
    <div
      ref={ref}
      className="mb-10 flex items-end justify-between gap-6"
      style={{
        opacity: inView ? 1 : 0,
        transform: inView ? "translateY(0)" : "translateY(16px)",
        transition: "opacity 0.7s ease, transform 0.7s cubic-bezier(0.16,1,0.3,1)",
      }}
    >
      <div className="flex items-baseline gap-6">
        <span className="font-mono text-xs text-accent tabular-nums">{index}</span>
        <div>
          <div className="eyebrow mb-2 flex items-center gap-2">
            <span className="rule-accent" />
            {eyebrow}
          </div>
          <h3 className="font-display text-4xl md:text-5xl text-ink tracking-[-0.025em] leading-[0.95]">
            {title}
          </h3>
        </div>
      </div>
      {hint && (
        <span className="eyebrow text-ink-3 hidden md:inline italic">{hint}</span>
      )}
    </div>
  );
}

// ─── 主组件 ─────────────────────────────────────────────
export default function Work() {
  const [dash, setDash] = useState<DashboardSummary | null>(null);
  const [breadth, setBreadth] = useState<MarketBreadth | null>(null);
  const [gainers, setGainers] = useState<StockMoverWithSpark[]>([]);
  const [losers, setLosers] = useState<StockMoverWithSpark[]>([]);
  const [picks, setPicks] = useState<ModelPick[]>([]);
  const [tradeDate, setTradeDate] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const [d, b, m, p] = await Promise.all([
          fetchDashboard(),
          fetchMarketBreadth(),
          fetchMovers(10, 20),
          fetchModelTopPicks("up", 10, 20),
        ]);
        if (cancelled) return;
        setDash(d.data);
        setBreadth(b.data);
        if (m.data) {
          setGainers(m.data.gainers || []);
          setLosers(m.data.losers || []);
          setTradeDate(m.data.trade_date);
        }
        if (p.data) setPicks(p.data.picks || []);
      } catch (e) {
        console.warn("Dashboard data load failed:", e);
        if (!cancelled) setError(String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [retryKey]);

  const advance = breadth?.up_count ?? dash?.up_count ?? null;
  const decline = breadth?.down_count ?? dash?.down_count ?? null;
  const avgPct = breadth?.avg_pct_chg ?? null;
  const turnover = breadth?.total_amount_yi ?? null;

  return (
    <section
      id="dashboard"
      className="relative bg-bg"
    >
      <div className="mx-auto max-w-terminal px-6 py-24 md:px-10 md:py-32">
        <CinemaHeading
          indexLabel="01"
          eyebrow="看盘"
          hint={tradeDate || dash?.latest_pred_date || "—"}
          revealStrength={0.7}
          inline
          lines={[
            { text: "三百支，" },
            { text: "一眼", italic: true },
            { text: "知涨跌。", tone: "accent" },
          ]}
          paragraph={null}
        />

        {/* ── 02 KPI 行 ──────────────────────────────────── */}
        <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-y-8 border-t border-rule pt-8">
          <KpiCell label="上涨家数" target={advance} digits={0} />
          <KpiCell label="下跌家数" target={decline} digits={0} divider />
          <KpiCell
            label="平均涨跌幅"
            target={avgPct}
            digits={2}
            suffix="%"
            symbol={trendSymbol(trend(avgPct))}
            symbolClass={trendInk(trend(avgPct))}
            divider
          />
          <KpiCell
            label="全市成交 · 亿"
            target={turnover}
            digits={0}
            divider
          />
        </div>
      </div>

      {/* ── 03 TODAY'S HEROES ──────────────────────────── */}
      <div className="mx-auto max-w-terminal px-6 md:px-10 py-16 border-t border-rule">
        <SectionHeader
          index="03"
          eyebrow="今日发光"
          title="涨幅前十"
          hint="一日之幸"
        />
        <div>
          {gainers.length === 0
            ? <EmptyState loading={loading} error={error} onRetry={() => setRetryKey(prev => prev + 1)} />
            : gainers.map((g, i) => (
                <MoverRow
                  key={g.code}
                  rank={i}
                  code={g.code}
                  name={g.name}
                  close={g.close}
                  pctChg={g.pct_chg}
                  amount={g.amount}
                  spark={g.spark}
                  beat={HEROES_BEATS[i]}
                />
              ))}
        </div>
      </div>

      {/* ── 04 UNDER PRESSURE ──────────────────────────── */}
      <div className="mx-auto max-w-terminal px-6 md:px-10 py-16 border-t border-rule">
        <SectionHeader
          index="04"
          eyebrow="此刻承压"
          title="跌幅前十"
          hint="同时也是低位机会"
        />
        <div>
          {losers.length === 0
            ? <EmptyState loading={loading} error={error} onRetry={() => setRetryKey(prev => prev + 1)} />
            : losers.map((g, i) => (
                <MoverRow
                  key={g.code}
                  rank={i}
                  code={g.code}
                  name={g.name}
                  close={g.close}
                  pctChg={g.pct_chg}
                  amount={g.amount}
                  spark={g.spark}
                  beat={PRESSURE_BEATS[i]}
                />
              ))}
        </div>
      </div>

      {/* ── 05 MODEL'S TOP PICKS ───────────────────────── */}
      <div className="mx-auto max-w-terminal px-6 md:px-10 py-16 border-t border-rule">
        <SectionHeader
          index="05"
          eyebrow="模型看好"
          title="iTransformer 看涨前十"
          hint="仅供参考，不构成投资建议"
        />
        <div>
          {picks.length === 0
            ? <EmptyState loading={loading} error={error} onRetry={() => setRetryKey(prev => prev + 1)} />
            : picks.map((p, i) => (
                <PickRow key={p.code} rank={i} pick={p} beat={PICKS_BEATS[i]} />
              ))}
        </div>
      </div>
    </section>
  );
}

function EmptyState({
  loading,
  error,
  onRetry,
}: {
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  return (
    <div className="py-12 text-center">
      {loading ? (
        <span className="eyebrow text-ink-3">
          — 数据同步中 · 请稍候 —
        </span>
      ) : error ? (
        <span className="eyebrow text-ink-3">
          — 数据加载失败 —{' '}
          <button
            onClick={onRetry}
            className="ml-2 px-3 py-1 rounded bg-accent text-white text-base"
          >
            重试
          </button>
        </span>
      ) : (
        <span className="eyebrow text-ink-3">
          — 暂无数据 —
        </span>
      )}
    </div>
  );
}
