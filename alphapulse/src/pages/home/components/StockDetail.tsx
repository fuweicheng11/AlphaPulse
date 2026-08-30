/**
 * StockDetail —— 03 / DETAIL（杀招 🅑 R3F wireframe 3D 地形）
 *
 * 杀招：顶部 60vh 区由 react-three-fiber 渲染 60d × 28 维特征做 wireframe 地形。
 *
 * 信息分区（全部 editorial 排版，无卡片）：
 *   1. 顶部 hero —— 大字 stock name + code + close + Δ%；右侧 3D 地形
 *   2. SECTION 01 · today —— 基本面 4 列大字（open/high/low/turnover）
 *   3. SECTION 02 · signal —— iTransformer 预测（label / confidence / forecast date）
 *   4. SECTION 03 · features —— 28 维特征精选 6 项 + 极简数字
 *   5. SECTION 04 · narrative —— DeepSeek 报告全文 markdown clean 渲染
 *
 * 单只票绑定 watchlist[0]，可通过 ⌘K 切换（共享 CommandPalette）。
 * 失败时整段降级到"— offline —"，不伪造数据。
 */
import { Suspense, useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import {
  fetchStockDaily,
  fetchStockFeatures,
  fetchStockInfo,
  fetchStockPredict,
  fetchStockReport,
} from "@/api/client";
import type {
  DailyBar,
  FeatureRow,
  StockInfoBasic,
  StockInfoLatest,
} from "@/types/api";
import Sparkline from "./_atoms/Sparkline";
import TerrainMesh from "./_atoms/TerrainMesh";
import Candles from "./_atoms/Candles";

const STORAGE_KEY = "alphapulse:watchlist";
const DEFAULT_CODE = "600519";

function loadFirstWatchlistCode(): string {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed[0]?.code) return parsed[0].code;
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_CODE;
}

interface DetailBundle {
  basic: StockInfoBasic | null;
  latest: StockInfoLatest | null;
  daily: DailyBar[];
  features: FeatureRow[];
  pred: { label: number; conf: number; date: string } | null;
  report: { date: string; cleaned: string } | null;
}

const EMPTY: DetailBundle = {
  basic: null,
  latest: null,
  daily: [],
  features: [],
  pred: null,
  report: null,
};

function cleanMarkdown(raw: string): string {
  return raw
    .replace(/```[\s\S]*?\n/g, "")
    .replace(/```/g, "")
    .replace(/^#+\s*/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/>\s*/g, "")
    .trim();
}

async function fetchBundle(code: string): Promise<DetailBundle> {
  const [info, daily, feats, pred, report] = await Promise.allSettled([
    fetchStockInfo(code).catch(() => null),
    fetchStockDaily(code, 60).catch(() => null),
    fetchStockFeatures(code, 60).catch(() => null),
    fetchStockPredict(code).catch(() => null),
    fetchStockReport(code).catch(() => null),
  ]);
  const infoData = info.status === "fulfilled" ? info.value?.data ?? null : null;
  const dailyData =
    daily.status === "fulfilled" ? daily.value?.data ?? [] : [];
  const featData =
    feats.status === "fulfilled" ? feats.value?.data ?? [] : [];
  const predData =
    pred.status === "fulfilled" ? pred.value?.data ?? null : null;
  const reportRaw =
    report.status === "fulfilled" ? report.value?.data ?? null : null;

  return {
    basic: infoData?.basic ?? null,
    latest: infoData?.latest ?? null,
    daily: dailyData,
    features: featData,
    pred: predData
      ? {
          label: predData.pred_label,
          conf: predData.confidence,
          date: predData.pred_date,
        }
      : null,
    report: reportRaw
      ? {
          date: reportRaw.report_date ?? "",
          cleaned: cleanMarkdown(reportRaw.report_content ?? ""),
        }
      : null,
  };
}

export default function StockDetail() {
  const [code, setCode] = useState(() => loadFirstWatchlistCode());
  const [detailBundle, setDetailBundle] = useState<DetailBundle>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [terrainHover, setTerrainHover] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  // 监听 watchlist 变化（CommandPalette 添加 / 自选改动会 setItem）
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setCode(loadFirstWatchlistCode());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // 拉取数据
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    // No explicit error state to clear in StockDetail, errors handled by returning null/empty
    fetchBundle(code).then((b) => {
      if (!cancelled) {
        setDetailBundle(b);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [code, retryKey]);

  const { basic, latest, daily, features, pred, report } = detailBundle;
  const name = basic?.name ?? code;
  const exchange = basic?.exchange ?? "—";

  // 60d close 用于 Sparkline 兜底
  const closes = useMemo(() => daily.map((b) => b.close), [daily]);
  const dates = useMemo(() => daily.map((b) => b.trade_date), [daily]);

  const close = latest?.close ?? closes[closes.length - 1] ?? null;
  const pct = latest?.pct_chg ?? daily[daily.length - 1]?.pct_chg ?? null;
  const direction =
    pct === null ? "flat" : pct > 0 ? "up" : pct < 0 ? "down" : "flat";
  const symbol = direction === "up" ? "▲" : direction === "down" ? "▼" : "—";
  const pctColor =
    direction === "up"
      ? "text-up"
      : direction === "down"
        ? "text-down"
        : "text-ink-2";

  return (
    <div
      id="detail"
      className="overflow-y-visible"
      style={{ isolation: "isolate" }}
    >
      {/* ── SCREEN 0 · Hero（股票名 + 价格 + 3D 地形） ───── */}
      <section
        className="relative flex h-screen flex-col bg-bg"
        style={{ scrollSnapAlign: "start" }}
      >
        {/* 顶部标题栏 */}
        <div className="flex items-center justify-between border-b border-rule px-8 py-4">
          <div className="flex items-center gap-3">
            <span className="font-mono text-[10px] uppercase tracking-widest text-accent">AlphaPulse</span>
            <span className="text-rule">·</span>
            <span className="font-mono text-[10px] uppercase tracking-widest text-ink-3">AI 量化视野 · 沪深 300</span>
          </div>
          <span className="font-mono text-[10px] tabular-nums text-ink-3">{code}</span>
        </div>

        {/* 主体：左 meta + 右 3D */}
        <div className="flex flex-1 overflow-hidden">
          {/* 左 */}
          <div className="flex w-[480px] shrink-0 flex-col justify-between border-r border-rule p-8">
            <div>
              <div className="eyebrow text-ink-3">{exchange} · {code}</div>
              <h1 className="mt-2 font-display text-5xl md:text-6xl leading-[1.1] tracking-[-0.025em] text-ink">
                {name}
              </h1>
            </div>

            <div className="space-y-8">
              <div className="border-t border-rule pt-6">
                <div className="eyebrow text-ink-3">收盘价</div>
                <div className="mt-1 font-mono text-6xl md:text-7xl tabular-nums text-ink">
                  {close !== null ? `¥${close.toFixed(2)}` : "—"}
                </div>
              </div>
              <div>
                <div className="eyebrow text-ink-3">日内涨跌</div>
                <div className={`mt-1 font-mono text-4xl tabular-nums ${pctColor}`}>
                  {pct !== null ? `${symbol} ${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%` : "—"}
                </div>
              </div>
              <div>
                <div className="eyebrow text-ink-3">近 60 日走势</div>
                <div className="mt-3 border-t border-rule pt-3">
                  <Sparkline
                    values={closes}
                    dates={dates}
                    width={340}
                    height={64}
                    trend={direction as "up" | "down" | "flat"}
                    stroke="var(--ink)"
                    className="w-full"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-4">
              <div className="border-t border-rule pt-4">
                <div className="font-mono text-[10px] text-ink-3">
                  <p className="mb-1">60 日技术指标 · 3D 可视化</p>
                  <p className="text-ink-4">琥珀色：收盘价走势</p>
                  <p className="text-ink-4">网格：28 项技术指标</p>
                </div>
              </div>
              <div className="font-mono text-[9px] uppercase tracking-widest text-ink-3">
                拖拽旋转 · 滚轮缩放
              </div>
            </div>
          </div>

          {/* 右：3D 地形 */}
          <div className="relative flex-1 flex flex-col"
            onMouseEnter={() => setTerrainHover(true)}
            onMouseLeave={() => setTerrainHover(false)}
          >
            <div className="border-b border-rule px-8 py-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-xs text-accent tabular-nums">00</span>
                    <span className="eyebrow text-ink-3">特征地形</span>
                  </div>
                  <div className="mt-2 font-mono text-[10px] text-ink-3">60 日 × 28 维 · 原始特征未平滑</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-[10px] text-ink-3">最新交易日</div>
                  <div className="mt-1 font-mono text-[10px] text-accent">{dates[dates.length - 1] || "—"}</div>
                </div>
              </div>
            </div>

            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-4 top-4 z-10 font-mono text-[9px] uppercase tracking-widest text-ink-3">← 60 日前</span>
              <span className="pointer-events-none absolute right-4 top-4 z-10 font-mono text-[9px] uppercase tracking-widest text-accent">最新 →</span>
              {features.length > 0 ? (
                <Canvas camera={{ position: [0, 4, 15], fov: 35 }} dpr={[1, 2]} style={{ background: "transparent", width: "100%", height: "100%" }}>
                  <Suspense fallback={null}>
                    <TerrainMesh features={features} daily={daily} predLabel={pred?.label ?? null} autoRotate={terrainHover} />
                  </Suspense>
                </Canvas>
              ) : (
                <div className="flex h-full flex-col items-center justify-center">
                  <span className="font-mono text-xs text-ink-3">{loading ? "加载特征数据中…" : "— 无数据 —"}</span>
                  {!loading && (
                    <button
                      onClick={() => setRetryKey((prev) => prev + 1)}
                      className="mt-4 px-3 py-1 rounded bg-accent text-white text-base"
                    >
                      重试
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 下方提示 */}
        <div className="flex items-center justify-center border-t border-rule py-3">
          <span className="font-mono text-[9px] uppercase tracking-widest text-ink-3">滚动查看详情 ↓</span>
        </div>
      </section>

      {/* ── SCREEN 1 · 当日盘面 ───────────────────────────── */}
      <section
        className="flex flex-col bg-bg border-t border-rule"
        style={{ scrollSnapAlign: "start" }}
      >
        <ScreenHeader index="01" label="当日盘面" hint="截至最新交易日收盘" />
        <div className="px-12 lg:px-20 py-12">
          <div className="grid grid-cols-2 gap-10 md:grid-cols-4">
            <KpiCell label="开盘" value={latest?.open} prefix="¥" large />
            <KpiCell label="最高" value={latest?.high} prefix="¥" large />
            <KpiCell label="最低" value={latest?.low} prefix="¥" large />
            <KpiCell label="换手率" value={latest?.turnover} suffix="%" decimals={2} large />
          </div>
        </div>
      </section>

      {/* ── SCREEN 2 · 价格走势 ───────────────────────────── */}
      <section
        className="flex flex-col bg-bg border-t border-rule"
        style={{ scrollSnapAlign: "start" }}
      >
        <ScreenHeader index="02" label="价格走势" hint="近 60 日 · 日 K + 成交量" />
        <div className="px-12 lg:px-20 py-12">
          {daily.length > 0 ? (
            <Candles daily={daily} features={features} trend={direction as "up" | "down" | "flat"} height={320} />
          ) : (
            <div className="py-10 text-center font-mono text-xs text-ink-3">
              {loading ? "行情数据加载中…" : "— 无数据 —"}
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
          <div className="mt-3 flex items-center justify-between font-mono text-[9px] uppercase tracking-widest text-ink-3">
            <span>开 · 高 · 低 · 收 · 量 · MA5 / MA20</span>
            <span><span className="text-up">■</span> 涨 <span className="mx-2">|</span> <span className="text-down">■</span> 跌 · 滚轮缩放</span>
          </div>
        </div>
      </section>

      {/* ── SCREEN 3 · 模型判读 ───────────────────────────── */}
      <section
        className="flex flex-col bg-bg border-t border-rule"
        style={{ scrollSnapAlign: "start" }}
      >
        <ScreenHeader index="03" label="模型判读" hint="iTransformer · 28 维特征 × 20 日窗口" />
        <div className="px-12 lg:px-20 py-12">
          <div className="grid w-full grid-cols-1 gap-12 lg:grid-cols-2">
            <div>
              <div className="eyebrow text-ink-3">下一交易日走势</div>
              <div className="mt-5 flex items-baseline gap-5">
                <span className={`font-display text-6xl md:text-7xl leading-none tracking-[-0.03em] ${pred?.label === 2 ? "text-up" : pred?.label === 0 ? "text-down" : "text-ink-2"}`}>
                  {pred?.label === 2 ? "看涨" : pred?.label === 0 ? "看跌" : pred?.label === 1 ? "震荡" : "—"}
                </span>
                <span className="font-mono text-xl text-ink-2 tabular-nums">
                  置信度 {pred ? `${(pred.conf * 100).toFixed(1)}%` : "—"}
                </span>
              </div>
              <div className="mt-6 h-px w-full bg-rule">
                <div className="h-px bg-accent transition-all duration-1000" style={{ width: pred ? `${Math.min(100, pred.conf * 100)}%` : "0%" }} />
              </div>
              <div className="mt-3 font-mono text-[10px] uppercase tracking-widest text-ink-3">目标日 · {pred?.date ?? "—"}</div>
            </div>
            <div className="max-w-prose">
              <p className="font-serif text-base leading-[1.85] text-ink-2">
                模型在沪深 300 数年间的日度截面上完成训练，只落三种判断：<em className="text-up not-italic">▲ 上行</em>、<em className="text-down not-italic">▼ 下行</em>，或 <em className="text-ink-2 not-italic">— 震荡</em>。验证集准确率 <span className="text-ink">39.97%</span>，较随机基线 <span className="text-ink-3">33%</span> 高出近七个百分点。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── SCREEN 4 · 关键指标 ───────────────────────────── */}
      <section
        className="flex flex-col bg-bg border-t border-rule"
        style={{ scrollSnapAlign: "start" }}
      >
        <ScreenHeader index="04" label="关键指标" hint="自 28 维特征中精选六项" />
        <div className="px-12 lg:px-20 py-12">
          <div className="border-t border-rule">
            {features.length === 0 ? (
              <div className="py-8 text-center font-mono text-xs text-ink-3">
                — 无特征数据 —
                {!loading && (
                  <button
                    onClick={() => setRetryKey((prev) => prev + 1)}
                    className="ml-2 px-3 py-1 rounded bg-accent text-white text-base"
                  >
                    重试
                  </button>
                )}
              </div>
            ) : (
              <FeatureGrid features={features} />
            )}
          </div>
        </div>
      </section>

      {/* ── SCREEN 5 · AI 研报 ────────────────────────────── */}
      <section
        className="flex flex-col bg-bg border-t border-rule"
        style={{ scrollSnapAlign: "start" }}
      >
        <ScreenHeader index="05" label="AI 研报" hint={report?.date ? `DeepSeek 生成 · ${report.date}` : "DeepSeek 生成"} />
        <div className="px-12 lg:px-20 py-12">
          <div className="grid w-full grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-2 eyebrow text-ink-3 pt-1">叙事解读</div>
            <article className="lg:col-span-10 max-w-4xl space-y-6 font-serif text-base leading-[1.9] text-ink-2">
              {report?.cleaned ? (
                (() => {
                  const paragraphs = report.cleaned.includes("\n\n")
                    ? report.cleaned.split(/\n\n+/).map((s) => s.trim()).filter(Boolean)
                    : report.cleaned.split(/(?<=。)\s*/).map((s) => s.trim()).filter(Boolean)
                        .reduce<string[]>((acc, sentence, idx) => {
                          const groupIdx = Math.floor(idx / 2);
                          acc[groupIdx] = (acc[groupIdx] ?? "") + sentence;
                          return acc;
                        }, []);
                  const shown = paragraphs;
                  const truncated = false;
                  return (
                    <>
                      {shown.map((para, i) => (
                        <p key={i}>
                          {i === 0 && <span className="font-display text-xl text-ink mr-1">"</span>}
                          {para}
                          {i === shown.length - 1 && !truncated && <span className="font-display text-xl text-ink ml-1">"</span>}
                        </p>
                      ))}
                    </>
                  );
                })()
              ) : (
                <div className="py-8 text-center font-mono text-xs text-ink-3">
                  {loading ? "研报生成中…" : (
                    <>
                      — 研报数据不可用 —
                      <button
                        onClick={() => setRetryKey((prev) => prev + 1)}
                        className="ml-2 px-3 py-1 rounded bg-accent text-white text-base"
                      >
                        重试
                      </button>
                    </>
                  )}
                </div>
              )}
            </article>
          </div>
        </div>
      </section>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// 子组件
// ════════════════════════════════════════════════════════════

/** 全屏分页模式的顶部标题栏 */
function ScreenHeader({ index, label, hint }: { index: string; label: string; hint?: string }) {
  return (
    <div className="flex items-center justify-between border-b border-rule px-8 py-4 shrink-0">
      <div className="flex items-center gap-4">
        <span className="font-mono text-[10px] uppercase tracking-widest text-accent tabular-nums">{index}</span>
        <h2 className="font-display text-lg tracking-[-0.02em] leading-none text-ink">{label}</h2>
      </div>
      {hint && <span className="eyebrow text-ink-3 italic">{hint}</span>}
    </div>
  );
}

/** 全屏分页底部页码 */
function ScreenFooter({ current, total }: { current: number; total: number }) {
  return null;
}

function SectionHeading({
  index,
  label,
  hint,
}: {
  index: string;
  label: string;
  hint?: string;
}) {
  return (
    <div className="flex items-end justify-between gap-6">
      <h4 className="font-display text-2xl md:text-3xl tracking-[-0.025em] leading-[0.95] text-ink">
        <span className="font-mono text-xs text-accent tabular-nums align-middle">
          {index}
        </span>
        <span className="ml-4 align-middle">{label}</span>
      </h4>
      {hint && <span className="eyebrow text-ink-3 italic shrink-0">{hint}</span>}
    </div>
  );
}

function KpiCell({
  label,
  value,
  prefix,
  suffix,
  decimals = 2,
  large = false,
}: {
  label: string;
  value: number | null | undefined;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  large?: boolean;
}) {
  const display =
    value !== null && value !== undefined && Number.isFinite(value)
      ? `${prefix ?? ""}${value.toFixed(decimals)}${suffix ?? ""}`
      : "—";
  return (
    <div>
      <div className="eyebrow text-ink-3">{label}</div>
      <div className={`mt-3 font-mono tabular-nums text-ink ${large ? "text-3xl md:text-5xl" : "text-2xl"}`}>
        {display}
      </div>
    </div>
  );
}

// ─── 6 项核心 feature 表 ─────────────────────────────────
function FeatureGrid({ features }: { features: FeatureRow[] }) {
  // 取最新一天（features 由后端 reverse 后是时间正序）
  const last = features[features.length - 1];
  if (!last) return null;

  const items: { label: string; key: keyof FeatureRow; unit?: string }[] = [
    { label: "5 日均线", key: "ma5", unit: "¥" },
    { label: "20 日均线", key: "ma20", unit: "¥" },
    { label: "相对强弱 RSI", key: "rsi" },
    { label: "MACD 柱", key: "macd_bar" },
    { label: "布林带宽", key: "boll_width" },
    { label: "波动率", key: "volatility", unit: "%" },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((it) => {
        const v = Number(last[it.key]);
        const display = Number.isFinite(v)
          ? `${it.unit === "¥" ? "¥" : ""}${v.toFixed(2)}${
              it.unit === "%" ? "%" : ""
            }`
          : "—";
        // 列内 sparkline 显示这个特征的近 30 天序列
        const series = features
          .slice(-30)
          .map((f) => Number(f[it.key]))
          .filter((x) => Number.isFinite(x));
        return (
          <div
            key={it.key}
            className="group relative border-b border-rule px-2 py-7 transition-all hover:pl-5"
          >
            <span
              aria-hidden
              className="pointer-events-none absolute left-0 top-7 h-7 w-px origin-top scale-y-0 bg-accent transition-transform duration-300 group-hover:scale-y-100"
            />
            <div className="pr-2">
              <div className="eyebrow text-ink-3">{it.label}</div>
              <div className="mt-2 font-mono text-2xl tabular-nums text-ink">
                {display}
              </div>
            </div>
            <div className="mt-4 max-w-[180px]">
              <Sparkline
                values={series}
                width={180}
                height={34}
                trend="flat"
                stroke="var(--ink-2)"
                className="w-full"
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
