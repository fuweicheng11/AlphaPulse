/**
 * CinemaHeading —— 电影感大字标题
 *
 * 互动栈（每一项都可单独开关）：
 *   1. 字符级 stagger 入场（首次进入视口）
 *   2. 滚动驱动逐字 mask reveal（亮度跟随 scroll 进度）
 *   3. 多层视差对位（每行可独立 speed）
 *   4. 磁吸鼠标光斑（暖琥珀径向渐变跟手指走）
 *   5. accent 词蚀刻下划线（鼠标 hover 时翻转方向）
 *
 * 灵感：
 *   - Apple Keynote 字幕亮起
 *   - Linear / Rauno.me 滚动节奏
 *   - Framer Marketplace - Motion Text Reveal
 *   - Cuberto magnetic cursor
 *
 * 全部 raw React + CSS，0 KB 依赖增量。
 */
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";

export interface CinemaLine {
  /** 这一行的文字内容 */
  text: string;
  /** 滚动视差速度，正值往下推，负值往上推；默认 0 不视差 */
  parallax?: number;
  /** italic 包整行（Apple Keynote 风） */
  italic?: boolean;
  /** 这一行整体着色：ink (默认) / ink-mute / accent / shimmer */
  tone?: "ink" | "ink-mute" | "accent" | "shimmer";
  /** 末尾加蚀刻下划线 */
  underline?: boolean;
}

export interface CinemaHeadingProps {
  lines: CinemaLine[];
  /** 顶部 eyebrow（小标签） */
  eyebrow?: string;
  /** eyebrow 后小数字 "01" */
  indexLabel?: string;
  /** 右上角小提示（如日期），可传 ReactNode 以包含 kbd 等元素 */
  hint?: React.ReactNode;
  /** 副段落（标题下方一段静止文字，可含 italic 嵌入） */
  paragraph?: React.ReactNode;
  /** 滚动 reveal 强度，0~1，默认 0.6 (越大文字越早全亮) */
  revealStrength?: number;
  /** 所有 lines 横排一行（不换行） */
  inline?: boolean;
  className?: string;
}

export default function CinemaHeading({
  lines,
  eyebrow,
  indexLabel,
  hint,
  paragraph,
  revealStrength = 0.55,
  inline = false,
  className = "",
}: CinemaHeadingProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [entered, setEntered] = useState(false);
  const [mouse, setMouse] = useState<{ x: number; y: number } | null>(null);
  const reduce = usePrefersReducedMotion();

  // 进入视口时触发 stagger 入场（首屏直接显示也算 entered）
  useEffect(() => {
    const el = rootRef.current;
    if (!el || reduce) {
      setEntered(true);
      return;
    }
    // 元素在首屏：直接 entered
    const initial = el.getBoundingClientRect();
    if (initial.top < window.innerHeight * 0.9) {
      setEntered(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setEntered(true);
          io.disconnect();
        }
      },
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduce]);

  // 滚动进度（标题区域相对于视口的 0~1 进度）
  useEffect(() => {
    if (reduce) {
      setScrollProgress(1);
      return;
    }
    const el = rootRef.current;
    if (!el) return;
    let raf = 0;
    const compute = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      // 元素中心到视口中心的归一化距离（0=未到 1=已过）
      const center = r.top + r.height / 2;
      const t = 1 - Math.min(1, Math.max(0, center / vh));
      setScrollProgress(t);
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(compute);
    };
    compute();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [reduce]);

  // 鼠标位置（磁吸光斑）
  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reduce) return;
    const el = rootRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setMouse({ x: e.clientX - r.left, y: e.clientY - r.top });
  };
  const onMouseLeave = () => setMouse(null);

  // 计算总字符数，用于 reveal 比例
  const totalChars = useMemo(
    () => lines.reduce((acc, l) => acc + l.text.length, 0),
    [lines],
  );

  // 每个字符按 index 给出"亮度阈值"：滚动进度跨过阈值就点亮
  const lightThreshold = (charIndexAcrossLines: number) => {
    // reveal 从 0.15 开始，到 1.0 之前完成
    const startAt = 0.15;
    const span = 1.0 - startAt - (1 - revealStrength) * 0.5;
    const localPos = charIndexAcrossLines / Math.max(1, totalChars);
    return startAt + localPos * span;
  };

  return (
    <div
      ref={rootRef}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      className={`relative ${className}`}
    >
      {/* ── 磁吸光斑（极淡 accent 径向渐变） ── */}
      {mouse && !reduce && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0 opacity-100 transition-opacity duration-300"
          style={{
            background: `radial-gradient(160px circle at ${mouse.x}px ${mouse.y}px, color-mix(in oklab, var(--accent) 14%, transparent) 0%, transparent 70%)`,
          }}
        />
      )}

      {/* ── 顶部 eyebrow 行 ── */}
      {(eyebrow || indexLabel || hint) && (
        <div className="relative z-10 mb-10 flex items-center justify-between">
          <span className="eyebrow flex items-center gap-3">
            {indexLabel && (
              <span className="font-mono text-xs text-accent tabular-nums">
                {indexLabel}
              </span>
            )}
            {eyebrow && (
              <>
                <span className="rule-accent" />
                {eyebrow}
              </>
            )}
          </span>
          {hint && (
            <span className="eyebrow text-ink-3 italic">{hint}</span>
          )}
        </div>
      )}

      {/* ── 大字标题（每行独立视差 + 逐字 reveal） ── */}
      <div className={`relative z-10 ${inline ? "flex flex-wrap items-baseline gap-x-2 gap-y-1" : ""}`}>
        {(() => {
          let runningCharIndex = 0;
          return lines.map((line, lineIdx) => {
            const transformY = reduce || inline
              ? 0
              : (line.parallax ?? 0) * scrollProgress * 80;
            const lineEl = (
              <CinemaLine
                key={lineIdx}
                line={line}
                startIndex={runningCharIndex}
                lightThreshold={lightThreshold}
                scrollProgress={scrollProgress}
                entered={entered}
                reduce={reduce}
                inline={inline}
              />
            );
            runningCharIndex += line.text.length;
            return (
              <div
                key={lineIdx}
                style={{
                  transform: inline ? undefined : `translate3d(0, ${transformY}px, 0)`,
                  willChange: line.parallax && !inline ? "transform" : undefined,
                }}
              >
                {lineEl}
              </div>
            );
          });
        })()}
      </div>

      {/* ── 副段落 ── */}
      {paragraph && (
        <div className="relative z-10 mt-10 max-w-prose text-base text-ink-2 leading-[1.75]">
          {paragraph}
        </div>
      )}
    </div>
  );
}

// ─── 单行（含 underline + tone + 字符 stagger） ───────────
function CinemaLine({
  line,
  startIndex,
  lightThreshold,
  scrollProgress,
  entered,
  reduce,
  inline,
}: {
  line: CinemaLine;
  startIndex: number;
  lightThreshold: (globalIndex: number) => number;
  scrollProgress: number;
  entered: boolean;
  reduce: boolean;
  inline: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const chars = useMemo(() => Array.from(line.text), [line.text]);

  // 每个字符的颜色 / opacity 依据：
  //   - stagger 入场（entered = true 之后按字符 index 延迟 fade）
  //   - 滚动 reveal（暗→亮 mix）
  const baseToneClass =
    line.tone === "ink-mute"
      ? "text-ink/60"
      : line.tone === "accent"
        ? "text-accent"
        : line.tone === "shimmer"
          ? "text-shimmer"
          : "text-ink";

  return (
    <h2
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={[
        "font-display text-4xl md:text-5xl lg:text-6xl",
        "leading-[0.95] tracking-[-0.03em] text-left",
        "drop-shadow-[0_2px_30px_rgba(0,0,0,0.35)]",
        inline ? "inline mr-3" : "block",
        line.italic ? "italic" : "",
        baseToneClass,
        line.underline ? "relative" : "",
      ].join(" ")}
    >
      {chars.map((ch, i) => {
        const globalIndex = startIndex + i;
        const isSpace = ch === " ";

        // stagger 入场（首次进入视口）
        const enterDelay = entered ? globalIndex * 0.018 : 0;
        const enterStyle: CSSProperties = {
          display: "inline-block",
          transform:
            entered || reduce ? "translate3d(0,0,0)" : "translate3d(0,16px,0)",
          opacity: entered || reduce ? undefined : 0,
          transition: reduce
            ? "none"
            : `transform 0.7s cubic-bezier(0.16,1,0.3,1) ${enterDelay}s, opacity 0.55s ease ${enterDelay}s, color 0.45s ease`,
        };

        // 滚动 reveal 已禁用（scroll-snap 模式下 scrollProgress 恒为 0，会导致颜色永久变暗）
        // 保留入场动画，颜色直接用 tone 本身

        if (isSpace) {
          return (
            <span key={i} style={enterStyle}>
              &nbsp;
            </span>
          );
        }
        return (
          <span key={i} style={enterStyle}>
            {ch}
          </span>
        );
      })}

      {/* 蚀刻下划线（only line.underline 时） */}
      {line.underline && (
        <span
          aria-hidden
          className="absolute -bottom-2 left-0 h-px bg-accent"
          style={{
            width: `${
              hovered
                ? 100
                : Math.min(100, Math.max(0, (scrollProgress - 0.4) * 250))
            }%`,
            transformOrigin: hovered ? "right" : "left",
            transition:
              "width 0.7s cubic-bezier(0.16,1,0.3,1), transform-origin 0.0s",
          }}
        />
      )}
    </h2>
  );
}

// ─── prefers-reduced-motion ───────────────────────────────
function usePrefersReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useLayoutEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(m.matches);
    const onChange = () => setReduce(m.matches);
    m.addEventListener?.("change", onChange);
    return () => m.removeEventListener?.("change", onChange);
  }, []);
  return reduce;
}
