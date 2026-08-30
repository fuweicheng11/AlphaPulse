/**
 * Sparkline —— 极简折线 + 滚动驱动描线 + hover 重播 + tooltip
 *
 * 互动栈：
 *   1. 滚动进度连续控制：行从视口下边缘 → 中央 时 stroke 进度 0% → 100%；
 *      行滚出视口顶部 不重置（"书签锁定"）。
 *   2. hover 重播：鼠标进入时立即 0 → 100% 0.6s，离开后保持。
 *   3. 鼠标悬浮 sparkline：显示 tooltip（X 坐标对应那天的 close + 日期）。
 *
 * 用 raw SVG + IntersectionObserver + getBoundingClientRect，不依赖 echarts。
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";

interface SparklineProps {
  values: number[];
  /** 可选：每个点对应的日期（YYYY-MM-DD），用于 tooltip。长度需与 values 相同 */
  dates?: string[];
  width?: number;
  height?: number;
  trend?: "up" | "down" | "flat" | null;
  className?: string;
  /** 颜色（默认 currentColor，由父级 text-* 控制） */
  stroke?: string;
}

export default function Sparkline({
  values,
  dates,
  width = 96,
  height = 28,
  trend = null,
  className = "",
  stroke = "currentColor",
}: SparklineProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);

  const [scrollProgress, setScrollProgress] = useState(0);
  const [pathLength, setPathLength] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  // ── 1. 计算 path / points ─────────────────────────────
  const { d, points, hasData } = useMemo(() => {
    if (!values || values.length < 2) {
      return { d: "", points: [] as Array<[number, number]>, hasData: false };
    }
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const pad = 2;
    const stepX = (width - pad * 2) / (values.length - 1);
    const pts = values.map((v, i) => {
      const x = pad + i * stepX;
      const y = pad + (height - pad * 2) * (1 - (v - min) / range);
      return [x, y] as [number, number];
    });
    const path =
      "M " +
      pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(" L ");
    return { d: path, points: pts, hasData: true };
  }, [values, width, height]);

  // ── 2. 测路径长度 ───────────────────────────────────
  useEffect(() => {
    if (!hasData || !pathRef.current) return;
    setPathLength(pathRef.current.getTotalLength());
  }, [hasData, d]);

  // ── 3. 滚动进度（行从视口底→中央 = 0→1，过中央保持 1） ─
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    let raf = 0;
    const compute = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      // 中心到视口底部的距离 normalize：1 当 sparkline 中心在视口底部，0 当在视口顶部
      const center = r.top + r.height / 2;
      // 让从视口底部到视口中央这段映射为 0→1
      const startY = vh; // 起点（视口底部）
      const endY = vh * 0.5; // 终点（视口中央）
      const raw = (startY - center) / (startY - endY);
      const t = Math.min(1, Math.max(0, raw));
      // 锁定：一旦过中央，记最大值不回退
      setScrollProgress((prev) => (t > prev ? t : prev));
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
  }, [hasData]);

  // hover 时强制 100%（不影响 scrollProgress 状态）
  const drawProgress = hovered ? 1 : scrollProgress;
  const dashOffset = pathLength * (1 - drawProgress);

  // ── 4. 鼠标 X 坐标对应索引（tooltip） ─────────────────
  const onMouseMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (!hasData) return;
      const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
      const x = e.clientX - r.left;
      const ratio = Math.min(1, Math.max(0, x / r.width));
      const idx = Math.round(ratio * (values.length - 1));
      setHoverIndex(idx);
    },
    [hasData, values.length],
  );

  const onMouseEnter = () => setHovered(true);
  const onMouseLeave = () => {
    setHovered(false);
    setHoverIndex(null);
  };

  const trendColor =
    trend === "up"
      ? "var(--up)"
      : trend === "down"
        ? "var(--down)"
        : "var(--flat)";
  const trendSymbol =
    trend === "up" ? "▲" : trend === "down" ? "▼" : "—";

  // 鼠标悬浮点的坐标
  const hoverPoint =
    hoverIndex !== null && hoverIndex >= 0 && hoverIndex < points.length
      ? points[hoverIndex]
      : null;

  return (
    <span
      className={`relative inline-flex items-center gap-2 ${className}`}
      aria-hidden
    >
      <svg
        ref={svgRef}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible"
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        onMouseMove={onMouseMove}
      >
        {hasData ? (
          <>
            <path
              ref={pathRef}
              d={d}
              fill="none"
              stroke={stroke}
              strokeWidth={1.25}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={
                {
                  strokeDasharray: pathLength || 1,
                  strokeDashoffset: dashOffset,
                  transition: hovered
                    ? "stroke-dashoffset 0.6s cubic-bezier(0.16,1,0.3,1), stroke 0.2s ease"
                    : "stroke-dashoffset 0.18s linear",
                } as CSSProperties
              }
            />

            {/* 终点小点 */}
            {points.length > 0 && (
              <circle
                cx={points[points.length - 1][0]}
                cy={points[points.length - 1][1]}
                r={2}
                fill={trendColor}
                style={{
                  opacity: drawProgress > 0.95 ? 1 : 0,
                  transition: "opacity 0.4s ease",
                }}
              />
            )}

            {/* hover 时 vertical guide + 点 */}
            {hoverPoint && (
              <>
                <line
                  x1={hoverPoint[0]}
                  y1={0}
                  x2={hoverPoint[0]}
                  y2={height}
                  stroke="var(--accent)"
                  strokeWidth={0.5}
                  opacity={0.5}
                />
                <circle
                  cx={hoverPoint[0]}
                  cy={hoverPoint[1]}
                  r={3}
                  fill="var(--accent)"
                  stroke="var(--bg)"
                  strokeWidth={1}
                />
              </>
            )}
          </>
        ) : (
          <line
            x1={2}
            y1={height / 2}
            x2={width - 2}
            y2={height / 2}
            stroke="var(--rule)"
            strokeWidth={1}
            strokeDasharray="2 3"
          />
        )}
      </svg>

      <span
        className="font-mono text-[10px]"
        style={{ color: trendColor }}
      >
        {trendSymbol}
      </span>

      {/* Tooltip —— 浮在 sparkline 上方 */}
      {hovered && hoverIndex !== null && values[hoverIndex] !== undefined && (
        <span
          className="absolute -top-9 right-0 z-30 whitespace-nowrap border border-rule bg-bg/95 px-2 py-1 font-mono text-[10px] text-ink"
          style={{ backdropFilter: "blur(8px)" }}
        >
          {dates?.[hoverIndex] ?? `#${hoverIndex + 1}`}{" "}
          <span className="text-accent">¥{values[hoverIndex].toFixed(2)}</span>
        </span>
      )}
    </span>
  );
}
