import { useEffect, useState } from "react";
import {
  fetchDashboard, fetchMarketBreadth, fetchPredictions,
} from "@/api/client";
import type { DashboardSummary, MarketBreadth, Prediction } from "@/types/api";
import * as echarts from "echarts";
import ReactECharts from "echarts-for-react";
import Atropos from "atropos/react";
import "atropos/css";

/* ============================================================
   Hooks
   ============================================================ */

function useDashData() {
  const [dash, setDash] = useState<DashboardSummary | null>(null);
  const [breadth, setBreadth] = useState<MarketBreadth | null>(null);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Promise.allSettled([
      fetchDashboard(), fetchMarketBreadth(),
      fetchPredictions(),
    ]).then(([dr, br, pr]) => {
      if (dr.status === "fulfilled") setDash(dr.value.data);
      if (br.status === "fulfilled") setBreadth(br.value.data);
      if (pr.status === "fulfilled") setPredictions(pr.value.data ?? []);
      setLoaded(true);
    });
  }, []);

  return { dash, breadth, predictions, loaded };
}

/* ============================================================
   Helpers
   ============================================================ */

function labelText(label: number): string {
  return label === 1 ? "Bullish" : label === -1 ? "Bearish" : "Neutral";
}

/* ============================================================
   Confidence gauge (stacked bar)
   ============================================================ */

function ConfidenceGauge({ predictions }: { predictions: Prediction[] }) {
  const high = predictions.filter((p) => p.confidence >= 0.7).length;
  const mid = predictions.filter((p) => p.confidence >= 0.5 && p.confidence < 0.7).length;
  const low = predictions.filter((p) => p.confidence < 0.5).length;
  const option = {
    backgroundColor: "transparent",
    grid: { top: 5, right: 10, bottom: 5, left: 10 },
    xAxis: { show: false, max: 100 },
    yAxis: { show: false, data: [""] },
    series: [{
      type: "bar", stack: "total",
      data: [{ value: high, itemStyle: { color: "#10b981", borderRadius: [6, 0, 0, 6] } }],
      barWidth: 12, label: { show: true, position: "inside", formatter: high > 0 ? "{c}" : "", color: "#fff", fontSize: 10 }
    }, {
      type: "bar", stack: "total",
      data: [{ value: mid, itemStyle: { color: "#f59e0b" } }],
      barWidth: 12, label: { show: true, position: "inside", formatter: mid > 0 ? "{c}" : "", color: "#fff", fontSize: 10 }
    }, {
      type: "bar", stack: "total",
      data: [{ value: low, itemStyle: { color: "#6b7280", borderRadius: [0, 6, 6, 0] } }],
      barWidth: 12, label: { show: true, position: "inside", formatter: low > 0 ? "{c}" : "", color: "#fff", fontSize: 10 }
    }],
  };
  return <ReactECharts option={option} style={{ height: 36 }} opts={{ renderer: "svg" }} />;
}

/* ============================================================
   Market Movers - ECharts horizontal bar chart
   Shows gainers (green) + losers (red) in one scrollable view
   ============================================================ */



/* ============================================================
   Stock row for AI picks
   ============================================================ */

function StockRow({ stock, accent, rank }: { stock: Prediction; accent: string; rank: number }) {
  const pct = (stock.confidence * 100).toFixed(0);
  const barW = Math.round(stock.confidence * 100);
  return (
    <tr
      className="cursor-pointer transition-colors duration-150"
      onClick={() => window.dispatchEvent(new CustomEvent("navigate-to-stock", { detail: stock.code }))}
    >
      <td className="py-2.5 pr-3 w-8 text-right font-mono-tech text-[11px] text-white/15 align-middle">
        {rank}
      </td>
      <td className="py-2.5 pr-4 w-16 font-mono-tech text-[11px] text-white/40 align-middle">
        {stock.code}
      </td>
      <td className="py-2.5 pr-4 text-[13px] text-white/75 align-middle max-w-[140px] truncate">
        {stock.name}
      </td>
      <td className="py-2.5 w-28 align-middle">
        <div className="flex items-center gap-2.5">
          <div className="flex-1 h-1 bg-white/[0.05] rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700 ease-out"
              style={{ width: `${barW}%`, background: accent }}
            />
          </div>
          <span className="w-9 text-right font-mono-tech text-[11px] tabular-nums text-white/40">
            {pct}%
          </span>
        </div>
      </td>
    </tr>
  );
}
/* ============================================================
   Card shell
   ============================================================ */

function Card({ accent, title, subtitle, children, offset }: {
  accent: string; title: string; subtitle: string; children: React.ReactNode; offset?: boolean;
}) {
  return (
    <div className={`rounded-2xl glass-card ${offset ? "lg:mt-8" : ""}`}>
      <div className="px-5 pt-4 pb-3 flex items-center gap-2">
        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: accent }} />
        <span className="text-[10px] font-mono-tech tracking-[0.1em] text-white/30 uppercase">{subtitle}</span>
      </div>
      <h3 className="px-5 text-[15px] font-serif-display text-white/90 tracking-[-0.01em] mb-1">{title}</h3>
      <div className="pb-5">{children}</div>
    </div>
  );
}

/* ============================================================
   Main
   ============================================================ */

export default function Work() {
  const data = useDashData();
  const { dash, breadth, predictions, loaded } = data;
  const hasApi = !!(dash || breadth || predictions.length > 0);

  const bullishPicks = predictions.filter((p) => p.pred_label === 1).sort((a, b) => b.confidence - a.confidence);
  const bearishPicks = predictions.filter((p) => p.pred_label === -1).sort((a, b) => b.confidence - a.confidence);
  const highConf = predictions.filter((p) => p.confidence >= 0.7).length;
  const totalPreds = predictions.length;

  return (
    <section id="dashboard" className="relative text-white py-24 md:py-32">
      <div className="px-6 md:px-10 lg:px-14">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-14 md:mb-20">
          <div>
            <div className="flex items-center gap-2 mb-5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[11px] font-mono-tech tracking-[0.18em] text-white/50 uppercase">
                AI Predictions{hasApi ? " · Live" : ""}
              </span>
            </div>
            <h2 className="font-serif-display text-[44px] md:text-[64px] lg:text-[76px] leading-[0.98] tracking-[-0.03em] text-balance">
              Signals. Breadth. Movers.
              <br />
              <span className="italic text-white/60">Bullish & bearish signals.</span>
              
            </h2>
          </div>
          <div className="max-w-sm">
            <p className="text-[14px] md:text-[15px] leading-[1.65] text-white/40">
              Model-generated confidence scores across CSI 300 equities. Ranked by conviction, refreshed daily.
            </p>
          </div>
        </div>

        {!loaded ? (
          <div className="text-center py-20">
            <div className="inline-block w-5 h-5 border-2 border-white/15 border-t-white/60 rounded-full animate-spin mb-4" />
            <div className="text-white/20 text-[14px] font-mono-tech">Connecting to backend...</div>
          </div>
        ) : (
          <>
            {/* Middle row: Breadth */}
            {breadth && (
              <div className="mb-6">
                <Atropos highlight={false} rotateXMax={6} rotateYMax={6} className="atropos-card">
                <Card accent="#f59e0b" title="Market Snapshot" subtitle={`CSI 300 · ${breadth.trade_date}`}>
                  <div className="px-5 grid grid-cols-3 gap-3 mb-3">
                    {[
                      { label: "Advancers", v: breadth.up_count, c: "#10b981" },
                      { label: "Decliners", v: breadth.down_count, c: "#ef4444" },
                      { label: "Flat", v: breadth.flat_count, c: "#6b7280" },
                    ].map((x) => (
                      <div key={x.label} className="text-center bg-white/[0.03] rounded-xl py-3">
                        <div className="font-mono-tech text-[22px] font-semibold" style={{ color: x.c }}>{x.v}</div>
                        <div className="text-[10px] text-white/30 mt-0.5">{x.label}</div>
                      </div>
                    ))}
                  </div>
                  <div className="px-5 flex justify-between text-[11px] font-mono-tech border-t border-white/[0.05] pt-3">
                    <span className="text-white/40">Avg change <span className={Number(breadth.avg_pct_chg) >= 0 ? "text-emerald-400" : "text-rose-400"}>{Number(breadth.avg_pct_chg) >= 0 ? "+" : ""}{Number(breadth.avg_pct_chg).toFixed(2)}%</span></span>
                    <span className="text-white/40">Turnover <span className="text-white/70">{Number(breadth.total_amount_yi).toFixed(0)}B</span></span>
                  </div>
                </Card>
                </Atropos>
              </div>
            )}

            

            {/* AI Picks: Bullish + Bearish */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 md:gap-6 mb-6">
              <Card accent="#10b981" title="AI Bullish Picks" subtitle={`${bullishPicks.length} bullish · ${totalPreds} total predictions`}>
                <div className="px-5 pt-1 flex items-center gap-2 text-[10px] font-mono-tech text-white/25 pb-2">
                  <span className="w-5">#</span><span className="w-16">Code</span><span className="flex-1">Name</span>
                  <span className="w-12">Signal</span><span className="w-16">Conf</span><span className="w-10">Pct</span>
                </div>
                <div className="px-5 max-h-[520px] overflow-y-auto" style={{"scrollbarWidth":"thin","scrollbarColor":"#404040 transparent"}} data-lenis-prevent>
                  {bullishPicks.length > 0 ? bullishPicks.map((s, i) => (
                    <StockRow key={s.code} stock={s} accent="#10b981" rank={i + 1} />
                  )) : <div className="text-white/20 text-xs py-4 text-center">No bullish signals</div>}
                </div>
              </Card>

              <Card accent="#ef4444" title="AI Bearish Alerts" subtitle={`${bearishPicks.length} bearish · ${totalPreds} total predictions`}>
                <div className="px-5 flex items-center gap-2 text-[10px] font-mono-tech text-white/25 pb-2">
                  <span className="w-5">#</span><span className="w-16">Code</span><span className="flex-1">Name</span>
                  <span className="w-12">Signal</span><span className="w-16">Conf</span><span className="w-10">Pct</span>
                </div>
                <div className="px-5 max-h-[520px] overflow-y-auto" style={{"scrollbarWidth":"thin","scrollbarColor":"#404040 transparent"}} data-lenis-prevent>
                  {bearishPicks.length > 0 ? bearishPicks.map((s, i) => (
                    <StockRow key={s.code} stock={s} accent="#ef4444" rank={i + 1} />
                  )) : <div className="text-white/20 text-xs py-4 text-center">No bearish signals</div>}
                </div>
              </Card>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
