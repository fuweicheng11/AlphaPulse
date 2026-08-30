/**
 * CommandPalette —— ⌘K 全局搜索（Linear / Raycast 风）
 *
 * 互动栈：
 *   - 监听全局 ⌘K / Ctrl+K / "/" 弹出
 *   - 弹出时背景 fade-in + 面板 scale 0.96→1
 *   - 分三段：Recent / Holdings / All HS300
 *   - 键盘 ↑↓ 跨段跳，Enter 选中，Esc 关闭
 *   - 输入命中字符 accent 色 highlight
 *   - localStorage 记最近 5 条搜索
 *
 * 接 /api/v1/stock/search 模糊匹配。
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { fetchStockSearch } from "@/api/client";
import type { StockSearchItem } from "@/types/api";

const STORAGE_KEY = "alphapulse:recent-search";
const MAX_RECENT = 5;

interface Props {
  /** 当前 watchlist 的股票 list（用于 Holdings 段） */
  holdings: StockSearchItem[];
  /** 选中一只票时回调（用于跳转 / 添加自选 / 切换详情） */
  onPick: (stock: StockSearchItem) => void;
  /** 外部强制打开（也支持 ⌘K 自动监听） */
  externalOpen?: boolean;
  onClose?: () => void;
}

interface Section {
  key: string;
  label: string;
  hint?: string;
  items: StockSearchItem[];
}

export default function CommandPalette({
  holdings,
  onPick,
  externalOpen,
  onClose,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<StockSearchItem[]>([]);
  const [recent, setRecent] = useState<StockSearchItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  // ── 受控开/关 ───────────────────────────────────
  useEffect(() => {
    if (externalOpen !== undefined) setOpen(externalOpen);
  }, [externalOpen]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
    onClose?.();
  }, [onClose]);

  // ── 全局快捷键 ⌘K / Ctrl+K / "/" ─────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const isCmdK =
        (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
      const isSlash =
        e.key === "/" &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement);
      if (isCmdK || isSlash) {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  // ── 打开时聚焦输入 ──────────────────────────────
  useEffect(() => {
    if (open) {
      // 等动画进入
      const t = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(t);
    }
  }, [open]);

  // ── 读 localStorage recent ─────────────────────
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setRecent(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, [open]);

  // ── 搜索（防抖 180ms） ────────────────────────
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }
    const handle = setTimeout(async () => {
      try {
        const res = await fetchStockSearch(q);
        setResults(res.data || []);
      } catch {
        setResults([]);
      }
    }, 180);
    return () => clearTimeout(handle);
  }, [query]);

  // ── 分段组织 items ────────────────────────────
  const sections = useMemo<Section[]>(() => {
    const q = query.trim();
    if (!q) {
      // 无输入：显示 Recent + Holdings + 沪深 300 提示
      return [
        ...(recent.length
          ? [
              {
                key: "recent",
                label: "最近查看",
                hint: "上次看过",
                items: recent,
              },
            ]
          : []),
        ...(holdings.length
          ? [
              {
                key: "holdings",
                label: "自选股",
                hint: "你的自选",
                items: holdings,
              },
            ]
          : []),
      ];
    }
    // 有输入：分 Holdings 命中 / 其它
    const lowered = q.toLowerCase();
    const holdingsHit = holdings.filter(
      (h) =>
        h.code.toLowerCase().includes(lowered) ||
        h.name.toLowerCase().includes(lowered),
    );
    const others = results.filter(
      (r) => !holdings.find((h) => h.code === r.code),
    );
    return [
      ...(holdingsHit.length
        ? [
            {
              key: "holdings",
              label: "自选股",
              hint: "你的自选命中",
              items: holdingsHit,
            },
          ]
        : []),
      {
        key: "hs300",
        label: "HS300",
        hint: `${others.length} 个匹配结果`,
        items: others,
      },
    ];
  }, [query, recent, holdings, results]);

  // 扁平化用于键盘 ↑↓
  const flat = useMemo(
    () => sections.flatMap((s) => s.items.map((i) => ({ section: s.key, item: i }))),
    [sections],
  );

  // ── 键盘 ↑↓ + Enter ────────────────────────────
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => Math.min(flat.length - 1, i + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === "Enter" && flat[activeIndex]) {
        e.preventDefault();
        handlePick(flat[activeIndex].item);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, flat, activeIndex]);

  // 锁滚动
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // 滚动让 active item 进视口
  useEffect(() => {
    const el = listRef.current?.querySelector(
      `[data-cmdk-index="${activeIndex}"]`,
    ) as HTMLElement | null;
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  // 选中
  function handlePick(stock: StockSearchItem) {
    // 更新 recent
    setRecent((prev) => {
      const filtered = prev.filter((p) => p.code !== stock.code);
      const next = [stock, ...filtered].slice(0, MAX_RECENT);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
    onPick(stock);
    close();
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex items-start justify-center"
      onClick={close}
    >
      {/* backdrop */}
      <div
        aria-hidden
        className="absolute inset-0 bg-bg/70 backdrop-blur-xl animate-fade-in"
      />

      {/* 面板 */}
      <div
        className="relative mt-[12vh] w-full max-w-2xl mx-6 border border-rule bg-bg/90 backdrop-blur-2xl"
        style={{
          animation: "cmdkPanel 0.34s cubic-bezier(0.16,1,0.3,1) both",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 输入区 */}
        <div className="flex items-center gap-4 border-b border-rule px-6 py-5">
          <span className="font-mono text-xs text-accent tabular-nums shrink-0">
            ⌘K
          </span>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="搜索沪深 300 — 600519, 茅台, 五粮液 ..."
            className="min-w-0 flex-1 bg-transparent font-display text-xl md:text-2xl text-ink placeholder:text-ink-3 outline-none tracking-[-0.02em] truncate"
          />
          <span className="eyebrow text-ink-3 shrink-0">esc</span>
        </div>

        {/* 结果区 */}
        <div ref={listRef} className="max-h-[60vh] overflow-y-auto py-4">
          {flat.length === 0 ? (
            <EmptyHint hasQuery={query.trim().length > 0} />
          ) : (
            sections.map((s) => (
              <SectionBlock
                key={s.key}
                section={s}
                allFlat={flat}
                activeIndex={activeIndex}
                query={query}
                onPick={handlePick}
                onHover={(idx) => setActiveIndex(idx)}
              />
            ))
          )}
        </div>

        {/* footer 提示 */}
        <div className="flex items-center justify-between gap-4 border-t border-rule px-6 py-3 text-[10px] font-mono uppercase tracking-wider text-ink-3">
          <span>↑↓ 导航</span>
          <span>↵ 选择</span>
          <span>esc 关闭</span>
        </div>
      </div>

      <style>{`
        @keyframes cmdkPanel {
          0% { opacity: 0; transform: scale(0.96) translateY(-8px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </div>
  );
}

// ─── Section ────────────────────────────────────────
function SectionBlock({
  section,
  allFlat,
  activeIndex,
  query,
  onPick,
  onHover,
}: {
  section: Section;
  allFlat: { section: string; item: StockSearchItem }[];
  activeIndex: number;
  query: string;
  onPick: (s: StockSearchItem) => void;
  onHover: (idx: number) => void;
}) {
  return (
    <div className="mb-2">
      <div className="flex items-center justify-between px-6 pb-2 pt-3">
        <span className="eyebrow flex items-center gap-2">
          <span className="rule-accent" />
          {section.label}
        </span>
        {section.hint && (
          <span className="eyebrow text-ink-3 italic">{section.hint}</span>
        )}
      </div>

      {section.items.slice(0, 8).map((item) => {
        const flatIdx = allFlat.findIndex(
          (f) => f.section === section.key && f.item.code === item.code,
        );
        const isActive = flatIdx === activeIndex;
        return (
          <button
            key={item.code}
            data-cmdk-index={flatIdx}
            onMouseEnter={() => onHover(flatIdx)}
            onClick={() => onPick(item)}
            className={`group relative w-full text-left px-6 py-3 transition-colors ${
              isActive ? "bg-bg-2" : "hover:bg-bg-2"
            }`}
          >
            {isActive && (
              <span
                aria-hidden
                className="absolute left-0 top-1/2 h-6 w-px -translate-y-1/2 bg-accent"
              />
            )}
            <div className="flex items-baseline justify-between gap-4">
              <span className="flex items-baseline gap-3">
                <span className="font-display text-lg text-ink">
                  {highlight(item.name, query)}
                </span>
                <span className="font-mono text-xs text-ink-3">
                  {highlight(item.code, query)}
                </span>
              </span>
              <span className="eyebrow text-ink-3">{item.exchange}</span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function EmptyHint({ hasQuery }: { hasQuery: boolean }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="font-display text-2xl text-ink">
        {hasQuery ? "没找到。" : "开始打字。"}
      </p>
      <p className="eyebrow mt-3 text-ink-3 italic">
        {hasQuery
          ? "试试代码（600519）或名称的关键字"
          : "六位代码、中文名、拼音任意一种"}
      </p>
    </div>
  );
}

/** 把 q 在 text 里出现的位置用 accent 包起来 */
function highlight(text: string, q: string): React.ReactNode {
  const lq = q.trim();
  if (!lq) return text;
  const idx = text.toLowerCase().indexOf(lq.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <span className="text-accent">{text.slice(idx, idx + lq.length)}</span>
      {text.slice(idx + lq.length)}
    </>
  );
}
