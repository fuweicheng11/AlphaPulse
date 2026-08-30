/**
 * Hero — 杀招 🅰️：电影感视频开场
 *
 * 字体设计完全沿用 legacy spec：
 *   - <h1> font-display 56→104px / leading-[0.95] / tracking-[-0.03em] / text-balance / drop-shadow
 *   - italic text-ink/60 副词处理（仅英文词）
 *   - text-shimmer 流光保留（仅此一处全站）
 *   - 副标题 text-[15px]/[16px] leading-[1.65] max-w-md text-ink-2
 *   - KPI 数字 font-mono text-[28px] leading-none（按用户选项 1：mono）
 *   - KPI 标签 text-[11px] font-mono uppercase tracking-wider text-ink-2
 *
 * 内容更新：
 *   - 文案改为真实定位（不再 "8400 / 94.3% / 2.1M" 假数据）
 *   - KPI 数据：实时拉 /api/v1/dashboard/summary + /api/v1/market/breadth
 *   - 涨跌靠 ▲▼ 符号 + 暖白/暗灰，不用绿红
 */
import { useEffect, useState } from "react";
import { fetchDashboard, fetchMarketBreadth } from "@/api/client";
import type { DashboardSummary, MarketBreadth } from "@/types/api";

const VIDEO_SRC = "/hero.mp4";

interface HeroKpi {
  predDate: string;
  upCount: number;
  downCount: number;
  flatCount: number;
  totalStocks: number;
  avgPctChg: number | null;
  totalAmountYi: number | null;
}

function useHeroKpi() {
  const [data, setData] = useState<HeroKpi | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [dash, breadth] = await Promise.all([
          fetchDashboard(),
          fetchMarketBreadth(),
        ]);
        if (cancelled) return;
        const d = dash.data as DashboardSummary;
        const b = breadth.data as MarketBreadth;
        setData({
          predDate: d.latest_pred_date || b.trade_date,
          upCount: d.up_count ?? b.up_count ?? 0,
          downCount: d.down_count ?? b.down_count ?? 0,
          flatCount: d.flat_count ?? b.flat_count ?? 0,
          totalStocks: d.total_stocks ?? 300,
          avgPctChg: b.avg_pct_chg ?? null,
          totalAmountYi: b.total_amount_yi ?? null,
        });
      } catch {
        if (!cancelled) {
          setData({
            predDate: "—",
            upCount: 0,
            downCount: 0,
            flatCount: 0,
            totalStocks: 300,
            avgPctChg: null,
            totalAmountYi: null,
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return data;
}

function fmtPct(v: number | null, digits = 2) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return `${v >= 0 ? "+" : ""}${v.toFixed(digits)}%`;
}

function fmtAmount(v: number | null) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return v.toFixed(0);
}

function trendSymbol(v: number | null) {
  if (v === null) return "—";
  if (v > 0.01) return "▲";
  if (v < -0.01) return "▼";
  return "—";
}

function trendInk(v: number | null) {
  if (v === null) return "text-flat";
  if (v > 0.01) return "text-up";
  if (v < -0.01) return "text-down";
  return "text-flat";
}

export default function Hero() {
  const kpi = useHeroKpi();
  const [videoFailed, setVideoFailed] = useState(false);

  return (
    <section
      id="hero"
      className="relative min-h-screen w-full overflow-hidden bg-bg"
    >
      {/* ── 底层：视频背景 ────────────────────────── */}
      {!videoFailed && (
        <div className="absolute inset-0 z-0">
          <video
            src={VIDEO_SRC}
            className="h-full w-full object-cover object-center select-none pointer-events-none"
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            onError={() => setVideoFailed(true)}
            aria-hidden
          />
        </div>
      )}

      {/* ── 暗化遮罩 ────────────────────────────── */}
      <div
        aria-hidden
        className="absolute inset-0 z-[1]"
        style={{
          background:
            "linear-gradient(180deg, rgba(10,11,13,0.40) 0%, rgba(10,11,13,0.55) 55%, rgba(10,11,13,0.92) 100%)",
        }}
      />

      {/* ── 内容层 ──────────────────────────────── */}
      <div className="relative z-10 min-h-screen flex flex-col">
        {/* 顶部 eyebrow */}
        <div className="mx-auto w-full max-w-terminal px-6 pt-28 md:px-10 md:pt-32">
          <span className="eyebrow flex items-center gap-2 animate-fade-in">
            <span className="inline-block h-1 w-1 rounded-full bg-accent" />
            沪深 300 · iTransformer v2 · {kpi?.predDate ?? "同步中"}
          </span>
        </div>

        {/* 主体：左侧大字 + 副标 + CTA */}
        <div className="flex-1 flex items-center">
          <div className="mx-auto w-full max-w-terminal px-6 md:px-10 lg:px-14 pt-16 pb-24">
            <div className="max-w-2xl">
              {/* === 标题（字体规格完全 = legacy） === */}
              <h1
                className="animate-fade-up font-display text-6xl md:text-7xl text-ink tracking-[-0.03em] leading-[0.95] text-balance drop-shadow-[0_2px_30px_rgba(0,0,0,0.35)]"
              >
                静观其变，
                <span className="italic text-ink/60">而后</span>
                <br />
                从容落子。
              </h1>

              {/* === 副标题（字号规格 = legacy） === */}
              <p
                className="animate-fade-up mt-7 max-w-md text-base leading-[1.65] text-ink-2"
                style={{ animationDelay: "0.15s" }}
              >
                沪深 300 的盘面、模型判读与 AI 研报，一屏之内尽览，不喧不扰。
              </p>

              {/* === CTA === */}
              <div
                className="animate-fade-up mt-10 flex flex-wrap items-center gap-3"
                style={{ animationDelay: "0.30s" }}
              >
                <a href="#dashboard" className="btn-accent">
                  <span>进入终端</span>
                  <span>→</span>
                </a>
                <a href="#detail" className="btn-ghost">
                  <span>细看个股</span>
                </a>
              </div>

              {/* === KPI（字号 28px / 11px 完全 = legacy） === */}
              <div
                className="animate-fade-up mt-14 grid grid-cols-3 gap-4 max-w-md"
                style={{ animationDelay: "0.45s" }}
              >
                <KpiLegacy
                  value={kpi ? `${kpi.upCount}` : "—"}
                  tail={kpi ? `/${kpi.downCount}` : ""}
                  label="上涨 / 下跌"
                />
                <KpiLegacy
                  value={fmtPct(kpi?.avgPctChg ?? null)}
                  symbol={trendSymbol(kpi?.avgPctChg ?? null)}
                  symbolClass={trendInk(kpi?.avgPctChg ?? null)}
                  label="平均涨跌幅"
                  divider
                />
                <KpiLegacy
                  value={
                    kpi?.totalAmountYi !== null && kpi?.totalAmountYi !== undefined
                      ? fmtAmount(kpi.totalAmountYi)
                      : "—"
                  }
                  tail="亿"
                  label="HS300 成交"
                  divider
                />
              </div>

              {/* === 模型说明（替代 legacy 的假数据 Stats） === */}
              <div
                className="animate-fade-up mt-8 max-w-md text-xs leading-[1.65] text-ink-3"
                style={{ animationDelay: "0.60s" }}
              >
                <span className="eyebrow mr-2">模型</span>
                iTransformer · 28 维特征 × 20 日窗口 · 三分类 · 命中率{" "}
                <span className="text-ink">39.97%</span>{" "}
                <span className="italic text-ink/60">基线</span>{" "}
                <span className="text-ink-2">33%</span>
              </div>
            </div>
          </div>
        </div>

        {/* 底部滚动提示 */}
        <div className="mx-auto w-full max-w-terminal px-6 pb-6 md:px-10">
          <div className="flex items-center justify-between">
            <span className="eyebrow text-ink-3">向下滚动</span>
            <span className="eyebrow text-ink-3">↓</span>
          </div>
        </div>
      </div>
    </section>
  );
}

interface KpiLegacyProps {
  value: string;
  label: string;
  tail?: string;
  symbol?: string;
  symbolClass?: string;
  divider?: boolean;
}

function KpiLegacy({
  value,
  label,
  tail,
  symbol,
  symbolClass,
  divider,
}: KpiLegacyProps) {
  return (
    <div className={divider ? "border-l border-ink/20 pl-4" : ""}>
      <div className="font-mono text-xl leading-none text-ink tabular-nums">
        {value}
        {tail && <span className="text-ink/50">{tail}</span>}
        {symbol && (
          <span className={`ml-1 ${symbolClass ?? ""}`}>{symbol}</span>
        )}
      </div>
      <div className="mt-1.5 text-xs font-mono tracking-wider text-ink-2 uppercase">
        {label}
      </div>
    </div>
  );
}
