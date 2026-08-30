import { useState, useEffect, useRef, useCallback } from "react";
import { fetchStockSearch, fetchStockInfo } from "@/api/client";
import type { StockSearchItem, StockInfoLatest } from "@/types/api";

interface WatchlistItem {
  code: string;
  name: string;
  exchange: string;
  price: number;
  changePercent: number;
  volume: string;
}

type Stock = WatchlistItem;

function getWatchlistCodes(): string[] {
  try {
    const raw = localStorage.getItem("alphapulse_watchlist_codes");
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function saveWatchlistCodes(codes: string[]) {
  localStorage.setItem("alphapulse_watchlist_codes", JSON.stringify(codes));
}

function formatVolume(vol: number): string {
  if (vol >= 1e8) return (vol / 1e8).toFixed(1) + "亿";
  if (vol >= 1e4) return (vol / 1e4).toFixed(1) + "万";
  return vol.toString();
}

export default function SearchWatchlist() {
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [searchResults, setSearchResults] = useState<StockSearchItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [loadingWatchlist, setLoadingWatchlist] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  // Load watchlist codes from localStorage and fetch prices
  useEffect(() => {
    const codes = getWatchlistCodes();
    if (codes.length === 0) {
      setLoadingWatchlist(false);
      return;
    }
    Promise.allSettled(
      codes.map((code) => fetchStockInfo(code))
    ).then((results) => {
      const items: WatchlistItem[] = [];
      results.forEach((r, i) => {
        if (r.status === "fulfilled" && r.value.data?.latest) {
          const info = r.value.data;
          const latest = info.latest as StockInfoLatest;
          items.push({
            code: info.basic.code,
            name: info.basic.name,
            exchange: info.basic.exchange,
            price: Number(latest.close),
            changePercent: Number(latest.pct_chg),
            volume: formatVolume(Number(latest.volume)),
          });
        }
      });
      setWatchlist(items);
      setLoadingWatchlist(false);
    });
  }, []);

  // Search with debounce
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.trim().length === 0) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetchStockSearch(query.trim());
        const filtered = (res.data ?? []).filter(
          (s) => !watchlist.find((w) => w.code === s.code)
        );
        setSearchResults(filtered.slice(0, 8));
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  const results = searchResults;

  const addStock = useCallback(
    async (item: StockSearchItem) => {
      if (watchlist.find((w) => w.code === item.code)) return;
      const codes = getWatchlistCodes();
      codes.unshift(item.code);
      saveWatchlistCodes(codes.slice(0, 12));
      // Fetch price immediately
      try {
        const res = await fetchStockInfo(item.code);
        if (res.data?.latest) {
          const latest = res.data.latest as StockInfoLatest;
          const next = [
            {
              code: res.data.basic.code,
              name: res.data.basic.name,
              exchange: res.data.basic.exchange,
              price: Number(latest.close),
              changePercent: Number(latest.pct_chg),
              volume: formatVolume(Number(latest.volume)),
            },
            ...watchlist,
          ].slice(0, 12);
          setWatchlist(next);
        }
      } catch {
        // fallback: add without price
        const next = [
          { code: item.code, name: item.name, exchange: item.exchange, price: 0, changePercent: 0, volume: "-" },
          ...watchlist,
        ].slice(0, 12);
        setWatchlist(next);
      }
      setQuery("");
      setSelectedIdx(-1);
      inputRef.current?.focus();
    },
    [watchlist]
  );

  const removeStock = useCallback(
    (code: string) => {
      const next = watchlist.filter((w) => w.code !== code);
      setWatchlist(next);
      saveWatchlistCodes(next.map((w) => w.code));
    },
    [watchlist]
  );

  const clearAll = useCallback(() => {
    setWatchlist([]);
    saveWatchlistCodes([]);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((p) => (p + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((p) => (p - 1 + results.length) % results.length);
    } else if (e.key === "Enter" && selectedIdx >= 0) {
      addStock(results[selectedIdx]);
    }
  };

  useEffect(() => {
    setSelectedIdx(-1);
  }, [query]);

  useEffect(() => {
    if (selectedIdx >= 0 && listRef.current) {
      const el = listRef.current.children[selectedIdx] as HTMLElement;
      el?.scrollIntoView({ block: "nearest" });
    }
  }, [selectedIdx]);

  return (
    <section id="market" className="relative text-white py-24 md:py-32 overflow-hidden">
      <div className="px-6 md:px-10 lg:px-14">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-12 md:mb-16">
          <div>
            <div className="flex items-center gap-2 mb-5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-[11px] font-mono-tech tracking-[0.18em] text-white/75 uppercase">
                Market · CSI 300 Live
              </span>
            </div>
            <h2 className="font-serif-display text-[44px] md:text-[64px] lg:text-[76px] leading-[0.98] tracking-[-0.03em] text-balance">
              Global markets
              <br />
              <span className="italic text-white/65">at your fingertips.</span>
            </h2>
          </div>
          <div className="max-w-sm">
            <p className="text-[14px] md:text-[15px] leading-[1.65] text-white/80">
              Track CSI 300 equities with real-time data. Search any stock by code or name, build your watchlist, and monitor price movements with AI-powered predictions.
            </p>
          </div>
        </div>

        {/* Search bar */}
        <div className="relative max-w-2xl mb-12">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
              <i className="ri-search-line text-white/65 text-lg"></i>
            </div>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setFocus(true)}
              onBlur={() => setTimeout(() => setFocus(false), 200)}
              onKeyDown={handleKeyDown}
              placeholder="Search by code or company name... (e.g. 600519, 贵州茅台)"
              className="w-full bg-white/[0.05] border border-white/10 rounded-2xl pl-12 pr-5 py-4 text-[15px] text-white/85 placeholder-white/25 outline-none transition-all focus:border-white/20 focus:ring-0"
            />
            {query.length > 0 && (
              <button
                onClick={() => {
                  setQuery("");
                  setSelectedIdx(-1);
                  setSearchResults([]);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/[0.04] transition-colors"
              >
                <i className="ri-close-line text-white/65"></i>
              </button>
            )}
          </div>

          {/* Dropdown */}
          {focus && query.length > 0 && (
            <div
              ref={listRef}
              className="absolute top-full mt-2 left-0 right-0 bg-[#141418] border border-white/10 rounded-2xl shadow-lg shadow-black/40 overflow-hidden z-50"
            >
              {searching && results.length === 0 ? (
                <div className="px-5 py-8 text-center text-[13px] text-white/65">
                  <i className="ri-loader-4-line animate-spin mr-2"></i>
                  Searching...
                </div>
              ) : results.length === 0 ? (
                <div className="px-5 py-8 text-center text-[13px] text-white/65">
                  No matching stocks found
                </div>
              ) : (
                results.map((item, idx) => (
                  <button
                    key={item.code}
                    onMouseDown={() => addStock(item)}
                    className={`w-full flex items-center gap-4 px-5 py-3.5 text-left hover:bg-white/[0.06] transition-colors ${
                      idx === selectedIdx ? "bg-white/[0.06]" : ""
                    }`}
                  >
                    <div className="w-9 h-9 flex items-center justify-center rounded-lg bg-white/15 text-white font-mono-tech text-[12px] font-semibold">
                      {item.code.slice(0, 4)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-serif-display text-[14px] font-semibold text-white/85 truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-white/65 font-mono-tech">
                        {item.code} · {item.exchange}
                      </div>
                    </div>
                    <div className="ml-auto text-[10px] text-white/65 flex items-center gap-1">
                      <i className="ri-add-circle-line"></i> Add
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Watchlist */}
        {loadingWatchlist ? (
          <div className="text-center py-16">
            <i className="ri-loader-4-line animate-spin text-2xl text-white/20"></i>
          </div>
        ) : watchlist.length > 0 ? (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-serif-display text-[20px] font-semibold text-white/85">
                  Your Watchlist
                </h3>
                <p className="text-[12px] text-white/75 mt-0.5">
                  {watchlist.length} stocks · Real-time prices from CSI 300
                </p>
              </div>
              <button
                onClick={clearAll}
                className="text-[11px] text-white/65 hover:text-rose-400 transition-colors flex items-center gap-1.5"
              >
                <i className="ri-delete-bin-line"></i>
                Clear all
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4">
              {watchlist.map((stock) => (
                <div
                  key={stock.code}
                  className="group relative bg-white/[0.03] border border-white/8 hover:border-white/15 rounded-2xl p-5 transition-all"
                >
                  <button
                    onClick={() => removeStock(stock.code)}
                    className="absolute top-3 right-3 w-7 h-7 flex items-center justify-center rounded-full bg-white/[0.04] text-white/65 hover:bg-rose-100 hover:text-rose-400 transition-colors opacity-0 group-hover:opacity-100"
                    aria-label={`Remove ${stock.code}`}
                  >
                    <i className="ri-close-line text-sm"></i>
                  </button>

                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/15 text-white">
                      <span className="font-serif-display text-[13px] font-semibold">
                        {stock.code.slice(0, 3)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="font-serif-display text-[15px] font-semibold text-white/85 truncate">
                        {stock.code}
                      </div>
                      <div className="text-[11px] text-white/75 truncate">{stock.name}</div>
                    </div>
                  </div>

                  <div className="flex items-end justify-between">
                    <div>
                      <div className="font-serif-display text-[24px] leading-none text-white/85">
                        ¥{stock.price.toFixed(2)}
                      </div>
                      <div
                        className={`mt-0.5 text-[13px] font-mono-tech font-medium ${
                          stock.changePercent >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {stock.changePercent >= 0 ? (
                          <i className="ri-arrow-up-line mr-0.5 text-xs"></i>
                        ) : (
                          <i className="ri-arrow-down-line mr-0.5 text-xs"></i>
                        )}
                        {stock.changePercent >= 0 ? "+" : ""}
                        {Number(stock.changePercent).toFixed(2)}%
                      </div>
                    </div>
                    <div className="flex items-end gap-[2px] h-8">
                      {Array.from({ length: 12 }).map((_, i) => {
                        const h = Math.random() * 100;
                        const isLast = i === 11;
                        return (
                          <div
                            key={i}
                            className={`w-[3px] rounded-full transition-all ${
                              isLast
                                ? stock.changePercent >= 0
                                  ? "bg-emerald-500"
                                  : "bg-rose-500"
                                : stock.changePercent >= 0
                                  ? "bg-emerald-300"
                                  : "bg-rose-300"
                            }`}
                            style={{ height: `${Math.max(15, h)}%` }}
                          ></div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-white/6 flex items-center justify-between text-[10px] font-mono-tech text-white/65 uppercase">
                    <span>Vol {stock.volume}</span>
                    <span>{stock.exchange}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-center py-16 border-2 border-dashed border-white/10 rounded-2xl">
            <div className="w-14 h-14 flex items-center justify-center rounded-full bg-white/[0.04] mx-auto mb-4">
              <i className="ri-star-line text-2xl text-white/65"></i>
            </div>
            <h3 className="font-serif-display text-[20px] font-semibold text-white/75 mb-1">
              Your watchlist is empty
            </h3>
            <p className="text-[14px] text-white/65 max-w-sm mx-auto">
              Search for CSI 300 stocks above and add them here to track prices, movements, and key metrics at a glance.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
