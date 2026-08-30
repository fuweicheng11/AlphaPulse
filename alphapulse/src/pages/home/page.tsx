import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import Work from "./components/Work";
import SearchWatchlist from "./components/SearchWatchlist";
import StockDetail from "./components/StockDetail";
import Macro from "./components/Macro";
import Journal from "./components/Journal";

export default function Home() {
  return (
    <div className="relative bg-bg text-ink">
      <Navbar />
      <main>
        <Hero />
        <Work />
        <SearchWatchlist />
        <StockDetail />
        <Macro />
        <Journal />
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-terminal flex-col gap-6 px-6 py-12 md:flex-row md:items-center md:justify-between md:px-10">
          <div>
            <span className="font-display text-base text-ink">AlphaPulse</span>
            <span className="eyebrow ml-3 text-ink-3">/ 沪深300 · 2026</span>
          </div>
          <span className="eyebrow text-ink-3">
            课程项目用途 — 不构成任何投资建议。
          </span>
        </div>
      </footer>
    </div>
  );
}
