/**
 * Navbar — 暗色半透明，无白底 bug，无 glow
 * 规矩：
 *   - 滚动后仅加深背景透明度，不变白
 *   - 单 accent 仅用于 active link 下方一条 1px 线
 *   - 无 box-shadow / 无渐变背景
 */
import { useEffect, useState } from "react";

const NAV_LINKS = [
  { href: "#hero",        label: "概览" },
  { href: "#dashboard",   label: "大盘" },
  { href: "#watchlist",   label: "自选" },
  { href: "#detail",      label: "个股" },
  { href: "#macro",       label: "宏观" },
  { href: "#journal",     label: "研报" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("hero");

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);

      // 找到当前视口最靠上的 section
      let current = "hero";
      for (const link of NAV_LINKS) {
        const el = document.querySelector(link.href);
        if (!el) continue;
        const top = (el as HTMLElement).getBoundingClientRect().top;
        if (top <= 120) current = link.href.slice(1);
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={[
        "fixed inset-x-0 top-0 z-50 border-b transition-colors duration-300",
        scrolled
          ? "bg-bg/85 backdrop-blur-xl border-rule"
          : "bg-transparent border-transparent",
      ].join(" ")}
    >
      <nav className="mx-auto flex h-14 max-w-terminal items-center justify-between px-6 md:px-10">
        <a href="#hero" className="flex items-center gap-2 group">
          <span className="font-display text-base font-medium tracking-tight text-ink">
            AlphaPulse
          </span>
          <span className="eyebrow text-ink-3 group-hover:text-accent transition-colors">
            / 沪深 300
          </span>
        </a>

        <div className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map((link) => {
            const isActive = active === link.href.slice(1);
            return (
              <a
                key={link.href}
                href={link.href}
                className="relative px-3 py-1.5 text-xs font-mono uppercase tracking-wider text-ink-2 hover:text-ink transition-colors"
              >
                <span className={isActive ? "text-ink" : ""}>{link.label}</span>
                {isActive && (
                  <span className="absolute inset-x-3 -bottom-0.5 h-px bg-accent" />
                )}
              </a>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <a
            href="#watchlist"
            className="btn-ghost text-xs"
            style={{ paddingTop: 6, paddingBottom: 6 }}
          >
            <span>开始看盘</span>
            <span className="text-accent">→</span>
          </a>
        </div>
      </nav>
    </header>
  );
}
