/**
 * Macro —— 04 / MACRO（editorial 双栏）
 *
 * 设计：去掉旧的 22KB 卡片网格，改成"读社论"。
 *   - 顶部 CinemaHeading（标题 + 副标 + regime headline 作 paragraph）
 *   - 主体：每个宏观指标一行 row，py-12 border-t border-rule 分隔
 *       · 左栏（col-span-5）：指标 eyebrow + 大字最新值 + 副数据（YoY / MoM / prev）
 *       · 右栏（col-span-7）：accent 单色描边的 area chart（用 Sparkline，宽度放大到 640）
 *   - 底部："Today's takeaway" 区，列 takeaways 字符串数组（用 serif 段落，不卡片）
 *
 * 没有数据时整行降级，不伪造。
 */
import { useEffect, useMemo, useState } from "react";
import {
  fetchMacroOverview,
  fetchMacroSeries,
} from "@/api/client";
import type { MacroOverview, MacroSeriesRow } from "@/types/api";
import CinemaHeading from "./_atoms/CinemaHeading";
import ScrollBeam from "./_atoms/ScrollBeam";
import Sparkline from "./_atoms/Sparkline";

type SeriesKey =
  | "shibor_on"
  | "shibor_1y"
  | "cpi_yoy"
  | "pmi"
  | "m2_growth";

interface MetricSpec {
  key: SeriesKey;
  eyebrow: string;
  title: string;
  explainer: string;
  unit: string;
  fmt: (v: number | null | undefined) => string;
  /** 取 overview.latest 里对应字段 */
  latest: (o: MacroOverview["latest"]) => number | null;
  /** 副数据：上一期或同比 */
  prev: (o: MacroOverview["latest"]) => number | null;
  prevLabel: string;
  /** 上行方向是否"好"，决定 ▲ ▼ 着色（仅用作 trend 提示） */
  upIsGood?: boolean;
}

const fmtPct = (v: number | null | undefined, d = 2) =>
  v === null || v === undefined || Number.isNaN(v)
    ? "—"
    : `${v.toFixed(d)}%`;
const fmtNum = (v: number | null | undefined, d = 2) =>
  v === null || v === undefined || Number.isNaN(v)
    ? "—"
    : v.toFixed(d);

const METRICS: MetricSpec[] = [
  {
    key: "shibor_on",
    eyebrow: "流动性 · 隔夜",
    title: "SHIBOR O/N",
    explainer: "反映银行之间隔夜借钱贵不贵，越高通常代表短期资金更紧。",
    unit: "%",
    fmt: (v) => fmtPct(v, 4),
    latest: (o) => o.shibor_on,
    prev: () => null,
    prevLabel: "银行间隔夜利率",
  },
  {
    key: "shibor_1y",
    eyebrow: "流动性 · 1年",
    title: "SHIBOR 1Y",
    explainer: "反映中长期资金成本，能帮助判断融资环境是宽松还是偏紧。",
    unit: "%",
    fmt: (v) => fmtPct(v, 4),
    latest: (o) => o.shibor_1y,
    prev: () => null,
    prevLabel: "银行间 1 年期利率",
  },
  {
    key: "cpi_yoy",
    eyebrow: "通胀",
    title: "CPI 同比",
    explainer: "衡量居民消费价格涨幅，能看出日常物价和通胀压力。",
    unit: "%",
    fmt: (v) => fmtPct(v),
    latest: (o) => o.cpi_yoy,
    prev: (o) => o.cpi_prev,
    prevLabel: "上月",
  },
  {
    key: "pmi",
    eyebrow: "增长",
    title: "制造业 PMI",
    explainer: "高于 50 往往表示制造业在扩张，低于 50 则偏弱。",
    unit: "",
    fmt: (v) => fmtNum(v),
    latest: (o) => o.pmi,
    prev: (o) => o.pmi_prev,
    prevLabel: "上月",
    upIsGood: true,
  },
  {
    key: "m2_growth",
    eyebrow: "货币供应",
    title: "M2 增速",
    explainer: "衡量市场里的钱增长得快不快，通常和流动性、信用扩张有关。",
    unit: "%",
    fmt: (v) => fmtPct(v),
    latest: (o) => o.m2_growth,
    prev: () => null,
    prevLabel: "广义货币同比",
  },
];

export default function Macro() {
  const [overview, setOverview] = useState<MacroOverview | null>(null);
  const [series, setSeries] = useState<MacroSeriesRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [metricKey, setMetricKey] = useState<SeriesKey>("pmi");
  const [windowSize, setWindowSize] = useState<WindowSize>(12);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null); // Clear error on retry
    Promise.allSettled([fetchMacroOverview(), fetchMacroSeries(windowSize)])
      .then(([o, s]) => {
        if (cancelled) return;

        let hasError = false;
        if (o.status === "fulfilled") {
          setOverview(o.value.data);
        } else {
          hasError = true;
          console.error("fetchMacroOverview failed:", o.reason);
        }

        if (s.status === "fulfilled") {
          setSeries(s.value.data ?? []);
        } else {
          hasError = true;
          console.error("fetchMacroSeries failed:", s.reason);
        }

        if (hasError) {
          setError("宏观数据加载失败");
        }
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(String(err));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [retryKey, windowSize]);

  const today = overview?.trade_date ?? "—";
  const regime = overview?.regime;
  const takeaways = overview?.takeaways ?? [];

  return (
    <section id="macro" className="relative bg-bg pt-32 pb-40" data-halo>
      <div className="max-w-terminal mx-auto px-8 lg:px-16">
        <ScrollBeam />
      </div>

      {/* ── 标题 ───────────────────────────────────────── */}
      <div className="max-w-terminal mx-auto px-8 lg:px-16">
        <CinemaHeading
          eyebrow="宏观"
          indexLabel="04"
          hint={
            <span className="italic text-ink-3">
                  市场状态 · {today}
                </span>
          }
          inline
          lines={[
            { text: "一张图，" },
            { text: "读懂", italic: true },
            { text: "当下市场。", tone: "accent" },
          ]}
          paragraph={
            <>
              {regime?.headline ? (
                <span className="text-ink">{regime.headline}</span>
              ) : error ? (
                <span className="italic text-ink-3">
                  宏观数据加载失败
                  {!loading && (
                    <button
                      onClick={() => setRetryKey((prev) => prev + 1)}
                      className="ml-2 px-3 py-1 rounded bg-accent text-white text-base"
                    >
                      重试
                    </button>
                  )}
                </span>
              ) : (
                <span className="italic text-ink-3">
                  宏观数据同步中…
                </span>
              )}{" "}
              {regime && (
                <em className="italic text-ink-2">
                  增长 · {regime.growth_state} / 通胀 ·{" "}
                  {regime.inflation_state} / 流动性 ·{" "}
                  {regime.liquidity_state}
                </em>
              )}
            </>
          }
        />
      </div>

      {/* ── regime 状态条 ───────────────────────────────── */}
      {regime && (
        <div className="max-w-terminal mx-auto mt-12 px-8 lg:px-16">
          <div className="grid grid-cols-2 gap-y-5 gap-x-8 border-t border-rule pt-6 md:grid-cols-5">
            <RegimeCell label="市场状态" value={regime.regime_label} score={regime.regime_score} />
            <RegimeCell label="政策倾向" value={regime.policy_bias} />
            <RegimeCell label="增长" value={regime.growth_state} />
            <RegimeCell label="通胀" value={regime.inflation_state} />
            <RegimeCell label="流动性" value={regime.liquidity_state} />
          </div>
        </div>
      )}

      {/* ── 主体：每指标一行 ─────────────────────────────── */}
      <div className="max-w-terminal mx-auto mt-16 px-8 lg:px-16">
        {error && !overview && (
          <div className="border-t border-rule py-16 text-center font-mono text-xs text-ink-3">
            — {error} —
            {!loading && (
              <button
                onClick={() => setRetryKey((prev) => prev + 1)}
                className="ml-2 px-3 py-1 rounded bg-accent text-white text-base"
              >
                重试
              </button>
            )}
          </div>
        )}
        {METRICS.map((m, i) => (
          <MetricRow
            key={m.key}
            spec={m}
            overview={overview}
            series={series}
            first={i === 0}
            loading={loading}
            error={error}
            onRetry={() => setRetryKey((prev) => prev + 1)}
          />
        ))}
      </div>

      {/* ── 今日要点 ─────────────────────────────── */}
      {takeaways.length > 0 && (
        <div className="max-w-terminal mx-auto mt-20 px-8 lg:px-16">
          <div className="flex items-end justify-between gap-6">
            <h4 className="font-display text-4xl md:text-5xl tracking-[-0.025em] leading-[0.95] text-ink">
              <span className="font-mono text-xs text-accent tabular-nums align-middle">
                ✦
              </span>
              <span className="ml-4 align-middle">今日要点</span>
            </h4>
            <span className="eyebrow text-ink-3 italic shrink-0">
              合计 {takeaways.length} 条
            </span>
          </div>
          <ol className="mt-8 grid grid-cols-1 gap-y-5 border-t border-rule pt-8 md:grid-cols-2 md:gap-x-12">
            {takeaways.map((t, i) => (
              <li
                key={i}
                className="flex gap-6 font-serif text-base leading-[1.85] text-ink-2"
              >
                <span className="font-mono text-xs text-accent tabular-nums shrink-0 pt-2">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

// ════════════════════════════════════════════════════════════
// MetricRow —— 左栏指标卡 + 右栏 area chart
// ════════════════════════════════════════════════════════════
function MetricRow({
  spec,
  overview,
  series,
  first,
  loading,
  error,
  onRetry,
}: {
  spec: MetricSpec;
  overview: MacroOverview | null;
  series: MacroSeriesRow[];
  first: boolean;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const values = useMemo(
    () =>
      series
        .map((r) => r[spec.key])
        .filter((v): v is number => v !== null && v !== undefined && !Number.isNaN(v)),
    [series, spec.key],
  );
  const dates = useMemo(
    () =>
      series
        .filter(
          (r) =>
            r[spec.key] !== null &&
            r[spec.key] !== undefined &&
            !Number.isNaN(r[spec.key] as number),
        )
        .map((r) => r.date),
    [series, spec.key],
  );

  const latest = overview?.latest ? spec.latest(overview.latest) : null;
  const prev = overview?.latest ? spec.prev(overview.latest) : null;
  const diff = latest !== null && prev !== null ? latest - prev : null;
  const direction =
    diff === null ? "flat" : diff > 0 ? "up" : diff < 0 ? "down" : "flat";
  const symbol =
    direction === "up" ? "▲" : direction === "down" ? "▼" : "—";

  return (
    <div
      className={`grid grid-cols-1 items-start gap-8 py-8 lg:grid-cols-12 lg:gap-12 ${
        first ? "border-t border-rule" : "border-t border-rule"
      }`}
    >
      {/* 左栏 */}
      <div className="lg:col-span-5">
        <div className="eyebrow text-ink-3">{spec.eyebrow}</div>
        <h5 className="mt-2 font-display text-3xl tracking-[-0.025em] leading-[0.95] text-ink">
          {spec.title}
        </h5>
        <p className="mt-3 max-w-md font-serif text-sm leading-[1.7] text-ink-3">
          {spec.explainer}
        </p>
        <div className="mt-4 flex items-baseline gap-3">
          <span className="font-mono text-5xl leading-none tracking-tight tabular-nums text-ink">
            {spec.fmt(latest)}
          </span>
          {prev !== null && (
            <span className="font-mono text-sm tabular-nums text-ink-3">
              <span
                className={
                  direction === "up"
                    ? spec.upIsGood
                      ? "text-up"
                      : "text-down"
                    : direction === "down"
                      ? spec.upIsGood
                        ? "text-down"
                        : "text-up"
                      : "text-ink-3"
                }
              >
                {symbol}
              </span>{" "}
              {diff !== null
                ? `${diff >= 0 ? "+" : ""}${diff.toFixed(2)}`
                : "—"}{" "}
              <span className="italic text-ink-3">对比 {spec.prevLabel}</span>
            </span>
          )}
          {prev === null && (
            <span className="font-mono text-[10px] uppercase tracking-widest text-ink-3">
              {spec.prevLabel}
            </span>
          )}
        </div>
      </div>

      {/* 右栏 */}
      <div className="lg:col-span-7">
        {values.length >= 2 ? (
          <div className="relative">
            <div className="absolute left-0 top-0 z-10 font-mono text-[10px] uppercase tracking-widest text-ink-3">
              {dates[0]}
            </div>
            <div className="absolute right-0 top-0 z-10 font-mono text-[10px] uppercase tracking-widest text-accent">
              {dates[dates.length - 1]}
            </div>
            <div className="pt-6">
              <Sparkline
                values={values}
                dates={dates}
                width={720}
                height={96}
                trend={direction as "up" | "down" | "flat"}
                stroke="var(--accent)"
                className="w-full"
              />
            </div>
            <div className="mt-1.5 flex justify-between font-mono text-[10px] uppercase tracking-widest text-ink-3">
              <span>
                最低 {fmtNum(Math.min(...values), spec.unit === "%" ? 2 : 2)}
              </span>
              <span>
                最高 {fmtNum(Math.max(...values), spec.unit === "%" ? 2 : 2)}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex h-32 flex-col items-center justify-center font-mono text-xs text-ink-3">
            {loading ? "序列数据同步中…" : error ? (
              <>
                — 序列数据加载失败 —
                <button
                  onClick={onRetry}
                  className="ml-2 px-3 py-1 rounded bg-accent text-white text-base"
                >
                  重试
                </button>
              </>
            ) : (
              "— 暂无历史序列 —"
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// RegimeCell —— 状态条小格子
// ════════════════════════════════════════════════════════════
function RegimeCell({
  label,
  value,
  score,
}: {
  label: string;
  value: string;
  score?: number;
}) {
  return (
    <div>
      <div className="eyebrow text-ink-3">{label}</div>
      <div className="mt-2 font-display text-xl tracking-[-0.01em] text-ink">
        {value || "—"}
      </div>
      {score !== undefined && (
        <div className="mt-2 h-px w-full bg-rule">
          <div
            className="h-px bg-accent"
            style={{
              width: `${Math.min(100, Math.max(0, score * 100))}%`,
            }}
          />
        </div>
      )}
      {score !== undefined && (
        <div className="mt-1 font-mono text-[10px] tabular-nums text-ink-3">
          分数 · {(score * 100).toFixed(0)}
        </div>
      )}
    </div>
  );
}
