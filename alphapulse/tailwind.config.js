/** @type {import('tailwindcss').Config} */
// AlphaPulse 设计 Token —— Bloomberg 单色派
// 规则：所有色值/字号必须走 token，禁止任意 hex / 任意尺寸。
// 详见 docs/UI改造计划.md 第一节。

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    // 锁定字号 scale —— 编辑级排版专用，禁止任意 hex/尺寸
    // 档次说明：xs~2xl 用于正文/元数据；4xl~7xl 为 editorial 大字层级
    //   4xl(56) → SectionHeading mobile
    //   5xl(68) → SectionHeading desktop（HANDOFF §2.1）
    //   6xl(80) → Hero H1/H2、Predict 大字 desktop
    //   7xl(96) → Hero H1 xl 断点
    fontSize: {
      xs:   ["11px", { lineHeight: "1.4", letterSpacing: "0.04em" }],
      sm:   ["13px", { lineHeight: "1.5" }],
      base: ["15px", { lineHeight: "1.65" }],
      lg:   ["18px", { lineHeight: "1.5" }],
      xl:   ["24px", { lineHeight: "1.3", letterSpacing: "-0.01em" }],
      "2xl":["36px", { lineHeight: "1.15", letterSpacing: "-0.02em" }],
      "4xl":["56px", { lineHeight: "1.05", letterSpacing: "-0.025em" }],
      "5xl":["68px", { lineHeight: "1.00", letterSpacing: "-0.028em" }],
      "6xl":["80px", { lineHeight: "0.98", letterSpacing: "-0.032em" }],
      "7xl":["96px", { lineHeight: "0.95", letterSpacing: "-0.035em" }],
    },
    extend: {
      fontFamily: {
        sans:    ["Inter", "system-ui", "sans-serif"],
        display: ["'Space Grotesk'", "Inter", "system-ui", "sans-serif"],
        mono:    ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
      colors: {
        // 8 色 token —— 禁止超出这张表
        bg:        "var(--bg)",
        "bg-2":    "var(--bg-2)",
        ink:       "var(--ink)",
        "ink-2":   "var(--ink-2)",
        "ink-3":   "var(--ink-3)",
        rule:      "var(--rule)",
        accent:    "var(--accent)",
        "accent-d":"var(--accent-d)",
        up:        "var(--up)",
        down:      "var(--down)",
        flat:      "var(--flat)",
        "hero-cool": "var(--hero-cool)",
      },
      maxWidth: {
        prose:  "65ch",
        terminal: "1440px",
      },
      animation: {
        "fade-up": "fade-up 0.8s cubic-bezier(0.16, 1, 0.3, 1) both",
        "fade-in": "fade-in 0.8s ease-out both",
        marquee:   "marquee 32s linear infinite",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(20px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        marquee: {
          "0%":   { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
      },
    },
  },
  plugins: [],
};
