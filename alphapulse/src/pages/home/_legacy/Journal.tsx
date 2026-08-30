import { useState, useEffect, useCallback } from "react";
import { fetchReports, fetchPredictions } from "@/api/client";
import type { ReportPreview, Prediction } from "@/types/api";

const CATEGORIES = ["All", "Bullish", "Bearish", "Neutral"] as const;
type Filter = (typeof CATEGORIES)[number];

const INITIAL_SHOW = 9;

function stripMarkdown(text: string): string {
  return text
    .replace(/```markdown\n?/g, "")
    .replace(/```/g, "")
    .replace(/^#{1,4}\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/^\-\s+/gm, "")
    .replace(/[\u{1F600}-\u{1F64F}]/gu, "")
    .replace(/[\u{1F300}-\u{1F9FF}]/gu, "")
    .replace(/[\u{2600}-\u{27BF}]/gu, "")
    .replace(/\uFE0F/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function guessCategory(code: string, predMap: Map<string, number>): string {
  const label = predMap.get(code) ?? 0;
  if (label === 1) return "Bullish";
  if (label === -1) return "Bearish";
  return "Neutral";
}

export default function Journal() {
  const [filter, setFilter] = useState<Filter>("All");
  const [reports, setReports] = useState<ReportPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [predMap, setPredMap] = useState<Map<string, number>>(new Map());

  useEffect(() => {
    Promise.all([fetchReports(500), fetchPredictions()])
      .then(([rr, pr]) => {
        setReports(rr.data ?? []);
        const map = new Map<string, number>();
        (pr.data ?? []).forEach((p: Prediction) => map.set(p.code, p.pred_label));
        setPredMap(map);
      })
      .catch(() => setReports([]))
      .finally(() => setLoading(false));
  }, []);

  const searched = search.trim()
    ? reports.filter((r) => {
        const q = search.toLowerCase();
        return r.name.toLowerCase().includes(q) || r.code.includes(q) || stripMarkdown(r.preview).toLowerCase().includes(q);
      })
    : reports;

  const filtered =
    filter === "All"
      ? searched
      : searched.filter((r) => guessCategory(r.code, predMap) === filter);

  const displayList = showAll ? filtered : filtered.slice(0, INITIAL_SHOW);
  const hasMore = filtered.length > INITIAL_SHOW;

  const handleCardClick = useCallback((code: string) => {
    window.dispatchEvent(new CustomEvent("navigate-to-stock", { detail: code }));
  }, []);

  const toggleExpand = useCallback((key: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }, []);

  return (
    <section
      id="reports"
      className="relative text-white py-24 md:py-32 overflow-hidden"
    >
      <div className="absolute -top-40 right-0 w-[520px] h-[520px] rounded-full bg-[#D9A86C]/18 blur-3xl pointer-events-none"></div>

      <div className="relative px-6 md:px-10 lg:px-14">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-12 md:mb-16">
          <div>
            <div className="flex items-center gap-2 mb-5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D9A86C] animate-pulse"></span>
              <span className="text-[11px] font-mono-tech tracking-[0.18em] text-white/60 uppercase">
                AI Research Reports &middot; DeepSeek
              </span>
            </div>
            <h2 className="font-serif-display text-[44px] md:text-[64px] lg:text-[76px] leading-[0.98] tracking-[-0.03em] text-balance">
              AI Research
              <br />
              <span className="italic text-white/55">that moves markets.</span>
            </h2>
          </div>
          <div className="max-w-sm">
            <p className="text-[14px] md:text-[15px] leading-[1.65] text-white/65">
              DeepSeek-powered stock analysis reports &mdash; technical indicators, fundamentals, and forward-looking assessments generated automatically from real data.
            </p>
          </div>
        </div>

        {/* Search bar */}
        <div className="mb-8">
          <div className="relative max-w-md">
            <i className="ri-search-line absolute left-4 top-1/2 -translate-y-1/2 text-white/30 text-base"></i>
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setShowAll(false); }}
              placeholder="Search reports by stock name, code, or keyword..."
              className="w-full bg-white/[0.05] border border-white/10 rounded-2xl pl-11 pr-4 py-3 text-[14px] text-white/85 placeholder-white/25 outline-none transition-all focus:border-white/25 focus:bg-white/[0.08]"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-full hover:bg-white/[0.08] transition-colors"
              >
                <i className="ri-close-line text-white/35"></i>
              </button>
            )}
          </div>
          {search && (
            <p className="mt-2 text-[12px] text-white/30">
              {filtered.length} result{filtered.length !== 1 ? "s" : ""} for &quot;{search}&quot;
            </p>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <i className="ri-loader-4-line animate-spin text-3xl text-white/25"></i>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 border border-dashed border-white/15 rounded-2xl">
            <div className="w-14 h-14 flex items-center justify-center rounded-full bg-white/[0.06] mx-auto mb-4">
              <i className="ri-file-text-line text-2xl text-white/40"></i>
            </div>
            <h3 className="font-serif-display text-[20px] font-semibold text-white/50 mb-1">
              No reports yet
            </h3>
            <p className="text-[14px] text-white/40 max-w-sm mx-auto">
              AI-generated reports will appear here once the model generates them. Run <code className="text-white/60 bg-white/10 px-1.5 py-0.5 rounded">python report.py --all</code> to generate.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2 mb-10 md:mb-12">
              {CATEGORIES.map((f) => {
                const count = f === "All" ? reports.length : reports.filter((r) => guessCategory(r.code, predMap) === f).length;
                return (
                  <button
                    key={f}
                    onClick={() => { setFilter(f); setShowAll(false); }}
                    className={`px-4 py-2 text-[12px] font-medium rounded-full transition-all whitespace-nowrap border ${
                      filter === f
                        ? "bg-white text-neutral-900 border-white"
                        : "text-white/60 border-white/20 hover:border-white/40 hover:text-white/80"
                    }`}
                  >
                    {f}
                    <span className="ml-1.5 opacity-50">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
              {displayList.map((r) => {
                const isExpanded = expanded.has(r.code + r.report_date);
                return (
                  <div
                    key={r.code + r.report_date}
                    onClick={() => handleCardClick(r.code)}
                    className="grid grid-cols-1 gap-3 p-5 rounded-2xl glass-card text-left w-full cursor-pointer"
                  >
                        <div className="flex items-center gap-2 text-[10.5px] font-mono-tech tracking-wider text-white/55 uppercase">
                          <span>{guessCategory(r.code, predMap)}</span>
                          <span className="w-1 h-1 rounded-full bg-white/30"></span>
                          <span>{r.model_name}</span>
                        </div>
                        <h4 className="font-serif-display text-[18px] sm:text-[20px] leading-snug tracking-[-0.01em] text-white">
                          {r.name} ({r.code})
                        </h4>
                        <div>
                          <p className={`text-[12px] text-white/55 leading-relaxed transition-all duration-300 ${isExpanded ? "" : "line-clamp-2"}`}>
                            {stripMarkdown(r.preview)}
                          </p>
                          <button
                            onClick={(e) => toggleExpand(r.code + r.report_date, e)}
                            className="mt-2 text-[11px] font-medium text-white/50 hover:text-white/80 transition-colors bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1 rounded-full inline-block"
                          >
                            {isExpanded ? "Collapse" : "Read more"}
                          </button>
                        </div>
                        <span className="text-[11px] text-white/45">
                          {r.report_date}
                        </span>
                      </div>
                );
              })}
            </div>

            {hasMore && (
              <div className="flex justify-center mt-8">
                <button
                  onClick={() => setShowAll(!showAll)}
                  className="px-6 py-3 text-[13px] font-medium rounded-full border border-white/20 text-white/70 hover:bg-white/10 hover:text-white hover:border-white/40 transition-all"
                >
                  {showAll ? (
                    <><i className="ri-arrow-up-s-line mr-1.5"></i>Show Less</>
                  ) : (
                    <><i className="ri-arrow-down-s-line mr-1.5"></i>Show All ({filtered.length} reports)</>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
