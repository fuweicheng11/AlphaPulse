import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import ReactECharts from "echarts-for-react";
import { fetchMacroAnalysis, fetchMacroOverview, fetchMacroSeries } from "@/api/client";
import type { MacroAnalysis, MacroOverview, MacroSeriesRow } from "@/types/api";
import Atropos from "atropos/react";
import "atropos/css";

type MetricKey = "shibor_on" | "cpi_yoy" | "pmi" | "m2_growth";
type WindowSize = 6 | 12 | 24;

type MetricSpec = {
  key: MetricKey;
  label: string;
  unit: string;
  accent: string;
  note: string;
  digits: number;
};

const METRICS: MetricSpec[] = [
  { key: "shibor_on", label: "Shibor", unit: "%", accent: "#d9a86c", note: "短端资金成本。", digits: 2 },
  { key: "cpi_yoy", label: "CPI", unit: "%", accent: "#c7402e", note: "价格压力。", digits: 1 },
  { key: "pmi", label: "PMI", unit: "", accent: "#3f7ad6", note: "景气度，50 为分界。", digits: 1 },
  { key: "m2_growth", label: "M2", unit: "%", accent: "#3fcfbf", note: "货币供给增速。", digits: 2 },
];

const WINDOW_OPTIONS: WindowSize[] = [6, 12, 24];

function fmt(value: number | null | undefined, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return "--";
  return Number(value).toFixed(digits);
}

function metricValue(row: MacroSeriesRow | undefined, key: MetricKey) {
  return row?.[key] ?? null;
}

function formatMonth(date: string) {
  return date ? date.slice(0, 7) : "--";
}

function zhPolicy(value?: string | null) {
  switch (value) {
    case "Easing":
      return "宽松";
    case "Neutral":
      return "中性";
    case "Tight":
      return "偏紧";
    default:
      return "未知";
  }
}

function zhGrowth(value?: string | null) {
  switch (value) {
    case "Expansion":
      return "扩张";
    case "Softening":
      return "放缓";
    case "Contraction":
      return "收缩";
    default:
      return "未知";
  }
}

function zhInflation(value?: string | null) {
  switch (value) {
    case "Deflationary":
      return "偏低";
    case "Benign":
      return "温和";
    case "Moderate":
      return "适中";
    case "Sticky":
      return "偏热";
    default:
      return "未知";
  }
}

function zhMacroCopy(value?: string | null) {
  if (!value) return "";

  const text = value.trim();
  if (!text) return "";

  if (/Loose policy/i.test(text) && /higher-beta/i.test(text)) {
    return "宽松政策通常更利好增长和高弹性资产。";
  }

  if (/Single macro prints can be noisy/i.test(text)) {
    return "单次宏观数据噪音较大，需要结合趋势判断。";
  }

  if (/Watch the next CPI \/ PMI \/ M2 releases?/i.test(text) || /next CPI .*PMI .*M2/i.test(text)) {
    return "关注后续 CPI、PMI 和 M2 的发布。";
  }

  if (/Track funding rates and long-end yields/i.test(text)) {
    return "跟踪资金利率和长端收益率变化。";
  }

  if (/Observe central bank open market operations/i.test(text) || /central bank/i.test(text)) {
    return "关注央行公开市场操作节奏。";
  }

  return text;
}

function MacroTrendChart({ rows, metric }: { rows: MacroSeriesRow[]; metric: MetricSpec }) {
  const option = useMemo(() => {
    const labels = rows.map((row) => formatMonth(row.date));
    const values = rows.map((row) => metricValue(row, metric.key));
    const numeric = values.filter((v): v is number => typeof v === "number");
    const min = numeric.length ? Math.min(...numeric) : 0;
    const max = numeric.length ? Math.max(...numeric) : 1;
    const span = max - min || 1;
    const pad = span * 0.15;

    return {
      backgroundColor: "transparent",
      animationDuration: 700,
      grid: { top: 8, right: 14, bottom: 34, left: 46 },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "line", lineStyle: { color: `${metric.accent}66`, width: 1 } },
        backgroundColor: "rgba(24,24,30,0.96)",
        borderColor: "rgba(255,255,255,0.08)",
        borderWidth: 1,
        textStyle: { color: "#e5e5e5", fontFamily: "JetBrains Mono", fontSize: 12 },
        extraCssText: "box-shadow: 0 16px 30px rgba(0,0,0,0.08); border-radius: 14px;",
        formatter: (params: any) => {
          const point = params?.[0];
          const idx = point?.dataIndex ?? 0;
          const row = rows[idx];
          const current = metricValue(row, metric.key);
          const prev = metricValue(rows[idx - 1], metric.key);
          const delta = current !== null && prev !== null ? current - prev : null;
          const deltaLabel = delta === null ? "--" : `${delta > 0 ? "+" : ""}${delta.toFixed(metric.digits)}${metric.unit}`;

          return [
            `<div style="min-width: 170px;">`,
            `<div style="color: rgba(255,255,255,0.7); font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 6px;">${row?.date ?? "--"}</div>`,
            `<div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;">`,
            `<span style="font-size: 13px; color: #404040;">${metric.label}</span>`,
            `<strong style="font-size: 18px; color: ${metric.accent};">${fmt(current, metric.digits)}${metric.unit}</strong>`,
            `</div>`,
            `<div style="margin-top: 6px; color: rgba(255,255,255,0.5); font-size: 11px;">较上期 ${deltaLabel}</div>`,
            `</div>`,
          ].join("");
        },
      },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: labels,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.12)" } },
        axisTick: { show: false },
        axisLabel: {
          color: "rgba(255,255,255,0.45)",
          fontSize: 11,
          margin: 14,
          interval: Math.max(0, Math.floor(labels.length / 4)),
        },
      },
      yAxis: {
        type: "value",
        min: min - pad,
        max: max + pad,
        splitNumber: 4,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
        axisLabel: {
          color: "rgba(255,255,255,0.45)",
          fontSize: 11,
          formatter: (value: number) => `${Number(value).toFixed(metric.digits)}${metric.unit}`,
        },
      },
      series: [
        {
          type: "line",
          data: values.map((v) => v ?? "-"),
          smooth: 0.3,
          showSymbol: false,
          lineStyle: { width: 3, color: metric.accent },
          itemStyle: { color: metric.accent },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: `${metric.accent}2d` },
              { offset: 1, color: `${metric.accent}04` },
            ]),
          },
        },
      ],
    };
  }, [metric, rows]);

  return <ReactECharts option={option} style={{ height: 360, width: "100%" }} opts={{ renderer: "svg" }} notMerge />;
}

function StatCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl border border-white/8 bg-white/[0.03] backdrop-blur-md p-5 md:p-6">
      <div className="mb-1 text-[11px] font-mono-tech uppercase tracking-[0.12em] text-white/70">{label}</div>
      <div className="font-serif-display text-[34px] md:text-[40px] leading-none text-white/85">{value}</div>
      <p className="mt-3 text-[12px] md:text-[13px] leading-relaxed text-white/80">{note}</p>
    </div>
  );
}

function PillButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-4 py-2 text-[12px] transition-all duration-300 active:scale-[0.98] ${
        active
          ? "border-white/40 bg-white/10 text-white"
          : "border-white/8 bg-white/[0.04] text-white/70 hover:border-white/15 hover:text-white/70"
      }`}
    >
      {label}
    </button>
  );
}

function RegimeRow({
  title,
  state,
  body,
}: {
  title: string;
  state: string;
  body: string;
}) {
  return (
    <div className="rounded-2xl bg-white/[0.02] border border-white/6 px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] uppercase tracking-[0.12em] text-white/70">{title}</span>
        <span className="text-[11px] font-medium text-white/85">{state}</span>
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-white/65">{body}</p>
    </div>
  );
}

function InsightCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-white/6 bg-white/[0.02] px-4 py-4">
      <div className="text-[11px] uppercase tracking-[0.12em] text-white/70">{title}</div>
      <p className="mt-2 text-[12px] leading-relaxed text-white/65">{body}</p>
    </div>
  );
}

function MetricTrack({
  metric,
  active,
  onClick,
}: {
  metric: MetricSpec;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-2xl border px-4 py-4 text-left transition-all duration-300 ${
        active
          ? "border-white/30 bg-white/[0.08] shadow-[0_10px_24px_rgba(0,0,0,0.3)]"
          : "border-white/6 bg-transparent hover:border-white/20 hover:bg-white/[0.04]"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] uppercase tracking-[0.12em] text-white/70">{metric.label}</span>
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: metric.accent }} />
      </div>
    </button>
  );
}

export default function Macro() {
  const [overview, setOverview] = useState<MacroOverview | null>(null);
  const [analysis, setAnalysis] = useState<MacroAnalysis | null>(null);
  const [series, setSeries] = useState<MacroSeriesRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [windowSize, setWindowSize] = useState<WindowSize>(12);
  const [metricKey, setMetricKey] = useState<MetricKey>("shibor_on");

  useEffect(() => {
    let alive = true;
    setLoading(true);

    Promise.allSettled([fetchMacroOverview(), fetchMacroSeries(windowSize), fetchMacroAnalysis()])
      .then(([ov, sr, an]) => {
        if (!alive) return;
        if (ov.status === "fulfilled" && ov.value.data) setOverview(ov.value.data);
        if (sr.status === "fulfilled" && sr.value.data) setSeries(sr.value.data);
        if (an.status === "fulfilled" && an.value.data) setAnalysis(an.value.data);
        setLoading(false);
      })
      .catch(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [windowSize]);

  const regime = overview?.regime ?? analysis?.regime;
  const metric = METRICS.find((item) => item.key === metricKey) ?? METRICS[0];
  const latestRow = series.length ? series[series.length - 1] : undefined;
  const previousRow = series.length > 1 ? series[series.length - 2] : undefined;
  const currentValue = metricValue(latestRow, metricKey);
  const previousValue = metricValue(previousRow, metricKey);
  const change = currentValue !== null && previousValue !== null ? currentValue - previousValue : null;

  const policy = zhPolicy(regime?.policy_bias);
  const growth = zhGrowth(regime?.growth_state);
  const inflation = zhInflation(regime?.inflation_state);

  const impact = analysis?.market_impact?.length
    ? analysis.market_impact
    : [
        "宽松环境更容易支撑成长和高估值资产。",
        "PMI 回升且 CPI 温和时，顺周期板块更容易获得弹性。",
        "流动性收敛阶段，低波动和高分红风格通常更稳。",
      ];

  const nextEvents = analysis?.next_events?.length
    ? analysis.next_events
    : [
        { date: "后续发布", event: "关注 CPI / PMI / M2 的最新发布", importance: "High" },
        { date: "政策节奏", event: "观察央行公开市场操作的节奏变化", importance: "High" },
        { date: "利率变化", event: "跟踪资金利率和长端收益率走势", importance: "Medium" },
      ];

  const risks = analysis?.risks?.length
    ? analysis.risks
    : [
        "单一宏观指标噪音较大，需要结合趋势判断。",
        "政策和数据存在时滞，短期市场反应可能先于基本面。",
        "若外部冲击增强，当前框架需要额外加入汇率和海外利率。",
      ];

  const latest = overview?.latest;
  const latestMetrics = useMemo(
    () => [
      { label: "Shibor O/N", value: `${fmt(latest?.shibor_on, 2)}%`, note: "短端资金利率" },
      { label: "CPI YoY", value: `${fmt(latest?.cpi_yoy, 1)}%`, note: `前值 ${fmt(latest?.cpi_prev, 1)}%` },
      { label: "PMI", value: fmt(latest?.pmi, 1), note: `前值 ${fmt(latest?.pmi_prev, 1)}，50 为分界` },
      { label: "M2 Growth", value: `${fmt(latest?.m2_growth, 2)}%`, note: "货币供给增速" },
    ],
    [latest],
  );

  return (
    <section id="macro" className="relative overflow-hidden bg-[#121216] py-24 md:py-32 text-white">
      <div className="absolute -top-40 -left-32 h-[560px] w-[560px] rounded-full bg-[#D9A86C]/10 blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 -right-24 h-[460px] w-[460px] rounded-full bg-[#C7402E]/08 blur-3xl pointer-events-none" />

      <div className="relative px-6 md:px-10 lg:px-14">
        <div className="mb-14 flex flex-col gap-6 md:flex-row md:items-end md:justify-between md:mb-20">
          <div>
            <div className="mb-5 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D9A86C]" />
              <span className="text-[11px] font-mono-tech uppercase tracking-[0.18em] text-[#A67C3D]">
                Macro / Research Center
              </span>
            </div>
            <h2 className="font-serif-display text-[44px] md:text-[64px] lg:text-[76px] leading-[0.98] tracking-[-0.03em] text-balance">
              Macro view
              <br />
              <span className="italic text-[#C7402E]">beyond price.</span>
            </h2>
          </div>
        </div>

        <div className="mb-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {latestMetrics.map((item) => (
            <StatCard key={item.label} label={item.label} value={item.value} note={item.note} />
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-white/8 bg-white/[0.04] p-5 md:p-7 backdrop-blur-md lg:col-span-7">
            <div className="mb-4 rounded-2xl border border-white/6 bg-white/[0.02] px-4 py-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.12em] text-white/70">Trend controls</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {WINDOW_OPTIONS.map((size) => (
                    <PillButton key={size} active={windowSize === size} label={`${size}M`} onClick={() => setWindowSize(size)} />
                  ))}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
                {METRICS.map((item) => (
                  <MetricTrack
                    key={item.key}
                    metric={item}
                    active={metricKey === item.key}
                    onClick={() => setMetricKey(item.key)}
                  />
                ))}
              </div>
            </div>

            {loading && series.length === 0 ? (
              <div className="h-[420px] rounded-2xl bg-white/[0.02] animate-pulse" />
            ) : series.length > 0 ? (
              <MacroTrendChart rows={series} metric={metric} />
            ) : (
              <div className="flex h-[420px] items-center justify-center rounded-2xl bg-white/[0.02] text-[13px] text-white/60">
                暂无宏观序列数据
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/8 bg-white/[0.04] p-5 md:p-7 backdrop-blur-md lg:col-span-5">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <div className="text-[13px] font-mono-tech uppercase tracking-[0.12em] text-white/65">Macro regime</div>
                <p className="mt-2 text-[13px] leading-relaxed text-white/80">{zhMacroCopy(regime?.headline ?? "等待宏观判断")}</p>
              </div>
              <div className="text-right">
                <div className="font-serif-display text-[34px] text-[#C7402E]">{regime?.regime_score ?? "--"}</div>
                <div className="text-[11px] uppercase tracking-[0.12em] text-white/70">Score</div>
              </div>
            </div>

            <div className="mb-5">
              <div className="font-serif-display text-[28px] text-white/85">{regime?.regime_label ?? "--"}</div>
            </div>

            <div className="mb-5 rounded-2xl border border-white/6 bg-white/[0.02] px-4 py-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.12em] text-white/70">Current metric</div>
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="text-[14px] text-white/85">{metric.label}</span>
                    <span className="text-[18px] text-[#C7402E]">
                      {currentValue !== null ? `${fmt(currentValue, metric.digits)}${metric.unit}` : "--"}
                    </span>
                    {change !== null ? (
                      <span className="text-[12px] text-white/70">
                        较上期 {change > 0 ? "+" : ""}
                        {fmt(change, metric.digits)}
                        {metric.unit}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-white/6 bg-white/[0.02] px-4 py-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-white/6 bg-white/[0.04] px-4 py-4">
                  <div className="text-[11px] uppercase tracking-[0.12em] text-white/70">Policy</div>
                  <div className="mt-1 text-[14px] text-white/85">{policy}</div>
                  <p className="mt-2 text-[12px] leading-relaxed text-white/65">
                    {policy === "宽松"
                      ? "资金环境更友好，利率和流动性对风险资产更有支撑。"
                      : policy === "偏紧"
                        ? "资金环境偏收敛，估值扩张通常会更受约束。"
                        : "资金环境相对平衡，方向更依赖后续数据。"}
                  </p>
                </div>
                <div className="rounded-xl border border-white/6 bg-white/[0.04] px-4 py-4">
                  <div className="text-[11px] uppercase tracking-[0.12em] text-white/70">Growth</div>
                  <div className="mt-1 text-[14px] text-white/85">{growth}</div>
                  <p className="mt-2 text-[12px] leading-relaxed text-white/65">
                    {growth === "扩张"
                      ? "经济活动仍在改善，顺周期资产更容易获得弹性。"
                      : growth === "收缩"
                        ? "需求偏弱，防御与现金流更稳的方向更重要。"
                        : "增长动能在换挡，需要观察后续数据是否重新抬升。"}
                  </p>
                </div>
                <div className="rounded-xl border border-white/6 bg-white/[0.04] px-4 py-4">
                  <div className="text-[11px] uppercase tracking-[0.12em] text-white/70">Inflation</div>
                  <div className="mt-1 text-[14px] text-white/85">{inflation}</div>
                  <p className="mt-2 text-[12px] leading-relaxed text-white/65">
                    {inflation === "温和"
                      ? "价格压力可控，政策空间通常更大。"
                      : inflation === "偏热"
                        ? "价格压力偏高，政策放松的想象空间会变小。"
                        : "通胀处在中间区间，市场更关注边际变化。"}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-white/6 bg-white/[0.02] px-4 py-4">
              <Atropos highlight={false} rotateXMax={4} rotateYMax={4} className="atropos-card">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.12em] text-white/70">Market impact</div>
                  <p className="mt-2 text-[12px] leading-relaxed text-white/65">{zhMacroCopy(impact[0])}</p>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-[0.12em] text-white/70">Next focus</div>
                  <p className="mt-2 text-[12px] leading-relaxed text-white/65">
                    {zhMacroCopy(nextEvents[0]?.event ?? "关注后续数据和政策节奏。")}
                  </p>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-[0.12em] text-white/70">Risk notes</div>
                  <p className="mt-2 text-[12px] leading-relaxed text-white/65">{zhMacroCopy(risks[0])}</p>
                </div>
              </div>
              </Atropos>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
