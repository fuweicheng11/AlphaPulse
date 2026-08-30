import { useState, useEffect, useCallback } from "react";
import {
  fetchPredictions, fetchStockList, fetchStockInfo, fetchStockDaily,
  fetchStockFeatures, fetchStockPredict, fetchStockReport,
} from "@/api/client";
import type { Prediction, DailyBar, FeatureRow } from "@/types/api";
import * as echarts from "echarts";
import ReactECharts from "echarts-for-react";
import Atropos from "atropos/react";
import "atropos/css";

/* ============================================================
   Types
   ============================================================ */

interface StockData {
  code: string; name: string; exchange: string; date: string;
  open: number; high: number; low: number; close: number; prevClose: number;
  pctChg: number; volume: number; amount: number; turnover: number;
}

interface PredData { label: number; confidence: number; model: string; }

type Tab = "overview" | "technicals";

/* ============================================================
   Helpers
   ============================================================ */

function fmt(v: number): string {
  if (v >= 1e8) return (v / 1e8).toFixed(1) + "亿";
  if (v >= 1e4) return (v / 1e4).toFixed(0) + "万";
  return v.toFixed(0);
}

function sMeta(label: number) {
  if (label === 1) return { t: "Bullish", c: "#34d399" };
  if (label === -1) return { t: "Bearish", c: "#f87171" };
  return { t: "Neutral", c: "#a3a3a3" };
}

/* ============================================================
   Sparkline Chart
   ============================================================ */

function Sparkline({ data, accent }: { data: DailyBar[]; accent: string }) {
  const dates = data.map((d) => d.trade_date);
  const prices = data.map((d) => d.close);
  const option: echarts.EChartsOption = {
    backgroundColor: "transparent",
    grid: { top: 8, right: 8, bottom: 24, left: 8 },
    xAxis: { type: "category", data: dates, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: "rgba(255,255,255,0.15)", fontSize: 9, fontFamily: "JetBrains Mono", rotate: 40 } },
    yAxis: { type: "value", scale: true, splitLine: { show: false }, axisLabel: { color: "rgba(255,255,255,0.15)", fontSize: 9, fontFamily: "JetBrains Mono" } },
    series: [{ type: "line", data: prices, smooth: true, symbol: "none", lineStyle: { color: accent, width: 1.5 }, areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: accent + "20" }, { offset: 1, color: "transparent" }]) } }],
    tooltip: { trigger: "axis", backgroundColor: "rgba(12,12,16,0.96)", borderColor: "rgba(255,255,255,0.08)", textStyle: { color: "#ccc", fontSize: 10, fontFamily: "JetBrains Mono" } },
  };
  return <ReactECharts option={option} style={{ height: 200 }} opts={{ renderer: "svg" }} />;
}

/* ============================================================
   Gauge Ring
   ============================================================ */

function GaugeRing({ confidence, color }: { confidence: number; color: string }) {
  const pct = Math.round(confidence * 100);
  const option: echarts.EChartsOption = {
    backgroundColor: "transparent",
    series: [{ type: "gauge", startAngle: 210, endAngle: -30, center: ["50%", "52%"], radius: "82%", min: 0, max: 100, pointer: { show: false }, progress: { show: true, width: 6, itemStyle: { color } }, axisLine: { lineStyle: { width: 6, color: [[1, "rgba(255,255,255,0.04)"]] } }, axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false }, detail: { valueAnimation: true, formatter: "{value}%", color: "#fff", fontSize: 22, fontFamily: "Space Grotesk", offsetCenter: [0, "62%"] }, title: { show: false }, data: [{ value: pct }] }],
  };
  return <ReactECharts option={option} style={{ height: 120 }} opts={{ renderer: "svg" }} />;
}

/* ============================================================
   Stock Pill
   ============================================================ */

function Pill({ code, name, active, onClick }: { code: string; name: string; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`relative flex items-center gap-3 px-5 py-3 rounded-2xl text-[13px] transition-all duration-400 whitespace-nowrap ${active ? "premium-card text-white" : "text-white/30 hover:text-white/50 hover:bg-white/[0.02]"}`}>
      <span className={`font-mono-tech ${active ? "font-semibold" : ""}`}>{code}</span>
      <span className="truncate max-w-[90px]">{name}</span>
    </button>
  );
}

/* ============================================================
   Tab Button
   ============================================================ */

function TabBtn({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`flex-1 py-3 text-[12px] rounded-xl transition-all duration-300 ${active ? "bg-white/[0.06] font-medium text-white/80" : "text-white/25 hover:text-white/45"}`}>
      {label}
    </button>
  );
}

/* ============================================================
   Row
   ============================================================ */

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-white/[0.03] last:border-0">
      <span className="text-[11px] text-white/25">{label}</span>
      <span className="font-mono-tech text-[12px] text-white/55">{value}</span>
    </div>
  );
}

/* ============================================================
   Metric
   ============================================================ */

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white/[0.02] rounded-2xl px-5 py-4 transition-colors hover:bg-white/[0.04]">
      <div className="text-[10px] tracking-[0.12em] text-white/20 uppercase mb-2">{label}</div>
      <div className="font-mono-tech text-[16px] text-white/65 font-medium">{value}</div>
    </div>
  );
}

/* ============================================================
   Report Section Parser
   ============================================================ */

interface Section { title: string; body: string; }

const SECTION_DEFS: { key: string; title: string }[] = [
  { key: "行情速览", title: "Market Overview" },
  { key: "技术面分析", title: "Technical Analysis" },
  { key: "AI预测解读", title: "Prediction" },
  { key: "宏观影响", title: "Macro Context" },
  { key: "风险提示", title: "Risk Advisory" },
];
function parseSections(md: string): Section[] {
  const result: Section[] = [];
  const clean = md.replace(/\*\*([^*]+)\*\*/g, "§§$1§§");
  const parts = clean.split(/§§([^§]+)§§/);
  let pendingTitle = "";
  let pendingBody = "";

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim();
    if (!part) continue;
    const def = SECTION_DEFS.find((d) => part.includes(d.key));
    if (def) {
      if (pendingTitle) {
        const found = SECTION_DEFS.find((d) => pendingTitle.includes(d.title));
        result.push({ title: pendingTitle, body: pendingBody.trim() });
      }
      pendingTitle = def.title;
      pendingBody = "";
    } else {
      pendingBody += (pendingBody ? "" : "") + part;
    }
  }
  if (pendingTitle) {
    const found = SECTION_DEFS.find((d) => pendingTitle.includes(d.title));
    result.push({ title: pendingTitle, body: pendingBody.trim() });
  }
  if (result.length === 0) {
    result.push({ title: 'Analysis', body: md });
  }
  return result;
}

function ReportSection({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <h4 className="text-[12px] font-medium tracking-[0.08em] text-white/50 mb-2.5">{title}</h4>
      <p className="text-[13px] leading-[1.8] text-white/40">{body}</p>
    </div>
  );
}

/* ============================================================
   Main Component
   ============================================================ */

export default function StockDetail() {
  const [stocks, setStocks] = useState<Prediction[]>([]);
  const [selected, setSelected] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
  const [ready, setReady] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [s, setS] = useState<StockData | null>(null);
  const [daily, setDaily] = useState<DailyBar[]>([]);
  const [feat, setFeat] = useState<FeatureRow | null>(null);
  const [pred, setPred] = useState<PredData | null>(null);
  const [report, setReport] = useState("");

  useEffect(() => {
    const navHandler = (e: Event) => {
      const code = (e as CustomEvent).detail;
      if (code) {
        setSelected(code);
        setTimeout(() => {
          document.getElementById("stock-detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 100);
      }
    };
    window.addEventListener("navigate-to-stock", navHandler);

    Promise.allSettled([fetchStockList(1, 300), fetchPredictions()]).then(([lr, pr]) => {
      if (lr.status === "fulfilled" && lr.value.data) {
        const predMap = new Map<string, Prediction>();
        if (pr.status === "fulfilled" && pr.value.data) {
          pr.value.data.forEach((p) => predMap.set(p.code, p));
        }
        const combined: Prediction[] = lr.value.data.map((item) => {
          const p = predMap.get(item.code);
          return { code: item.code, name: item.name, pred_label: p?.pred_label ?? 0, confidence: p?.confidence ?? 0, model_version: p?.model_version ?? "" };
        });
        combined.sort((a, b) => { if (a.pred_label !== 0 && b.pred_label === 0) return -1; if (a.pred_label === 0 && b.pred_label !== 0) return 1; return b.confidence - a.confidence; });
        setStocks(combined);
        if (combined.length > 0) setSelected(combined[0].code);
      }
      setReady(true);
    }).catch(() => setReady(true));
    return () => window.removeEventListener("navigate-to-stock", navHandler);
  }, []);

  useEffect(() => {
    if (!selected) return;
    Promise.allSettled([fetchStockInfo(selected), fetchStockDaily(selected, 30), fetchStockFeatures(selected, 30), fetchStockPredict(selected), fetchStockReport(selected)]).then(([ir, dr, fr, pr, rr]) => {
      if (ir.status === "fulfilled" && ir.value.data) {
        const i = ir.value.data;
        const close = Number(i.latest?.close ?? 0);
        setS({ code: i.basic.code, name: i.basic.name, exchange: i.basic.exchange, date: i.latest?.trade_date ?? "-", open: Number(i.latest?.open ?? 0), high: Number(i.latest?.high ?? 0), low: Number(i.latest?.low ?? 0), close, prevClose: close / (1 + Number(i.latest?.pct_chg ?? 0) / 100), pctChg: Number(i.latest?.pct_chg ?? 0), volume: Number(i.latest?.volume ?? 0), amount: Number(i.latest?.amount ?? 0), turnover: Number(i.latest?.turnover ?? 0) });
      }
      if (dr.status === "fulfilled") setDaily(dr.value.data ?? []);
      if (fr.status === "fulfilled" && fr.value.data?.length) setFeat(fr.value.data[fr.value.data.length - 1]);
      if (pr.status === "fulfilled" && pr.value.data) setPred({ label: pr.value.data.pred_label, confidence: pr.value.data.confidence, model: pr.value.data.model_version });
      if (rr.status === "fulfilled" && rr.value.data) setReport(rr.value.data.report_content);
    });
  }, [selected]);

  const m = pred ? sMeta(pred.label) : sMeta(0);
  const accent = m.c;

  const filteredStocks = searchQuery.trim()
    ? stocks.filter((st) => st.code.toLowerCase().includes(searchQuery.toLowerCase()) || st.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : stocks;

  if (!ready) return (<section className="relative bg-[#08080c] py-32 flex items-center justify-center"><span className="w-6 h-6 rounded-full border-2 border-white/[0.06] border-t-white/25 animate-spin" /></section>);
  if (!s) return null;

  const pctSign = s.pctChg >= 0 ? "+" : "";
  const pctColor = s.pctChg >= 0 ? "text-emerald-400" : "text-rose-400";

  return (
    <section id="stock-detail" className="relative bg-[#08080c] text-white py-28 md:py-36 overflow-hidden">
      <div className="absolute -top-40 -right-20 w-[640px] h-[640px] rounded-full bg-gradient-to-br from-indigo-500/[0.04] via-purple-500/[0.02] to-transparent blur-3xl ambient-orb pointer-events-none" />
      <div className="absolute -bottom-32 -left-24 w-[520px] h-[520px] rounded-full bg-gradient-to-tr from-amber-500/[0.03] via-rose-500/[0.02] to-transparent blur-3xl ambient-orb-slow pointer-events-none" />

      <div className="relative px-6 md:px-10 lg:px-14">
        {/* Header */}
        <div className="mb-16 md:mb-20">
          <div className="flex items-center gap-2.5 mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-white/50 breathe-dot" />
            <span className="text-[10px] tracking-[0.2em] text-white/25 uppercase">Live</span>
          </div>
          <h2 className="font-serif-display text-[48px] md:text-[72px] lg:text-[88px] leading-[0.94] tracking-[-0.03em]">
            Know every stock<br /><span className="italic text-white/30">inside and out.</span>
          </h2>
        </div>

        {/* Search + Pills grid */}
        <div className="mb-14 elevate-1">
          <div className="relative max-w-md mb-6">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <i className="ri-search-line text-white/20 text-sm" />
            </div>
            <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Filter by code or name..." className="w-full bg-white/[0.03] border border-white/[0.06] rounded-2xl pl-10 pr-4 py-3 text-[13px] text-white placeholder-white/15 outline-none transition-all focus:border-white/[0.15] focus:bg-white/[0.05]" />
            {searchQuery && (
              <button onClick={() => setSearchQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-full hover:bg-white/[0.08] transition-colors">
                <i className="ri-close-line text-white/30 text-sm" />
              </button>
            )}
          </div>
          {filteredStocks.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {filteredStocks.slice(0, 60).map((st) => (<Pill key={st.code} code={st.code} name={st.name} active={st.code === selected} onClick={() => setSelected(st.code)} />))}
              {filteredStocks.length > 60 && (<span className="flex items-center px-4 py-3 text-[11px] text-white/15 font-mono-tech">+{filteredStocks.length - 60} more — refine search</span>)}
            </div>
          ) : (<div className="text-[12px] text-white/15 py-4">No stocks match "{searchQuery}"</div>)}
        </div>

        {/* Main grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: 8 cols */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            <div className="premium-card rounded-3xl p-8 md:p-10 elevate-1">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 flex items-center justify-center rounded-2xl bg-white/[0.04]"><span className="font-serif-display text-[15px] font-bold text-white/60">{s.code.slice(0, 3)}</span></div>
                <div><div className="font-serif-display text-[20px] font-semibold tracking-[-0.01em]">{s.name}</div><div className="text-[11px] font-mono-tech text-white/20">{s.code} · {s.exchange}</div></div>
                {pred && (<span className="ml-auto px-3 py-1.5 rounded-full text-[10px] font-semibold tracking-[0.06em]" style={{ background: m.c + "14", color: m.c, border: "1px solid " + m.c + "20" }}>{m.t}</span>)}
              </div>
              <div className="flex items-baseline gap-5 mb-2"><span className="font-serif-display text-[72px] md:text-[96px] leading-none tracking-[-0.03em] value-change">¥{s.close.toFixed(2)}</span><span className={`font-mono-tech text-[24px] font-medium value-change ${pctColor}`}>{pctSign}{Number(s.pctChg).toFixed(2)}%</span></div>
              <div className="flex items-center gap-8 mt-3 text-[11px] font-mono-tech text-white/20"><span>O <span className="text-white/35 ml-1.5">{s.open.toFixed(2)}</span></span><span>H <span className="text-white/35 ml-1.5">{s.high.toFixed(2)}</span></span><span>L <span className="text-white/35 ml-1.5">{s.low.toFixed(2)}</span></span><span>C <span className="text-white/35 ml-1.5">{s.prevClose.toFixed(2)}</span></span></div>
              {daily.length > 0 && (<div className="mt-8"><Sparkline data={daily} accent={accent} /></div>)}
            </div>

            <div className="flex gap-1 p-1 premium-card rounded-2xl elevate-2">
              <TabBtn active={tab === "overview"} label="Overview" onClick={() => setTab("overview")} />
              <TabBtn active={tab === "technicals"} label="Technicals" onClick={() => setTab("technicals")} />
                          </div>

            <div className="premium-card rounded-3xl p-8 md:p-10 elevate-3 min-h-[220px]">
              {tab === "overview" && (<div className="space-y-6"><div className="grid grid-cols-2 md:grid-cols-4 gap-4"><Metric label="Open" value={"¥" + s.open.toFixed(2)} /><Metric label="High" value={"¥" + s.high.toFixed(2)} /><Metric label="Low" value={"¥" + s.low.toFixed(2)} /><Metric label="Prev Close" value={"¥" + s.prevClose.toFixed(2)} /></div><div className="grid grid-cols-3 gap-4"><Metric label="Volume" value={fmt(s.volume)} /><Metric label="Amount" value={fmt(s.amount)} /><Metric label="Turnover" value={Number(s.turnover).toFixed(2) + "%"} /></div></div>)}
              {tab === "technicals" && feat && (<div className="space-y-6"><div className="grid grid-cols-2 md:grid-cols-4 gap-4">{[["MA5", feat.ma5], ["MA10", feat.ma10], ["MA20", feat.ma20], ["MA60", feat.ma60]].map(([l, v]) => (<div key={l} className="bg-white/[0.02] rounded-2xl px-5 py-4"><div className="text-[10px] tracking-[0.12em] text-white/20 uppercase mb-2">{l}</div><div className="font-mono-tech text-[16px] text-white/65">¥{Number(v).toFixed(2)}</div><div className={`text-[9px] mt-1 ${Number(v) > s.close ? "text-rose-400/50" : "text-emerald-400/50"}`}>{Number(v) > s.close ? "Below price" : "Above price"}</div></div>))}</div><div className="grid grid-cols-2 md:grid-cols-4 gap-4"><Metric label="RSI(14)" value={Number(feat.rsi).toFixed(1)} /><Metric label="MACD DIF" value={Number(feat.macd_dif).toFixed(3)} /><Metric label="KDJ-K" value={Number(feat.kdj_k).toFixed(1)} /><Metric label="ATR" value={Number(feat.atr).toFixed(3)} /></div><div className="grid grid-cols-3 gap-4"><Metric label="Upper Band" value={"¥" + Number(feat.boll_upper).toFixed(2)} /><Metric label="Mid Band" value={"¥" + Number(feat.boll_mid).toFixed(2)} /><Metric label="Lower Band" value={"¥" + Number(feat.boll_lower).toFixed(2)} /></div></div>)}
              {tab === "technicals" && !feat && (<div className="flex items-center justify-center py-16 text-white/12 text-[13px]">No technical data</div>)}
            </div>
          </div>

          {/* Right: 4 cols */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            <Atropos highlight={false} rotateXMax={5} rotateYMax={5} className="atropos-card">
            <div className="premium-card rounded-3xl p-7 elevate-2">
              <div className="text-[10px] tracking-[0.14em] text-white/20 uppercase mb-5">Model Confidence</div>
              {pred ? (<><GaugeRing confidence={pred.confidence} color={accent} /><div className="text-center -mt-1"><div className="text-[13px] font-medium" style={{ color: accent }}>{m.t}</div></div></>) : (<div className="flex items-center justify-center py-12 text-white/10 text-[12px]">No signal</div>)}
            </div>
            </Atropos>
            <Atropos highlight={false} rotateXMax={5} rotateYMax={5} className="atropos-card">
            <div className="premium-card rounded-3xl p-7 elevate-3">
              <div className="text-[10px] tracking-[0.14em] text-white/20 uppercase mb-5">Snapshot</div>
              <div className="space-y-3"><Row label="Open" value={"¥" + s.open.toFixed(2)} /><Row label="High" value={"¥" + s.high.toFixed(2)} /><Row label="Low" value={"¥" + s.low.toFixed(2)} /><Row label="Volume" value={fmt(s.volume)} /><Row label="Amount" value={fmt(s.amount)} /><Row label="Turnover" value={Number(s.turnover).toFixed(2) + "%"} /></div>
            </div>
            </Atropos>
          </div>
        </div>
      </div>
    </section>
  );
}
