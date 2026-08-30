/**
 * ScrollBeam —— 滚动驱动的渐变 light beam 分隔线
 *
 * 与普通 <hr> 的区别：
 *   - 左侧一根 ~120px 的 accent → ink-3 → transparent 渐变线
 *   - 右侧延伸到容器右边缘的 1px rule
 *   - 渐变线长度随滚动进度从 0 → full
 *   - 进入视口才开始延伸，过中央后锁定（不重置）
 */
import { useEffect, useRef, useState } from "react";

export default function ScrollBeam() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const compute = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      // 元素从底部进入到中央：0 → 1
      const center = r.top + r.height / 2;
      const startY = vh;
      const endY = vh * 0.4;
      const raw = (startY - center) / (startY - endY);
      const t = Math.min(1, Math.max(0, raw));
      setProgress((prev) => (t > prev ? t : prev));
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
  }, []);

  return (
    <div ref={ref} className="relative my-12 h-px w-full">
      {/* base rule —— 始终在的暗灰底线 */}
      <span
        aria-hidden
        className="absolute inset-0 bg-rule"
        style={{ opacity: 0.6 }}
      />
      {/* accent beam —— 渐变 + 随滚动延伸 */}
      <span
        aria-hidden
        className="absolute top-0 left-0 h-px"
        style={{
          width: `${Math.min(100, progress * 120)}%`,
          maxWidth: "180px",
          background:
            "linear-gradient(90deg, var(--accent) 0%, color-mix(in oklab, var(--accent) 40%, transparent) 70%, transparent 100%)",
          transition: "width 0.4s cubic-bezier(0.16,1,0.3,1)",
        }}
      />
      {/* 远端 dot —— 像电影时间轴的播放头 */}
      <span
        aria-hidden
        className="absolute top-1/2 -translate-y-1/2 h-1 w-1 rounded-full bg-accent"
        style={{
          left: `min(${progress * 120}%, 180px)`,
          opacity: progress > 0.05 ? 1 : 0,
          transition: "left 0.4s cubic-bezier(0.16,1,0.3,1), opacity 0.3s ease",
        }}
      />
    </div>
  );
}
