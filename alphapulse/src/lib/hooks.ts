/**
 * 自定义 hooks —— 互动细节
 *
 * - useCountUp: 数字从 0 渐增到目标值（KPI 翻牌动画）
 * - useInView:  元素进入视口时返回 true（用于触发 reveal/slide-in）
 */
import { useEffect, useRef, useState } from "react";

/**
 * 数字翻牌动画
 * @param target 目标数字
 * @param duration 动画时长 ms
 * @param decimals 保留几位小数
 * @param enabled 是否启动（false 时直接显示 target）
 */
export function useCountUp(
  target: number | null,
  duration = 900,
  decimals = 0,
  enabled = true,
): string {
  const [value, setValue] = useState(target ?? 0);
  const fromRef = useRef(0);

  useEffect(() => {
    if (target === null || target === undefined || Number.isNaN(target)) {
      setValue(0);
      return;
    }
    if (!enabled) {
      setValue(target);
      return;
    }

    const from = fromRef.current;
    const to = target;
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      const v = from + (to - from) * eased;
      setValue(v);
      if (t < 1) raf = requestAnimationFrame(tick);
      else fromRef.current = to;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, enabled]);

  if (target === null || target === undefined || Number.isNaN(target)) return "—";
  return value.toFixed(decimals);
}

/**
 * IntersectionObserver hook
 * @param threshold 0~1，元素可见多少比例时触发
 * @param once 是否只触发一次
 */
export function useInView<T extends Element = HTMLDivElement>(
  threshold = 0.15,
  once = true,
): [React.RefObject<T>, boolean] {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (once) io.disconnect();
        } else if (!once) {
          setInView(false);
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, once]);

  return [ref, inView];
}

/**
 * 鼠标相对元素位置（用于磁吸 / 鼠标轨迹效果）
 */
export function useMouseInside<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onMove = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      setPos({ x: e.clientX - r.left, y: e.clientY - r.top });
    };
    const onLeave = () => setPos(null);
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return { ref, pos };
}
