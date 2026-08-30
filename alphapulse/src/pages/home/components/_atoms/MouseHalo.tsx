/**
 * MouseHalo —— 全局磁吸光斑（暖琥珀径向渐变）
 *
 * 设计：
 *   - position: fixed 跟随鼠标，pointer-events: none
 *   - spring 缓动（不是 1:1 跟手）
 *   - mix-blend-mode: screen → 暗背景上显，浅色 modal 上自动消失
 *   - 悬浮在 a / button 上时半径缩小 + 提亮（磁吸感）
 *
 * 全站只一个实例，挂在 App.tsx 顶层。
 * Bundle 增量 0 KB。
 */
import { useEffect, useRef, useState } from "react";

const RADIUS_IDLE = 240;
const RADIUS_LOCK = 90; // hover 在 a/button 上时
const ALPHA_IDLE = 0.10;
const ALPHA_LOCK = 0.22;
const STIFFNESS = 0.18; // spring 速度（0~1，越大越紧跟）

export default function MouseHalo() {
  const ref = useRef<HTMLDivElement | null>(null);
  const targetRef = useRef({ x: -9999, y: -9999, r: RADIUS_IDLE, a: ALPHA_IDLE });
  const currentRef = useRef({ x: -9999, y: -9999, r: RADIUS_IDLE, a: 0 });
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(m.matches);
    const onMC = () => setReduce(m.matches);
    m.addEventListener?.("change", onMC);
    return () => m.removeEventListener?.("change", onMC);
  }, []);

  useEffect(() => {
    if (reduce) return;

    const onMove = (e: MouseEvent) => {
      targetRef.current.x = e.clientX;
      targetRef.current.y = e.clientY;

      // 判定鼠标是否压在 a / button / [data-halo] 上
      const el = e.target as HTMLElement | null;
      const interactive =
        !!el?.closest("a, button, [data-halo], [role='button'], .group");
      targetRef.current.r = interactive ? RADIUS_LOCK : RADIUS_IDLE;
      targetRef.current.a = interactive ? ALPHA_LOCK : ALPHA_IDLE;
    };

    const onLeave = () => {
      targetRef.current.x = -9999;
      targetRef.current.y = -9999;
      targetRef.current.a = 0;
    };

    let raf = 0;
    const tick = () => {
      const t = targetRef.current;
      const c = currentRef.current;
      c.x += (t.x - c.x) * STIFFNESS;
      c.y += (t.y - c.y) * STIFFNESS;
      c.r += (t.r - c.r) * 0.1;
      c.a += (t.a - c.a) * 0.1;
      const node = ref.current;
      if (node) {
        node.style.transform = `translate3d(${c.x - c.r}px, ${c.y - c.r}px, 0)`;
        node.style.width = `${c.r * 2}px`;
        node.style.height = `${c.r * 2}px`;
        node.style.opacity = c.a.toFixed(3);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
      cancelAnimationFrame(raf);
    };
  }, [reduce]);

  if (reduce) return null;

  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[40] rounded-full"
      style={{
        // 暖琥珀径向渐变 —— 中心浓，外缘透明
        background:
          "radial-gradient(circle, color-mix(in oklab, var(--accent) 65%, transparent) 0%, transparent 70%)",
        mixBlendMode: "screen",
        willChange: "transform, width, height, opacity",
      }}
    />
  );
}
