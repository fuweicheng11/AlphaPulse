/**
 * Candles —— editorial 风格 60 日 K 线图
 *
 * 设计原则（对齐 StockDetail 的 editorial 排版）：
 *   - 无卡片、无圆角、极细分割线；等宽字体标注
 *   - K 线：涨用 --up 实心、跌用 --down 实心；线条极细
 *   - 叠加 MA5 / MA20（细实线；使用 --accent 与 --ink-2）
 *   - 底部成交量副图（灰阶）
 *   - 内置 dataZoom（inside，可鼠标滚轮缩放）
 *   - 只在数据存在时渲染；失败/空态由外部处理
 *
 * 依赖：echarts-for-react（项目已内置）
 */
import { useMemo } from "react";
import ReactECharts from "echarts-for-react";
import type { EChartsOption } from "echarts";
import type { DailyBar, FeatureRow } from "@/types/api";

interface CandlesProps {
  daily: DailyBar[];
  features?: FeatureRow[];
  height?: number;
  /** 上下文色调：跟随最新一日方向 */
  trend?: "up" | "down" | "flat";
}

/**
 * 从 CSS 变量取实际色值（fallback 到硬编码，避免 SSR 或首屏拿不到时图表全灰）
 */
function readVar(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  try {
    const v = getComputedStyle(document.documentElement)
      .getPropertyValue(name)
      .trim();
    return v || fallback;
  } catch {
    return fallback;
  }
}

export default function Candles({
  daily,
  features = [],
  height = 420,
}: CandlesProps) {
  const option = useMemo<EChartsOption>(() => {
    const up = readVar("--up", "#c0392b");
    const down = readVar("--down", "#1f7a4d");
    const ink = readVar("--ink", "#111");
    const ink2 = readVar("--ink-2", "#555");
    const ink3 = readVar("--ink-3", "#999");
    const rule = readVar("--rule", "#ddd");
    const accent = readVar("--accent", "#c0392b");

    const dates = daily.map((d) => d.trade_date);
    // echarts candlestick 顺序：[open, close, low, high]
    const ohlc = daily.map((d) => [d.open, d.close, d.low, d.high]);
    const vols = daily.map((d, i) => ({
      value: d.volume,
      itemStyle: {
        color:
          d.close >= d.open ? up : down,
        opacity: 0.35,
      },
      // 保持数据在同一 xAxis 索引
      xAxisIndex: 0,
      dataIndex: i,
    }));

    // MA 序列：以 daily.trade_date 为准与 features 对齐
    const featMap = new Map<string, FeatureRow>();
    for (const f of features) featMap.set(f.trade_date, f);
    const ma5 = dates.map((d) => {
      const f = featMap.get(d);
      return f && Number.isFinite(f.ma5) ? Number(f.ma5.toFixed(2)) : null;
    });
    const ma20 = dates.map((d) => {
      const f = featMap.get(d);
      return f && Number.isFinite(f.ma20) ? Number(f.ma20.toFixed(2)) : null;
    });

    return {
      animation: true,
      animationDuration: 500,
      backgroundColor: "transparent",
      textStyle: {
        fontFamily:
          "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 10,
        color: '#FFFFFF',
      },
      grid: [
        {
          left: 56,
          right: 24,
          top: 32,
          height: height - 180,
          borderColor: rule,
        },
        {
          left: 56,
          right: 24,
          top: height - 130,
          height: 70,
          borderColor: rule,
        },
      ],
      axisPointer: {
        link: [{ xAxisIndex: "all" }],
        label: {
          backgroundColor: ink,
          color: "#fff",
          fontFamily: "'JetBrains Mono', ui-monospace, monospace",
          fontSize: 10,
          borderRadius: 0,
          padding: [3, 6],
        },
        lineStyle: { color: ink2, width: 0.5, type: "dashed" },
      },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "cross" },
        backgroundColor: "rgba(255,255,255,0.96)",
        borderColor: rule,
        borderWidth: 1,
        borderRadius: 0,
        padding: [8, 12],
        textStyle: {
          color: ink,
          fontFamily: "'JetBrains Mono', ui-monospace, monospace",
          fontSize: 11,
        },
        formatter: (params: any) => {
          if (!Array.isArray(params) || params.length === 0) return "";
          const k = params.find((p: any) => p.seriesType === "candlestick");
          const m5 = params.find((p: any) => p.seriesName === "MA5");
          const m20 = params.find((p: any) => p.seriesName === "MA20");
          const vol = params.find((p: any) => p.seriesName === "成交量");
          const date = k?.axisValueLabel ?? params[0].axisValueLabel;
          const [o, c, l, h] = k?.data?.slice(1) ?? [];
          const pctChg =
            typeof o === "number" && typeof c === "number" && o !== 0
              ? ((c - o) / o) * 100
              : null;
          const dir = pctChg === null ? "" : pctChg >= 0 ? "▲" : "▼";
          const dirColor = pctChg === null ? ink3 : pctChg >= 0 ? up : down;
          const fmt = (v: any) =>
            typeof v === "number" && Number.isFinite(v) ? v.toFixed(2) : "—";
          const fmtVol = (v: any) =>
            typeof v === "number" && Number.isFinite(v)
              ? v >= 1e8
                ? `${(v / 1e8).toFixed(2)}亿`
                : v >= 1e4
                  ? `${(v / 1e4).toFixed(2)}万`
                  : v.toString()
              : "—";
          return `
            <div style="min-width:160px;line-height:1.6">
              <div style="color:${ink3};letter-spacing:.08em">${date}</div>
              <div style="margin-top:6px;color:${dirColor};font-weight:600">
                ${dir} ${pctChg !== null ? (pctChg >= 0 ? "+" : "") + pctChg.toFixed(2) + "%" : "—"}
              </div>
              <div style="margin-top:4px;color:${ink2}">
                O ${fmt(o)}&nbsp;&nbsp;H ${fmt(h)}<br/>
                L ${fmt(l)}&nbsp;&nbsp;C ${fmt(c)}
              </div>
              <div style="margin-top:4px;color:${ink2}">
                MA5&nbsp;&nbsp;${fmt(m5?.data)}<br/>
                MA20&nbsp;${fmt(m20?.data)}
              </div>
              <div style="margin-top:4px;color:${ink3}">
                VOL&nbsp;&nbsp;${fmtVol(vol?.data?.value ?? vol?.data)}
              </div>
            </div>
          `;
        },
      },
      xAxis: [
        {
          type: "category",
          data: dates,
          gridIndex: 0,
          boundaryGap: true,
          axisLine: { lineStyle: { color: '#FFFFFF' } },
          axisTick: { show: false },
          axisLabel: { show: false },
          splitLine: { show: false },
        },
        {
          type: "category",
          data: dates,
          gridIndex: 1,
          boundaryGap: true,
          axisLine: { lineStyle: { color: rule } },
          axisTick: { show: false },
          axisLabel: {
            color: '#FFFFFF',
            fontSize: 12,
            formatter: (v: string) => v?.slice(5) ?? v, // MM-DD
            interval: Math.max(0, Math.floor(dates.length / 8) - 1),
            fontWeight: 'bold',
          },
          splitLine: { show: false },
        },
      ],
      yAxis: [
        {
          scale: true,
          gridIndex: 0,
          position: "left",
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: {
            lineStyle: { color: '#FFFFFF', type: "dashed", opacity: 1 },
          },
          axisLabel: {
            color: '#FFFFFF',
            fontSize: 12,
            fontFamily: "'JetBrains Mono', ui-monospace, monospace",
            formatter: (v: number) => `¥${v.toFixed(2)}`,
            margin: 8,
            fontWeight: 'bold',
          },
        },
        {
          scale: true,
          gridIndex: 1,
          position: "left",
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: {
            color: '#FFFFFF',
            fontSize: 11,
            fontFamily: "'JetBrains Mono', ui-monospace, monospace",
            formatter: (v: number) =>
              v >= 1e8
                ? `${(v / 1e8).toFixed(1)}亿`
                : v >= 1e4
                  ? `${(v / 1e4).toFixed(0)}万`
                  : `${v}`,
            margin: 8,
            fontWeight: 'bold',
          },
        },
      ],
      dataZoom: [
        {
          type: "inside",
          xAxisIndex: [0, 1],
          start: 0,
          end: 100,
          zoomOnMouseWheel: true,
          moveOnMouseWheel: false,
          moveOnMouseMove: true,
        },
      ],
      series: [
        {
          name: "K线",
          type: "candlestick",
          xAxisIndex: 0,
          yAxisIndex: 0,
          data: ohlc,
          itemStyle: {
            color: up,
            color0: down,
            borderColor: up,
            borderColor0: down,
            borderWidth: 1,
          },
          barWidth: "60%",
        },
        {
          name: "MA5",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          data: ma5,
          smooth: true,
          showSymbol: false,
          lineStyle: { color: accent, width: 1 },
          z: 3,
          connectNulls: true,
        },
        {
          name: "MA20",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          data: ma20,
          smooth: true,
          showSymbol: false,
          lineStyle: { color: ink2, width: 1, type: "dashed" },
          z: 2,
          connectNulls: true,
        },
        {
          name: "成交量",
          type: "bar",
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: vols,
          barWidth: "60%",
        },
      ],
    };
  }, [daily, features, height]);

  if (!daily || daily.length === 0) return null;

  return (
    <ReactECharts
      option={option}
      style={{ height, width: "100%" }}
      notMerge
      lazyUpdate
      opts={{ renderer: "canvas" }}
    />
  );
}
