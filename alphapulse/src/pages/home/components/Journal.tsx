/**
 * Journal —— 05 / 【今天】（杀招 🅒：Cinematic text mask reveal）
 *
 * 设计：
 *   1. 首屏序列大字（mask reveal） —— 三行依次从下边遮罩抬起：
 *        "AlphaPulse."  →  "Daily."  →  "<今日日期>."
 *      每行用 overflow-hidden + translateY(100%) → 0 的 CSS 动画做"窗帘抬起"效果。
 *      不依赖任何动画库，纯 React + CSS。
 *   2. 一条 ScrollBeam 分隔。
 *   3. 报告列表 —— editorial 链接形式：
 *        date · code · 股票名 · preview 第一句 · reading-time
 *      鼠标 hover 时整行左推 + accent 鬓痕滑出。
 *      不卡片，不 grid，纯 vertical rhythm。
 *
 * 数据：fetchReports(20)；失败时降级到"reports unavailable"行。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { fetchReports } from "@/api/client";
import type { ReportPreview } from "@/types/api";
import ScrollBeam from "./_atoms/ScrollBeam";

const HERO_LINES = ["AlphaPulse。", "今日日志。"] as const;

function formatDateLong(d: Date): string {
  // YYYY · MM · DD 风格（结尾使用中文句号以与前两行大字对齐）
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yy} · ${mm} · ${dd}。`;
}

function firstSentence(preview: string): string {
  if (!preview) return "";
  const cleaned = preview
    .replace(/```[\s\S]*?\n/g, "")
    .replace(/```/g, "")
    .replace(/^#+\s*/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .trim();
  // 在第一个 。 或 \n\n 之前截断
  const m = cleaned.match(/^([^\n。.!?]+[。.!?])/);
  return (m ? m[1] : cleaned).slice(0, 110);
}

function estimateReadingTime(text: string): number {
  // 中文字符按 1 字符 / 拉丁单词按 5 字符 估算，再按 ~340 字符/min
  if (!text) return 1;
  return Math.max(1, Math.round(text.length / 340));
}

export default function Journal() {
  const [reports, setReports] = useState<ReportPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  // mask reveal 控制
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [revealed, setRevealed] = useState(false);

  // 首次进入视口触发 reveal（不重置）
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    // 已经在视口（首屏直接打开 anchor=#journal）
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.85) {
      setRevealed(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setRevealed(true);
          io.disconnect();
        }
      },
      { threshold: 0.18 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null); // Clear error on retry
    fetchReports(60)
      .then((res) => {
        if (cancelled) return;
        setReports(res.data ?? []);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(String(err?.message ?? err));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [retryKey]); // Add retryKey to dependencies

  const todayStr = useMemo(() => formatDateLong(new Date()), []);
  const featuredReports = useMemo(() => reports.slice(0, 6), [reports]);
  const archiveReports = useMemo(() => reports.slice(6), [reports]);
  const visibleArchiveReports = useMemo(
    () => (expanded ? archiveReports : archiveReports.slice(0, 12)),
    [archiveReports, expanded],
  );

  return (
    <section id="journal" className="relative bg-bg pt-32 pb-40" data-halo>
      <div className="max-w-terminal mx-auto px-8 lg:px-16">
        <ScrollBeam />
      </div>

      {/* ── eyebrow ──────────────────────────────────────── */}
      <div className="max-w-terminal mx-auto px-8 lg:px-16" ref={sentinelRef}>
        <div className="flex items-end justify-between">
          <span className="eyebrow flex items-center gap-3">
            <span className="font-mono text-xs text-accent tabular-nums">
              05
            </span>
            <span className="rule-accent" />
            【今天】
          </span>
          <span className="eyebrow text-ink-3 italic">
            研报列表
          </span>
        </div>

        {/* ── 大字序列 mask reveal ─────────────────────────── */}
        <div className="mt-16">
          {HERO_LINES.map((text, i) => (
            <MaskLine
              key={i}
              text={text}
              revealed={revealed}
              delay={i * 0.18}
              tone={i === HERO_LINES.length - 1 ? "shimmer" : "ink"}
            />
          ))}
          <MaskLine
            text={todayStr}
            revealed={revealed}
            delay={HERO_LINES.length * 0.18}
            tone="shimmer"
            italic
          />
        </div>

        {/* ── 副段落（editorial 引言） ─────────────────────── */}
        <p
          className="mt-12 max-w-prose font-serif text-base leading-[1.85] text-ink-2 transition-all duration-700"
          style={{
            transform: revealed ? "translateY(0)" : "translateY(20px)",
            opacity: revealed ? 1 : 0,
            transitionDelay: `${HERO_LINES.length * 0.18 + 0.45}s`,
          }}
        >
          不是套话式的摘要，而是每日收盘后生成的一份中文研报。
        </p>
      </div>

      {/* ── 列表 ─────────────────────────────────────────── */}
      <div className="max-w-terminal mx-auto mt-24 px-8 lg:px-16">
        <div className="flex items-end justify-between gap-6 border-b border-rule pb-3">
          <span className="eyebrow text-ink-3">
            <span className="font-mono mr-3 tabular-nums">{reports.length}</span>
            篇待阅
          </span>
          <span className="eyebrow text-ink-3 italic shrink-0">
            日期 · 代码 · 名称 · 阅读时长
          </span>
        </div>

        {loading && (
          <div className="border-b border-rule py-12 text-center font-mono text-xs text-ink-3">
            研报生成中…
          </div>
        )}

        {!loading && error && (
          <div className="border-b border-rule py-12 text-center font-mono text-xs text-ink-3">
            —— 研报暂时未能拉取 ——{" "}
            <span className="italic">{error}</span>
            <button
              onClick={() => setRetryKey((prev) => prev + 1)}
              className="ml-2 px-3 py-1 rounded bg-accent text-white text-base"
            >
              重试
            </button>
          </div>
        )}

        {!loading && !error && reports.length === 0 && (
          <div className="border-b border-rule py-12 text-center font-mono text-xs text-ink-3">
            —— 今日尚无新研报 ——
          </div>
        )}

        {!loading && !error && reports.length > 0 && (
          <>
            <div className="border-b border-rule py-5">
              <div className="flex items-center justify-between gap-4">
                <span className="eyebrow text-ink-3">今日重点</span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-ink-3">
                  优先阅读 {featuredReports.length} 篇
                </span>
              </div>
            </div>

            {featuredReports.map((r, i) => (
              <ReportLink key={`${r.code}-${r.report_date}-${i}`} report={r} index={i} featured />
            ))}

            {archiveReports.length > 0 && (
              <>
                <div className="border-b border-rule py-5">
                  <div className="flex items-center justify-between gap-4">
                    <span className="eyebrow text-ink-3">其余研报</span>
                    <button
                      type="button"
                      onClick={() => setExpanded((v) => !v)}
                      className="font-mono text-[10px] uppercase tracking-widest text-ink-3 transition-colors hover:text-accent"
                    >
                      {expanded ? "收起" : `展开更多 · 剩余 ${archiveReports.length}`}
                    </button>
                  </div>
                </div>

                {visibleArchiveReports.map((r, i) => (
                  <ReportLink
                    key={`${r.code}-${r.report_date}-${i + featuredReports.length}`}
                    report={r}
                    index={i + featuredReports.length}
                  />
                ))}
              </>
            )}
          </>
        )}
      </div>

      {/* ── 收尾 ─────────────────────────────────────────── */}
      <div className="max-w-terminal mx-auto mt-32 px-8 lg:px-16">
        <div className="flex flex-col gap-3 border-t border-rule pt-8 md:flex-row md:items-center md:justify-between">
          <span className="eyebrow text-ink-3">
            课程项目作品 —— <em className="italic">仅供参考，不构成投资建议。</em>
          </span>
          <span className="eyebrow text-ink-3">
            每日收盘后生成 · 沪深三百 · {new Date().getFullYear()}
          </span>
        </div>
      </div>
    </section>
  );
}

// ════════════════════════════════════════════════════════════
// MaskLine —— 单行从下方"窗帘抬起"的大字
// ════════════════════════════════════════════════════════════
function MaskLine({
  text,
  revealed,
  delay,
  tone = "ink",
  italic = false,
}: {
  text: string;
  revealed: boolean;
  delay: number;
  tone?: "ink" | "shimmer" | "ink-mute";
  italic?: boolean;
}) {
  const toneClass =
    tone === "shimmer"
      ? "text-shimmer"
      : tone === "ink-mute"
        ? "text-ink/60"
        : "text-ink";
  return (
    <div className="overflow-hidden leading-[0.92]">
      <h2
        className={[
          "font-display text-4xl md:text-5xl lg:text-6xl",
          "leading-[0.92] tracking-[-0.04em] text-balance",
          "drop-shadow-[0_2px_30px_rgba(0,0,0,0.35)]",
          italic ? "italic" : "",
          toneClass,
        ].join(" ")}
        style={{
          transform: revealed ? "translate3d(0,0,0)" : "translate3d(0,110%,0)",
          transition: `transform 1.05s cubic-bezier(0.16,1,0.3,1) ${delay}s`,
          willChange: "transform",
        }}
      >
        {text}
      </h2>
    </div>
  );
}

// ════════════════════════════════════════════════════════════
// ReportLink —— 一行 editorial 报告链接
// ════════════════════════════════════════════════════════════
function ReportLink({
  report,
  index,
  featured = false,
}: {
  report: ReportPreview;
  index: number;
  featured?: boolean;
}) {
  const sentence = useMemo(() => firstSentence(report.preview), [report.preview]);
  const rt = useMemo(() => estimateReadingTime(report.preview), [report.preview]);

  return (
    <a
      href={`#detail`}
      onClick={() => {
        // 跳转到 StockDetail 前，先把这只票放到 watchlist[0]
        try {
          const raw = localStorage.getItem("alphapulse:watchlist");
          const list = raw ? JSON.parse(raw) : [];
          const filtered = Array.isArray(list)
            ? list.filter((x: { code?: string }) => x?.code !== report.code)
            : [];
          const next = [
            { code: report.code, name: report.name },
            ...filtered,
          ].slice(0, 12);
          localStorage.setItem("alphapulse:watchlist", JSON.stringify(next));
          // 触发 StockDetail 监听的 storage 事件（同 tab 不 fire，手动派一个）
          window.dispatchEvent(
            new StorageEvent("storage", {
              key: "alphapulse:watchlist",
              newValue: JSON.stringify(next),
            }),
          );
        } catch {
          /* ignore */
        }
      }}
      className="group relative grid grid-cols-12 items-baseline gap-4 border-b border-rule py-6 transition-all hover:pl-6"
    >
      {/* 左侧 accent 鬓痕 */}
      <span
        aria-hidden
        className="pointer-events-none absolute left-0 top-1/2 h-7 w-px origin-top -translate-y-1/2 scale-y-0 bg-accent transition-transform duration-300 group-hover:scale-y-100"
      />

      {/* 序号 */}
      <span className="col-span-1 font-mono text-[10px] text-ink-3 tabular-nums">
        {String(index + 1).padStart(2, "0")}
      </span>

      {/* 日期 */}
      <span className="col-span-2 font-mono text-xs text-ink-3 tabular-nums">
        {report.report_date}
      </span>

      {/* 代码 + 股票名 */}
      <span className="col-span-3 flex flex-col">
        <span className="font-mono text-xs text-accent tabular-nums">
          {report.code}
        </span>
        <span className={`leading-tight transition-colors group-hover:text-accent ${featured ? "font-display text-[22px] text-ink" : "font-display text-lg text-ink"}`}>
          {report.name}
        </span>
      </span>

      {/* preview 第一句 */}
      <span className={`col-span-5 font-serif text-ink-2 line-clamp-2 ${featured ? "text-base leading-[1.75]" : "text-sm leading-[1.6]"}`}>
        {sentence || (
          <span className="italic text-ink-3">— 暂无预览 —</span>
        )}
      </span>

      {/* reading time + 跳箭头 */}
      <span className="col-span-1 flex items-baseline justify-end gap-2">
        <span className="font-mono text-[10px] text-ink-3 tabular-nums">
          {rt} min
        </span>
        <span className="font-mono text-base text-ink-3 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-accent">
          →
        </span>
      </span>
    </a>
  );
}
