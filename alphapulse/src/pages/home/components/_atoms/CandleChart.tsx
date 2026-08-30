/**
 * CandleChart —— 60 日 K 线（含成交量子图）
 *
 * 排版原则：
 *   - 极简 editorial：无标题、无 legend、无边框、去多余刻度
 *   - 与 StockDetail 其它 section 共用 Tailwind token（bg / rule / ink / accent / up / down）
 *   - 中国配色：涨红跌绿（对齐 --up = 红，--down = 绿）
 *   - 只用 canvas 渲染，避免 svg 元素被 lenis 干扰滚动
 *
 * 依赖：echarts-for-react（package.json 已装，不新增依赖）
 */
import { useMemo } from "react";
import ReactECharts from "echarts-for-react";
import type { DailyBar } from "@/types/api";

interface Props {
  bars: DailyBar[];
  /** 组件高度（含成交量子图），默认 420px */
  height?: number;
}

// 尝试从 bar 中读取成交量：兼容 vol / volume / amount 字段命名
function readVolume(b: DailyBar): number {
  const anyBar = b as unknown as Record<string, unknown>;
  const cand = anyBar.vol ?? anyBar.volume ?? anyBar.amount ?? 0;
  const n = Number(cand);
  return Number.isFinite(n) ? n : 0;
}

export default function CandleChart({ bars, height = 420 }: Props) {
  const option = useMemo(() => {
    if (!bars.length) return {};

    const dates = bars.map((b) => b.trade_date);
    // echarts candlestick 顺序：[open, close, low, high]
    const ohlc = bars.map((b) => [b.open, b.close, b.low, b.high]);
    const upColor = "#d85c57";
    const downColor = "#35a56f";
    const upBorder = "#ef7a74";
    const downBorder = "#4ec88b";
    const vols = bars.map((b) => ({
      value: readVolume(b),
      itemStyle: {
        color: b.close >= b.open ? upColor : downColor,
      },
    }));

    return {
      backgroundColor: "transparent",
      animation: false,
      textStyle: {
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
        color: '#FFFFFF',
      },
      grid: [
        { left: 48, right: 16, top: 12, height: "62%" },
        { left: 48, right: 16, top: "78%", height: "16%" },
      ],
      axisPointer: {
        link: [{ xAxisIndex: "all" }],
        lineStyle: { color: "var(--ink-3)", width: 1, type: "dashed" },
      },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "cross" },
        backgroundColor: "var(--bg)",
        borderColor: "var(--rule)",
        borderWidth: 1,
        padding: [10, 12],
        textStyle: {
          color: "var(--ink)",
          fontFamily: "'JetBrains Mono', ui-monospace, monospace",
          fontSize: 11,
        },
        formatter: (params: any) => {
          const k = params.find((p: any) => p.seriesName === "K");
          const v = params.find((p: any) => p.seriesName === "量");
          if (!k) return "";
          const [o, c, l, h] = k.data as number[];
          const pct = o ? ((c - o) / o) * 100 : 0;
          const pctColor =
            pct > 0 ? upColor : pct < 0 ? downColor : "#b7b1a6";
          const vol = v ? Number(v.data?.value ?? v.data ?? 0) : 0;
          return `
            <div style="line-height:1.7">
              <div style="color:var(--ink-3);font-size:10px;letter-spacing:0.08em">${k.axisValueLabel}</div>
              <div style="display:grid;grid-template-columns:auto auto;gap:2px 16px;margin-top:6px">
                <span style="color:var(--ink-3)">开</span><span style="text-align:right">${o?.toFixed(2)}</span>
                <span style="color:var(--ink-3)">收</span><span style="text-align:right;color:${pctColor}">${c?.toFixed(2)}</span>
                <span style="color:var(--ink-3)">高</span><span style="text-align:right">${h?.toFixed(2)}</span>
                <span style="color:var(--ink-3)">低</span><span style="text-align:right">${l?.toFixed(2)}</span>
                <span style="color:var(--ink-3)">涨跌</span><span style="text-align:right;color:${pctColor}">${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%</span>
                <span style="color:var(--ink-3)">量</span><span style="text-align:right">${vol.toLocaleString()}</span>
              </div>
            </div>
          `;
        },
      },
      xAxis: [
        {
          type: "category",
          data: dates,
          scale: true,
          boundaryGap: true,
          axisLine: { lineStyle: { color: '#FFFFFF' } },
          axisTick: { show: false },
          axisLabel: {
            color: '#FFFFFF',
            fontSize: 12,
            interval: Math.max(0, Math.floor(dates.length / 6) - 1),
            formatter: (v: string) => v?.slice(5) ?? v, // MM-DD
            fontWeight: 'bold',
          },
          splitLine: { show: false },
        },
        {
          type: "category",
          gridIndex: 1,
          data: dates,
          scale: true,
          boundaryGap: true,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { show: false },
          splitLine: { show: false },
        },
      ],
      yAxis: [
        {
          scale: true,
          splitNumber: 4,
          position: "left",
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            color: '#FFFFFF',
            fontSize: 12,
            margin: 8,
            formatter: (v: number) => v.toFixed(0),
            fontWeight: 'bold',
          },
          splitLine: {
            lineStyle: { color: '#FFFFFF', type: "dashed", opacity: 1 },
          },
        },
        {
          gridIndex: 1,
          scale: true,
          splitNumber: 2,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { show: false },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "K",
          type: "candlestick",
          data: ohlc,
          barWidth: "60%",
          itemStyle: {
            color: upColor,
            color0: downColor,
            borderColor: upBorder,
            borderColor0: downBorder,
            borderWidth: 1.5,
            shadowBlur: 6,
            shadowColor: "rgba(0,0,0,0.16)",
            opacity: 1,
          },
          emphasis: {
            itemStyle: {
              color: upColor,
              color0: downColor,
              borderColor: upBorder,
              borderColor0: downBorder,
              borderWidth: 1.5,
            },
          },
        },
        {
          name: "量",
          type: "bar",
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: vols,
          barWidth: "60%",
        },
      ],
    };
  }, [bars]);

  if (!bars.length) return null;

  return (
    <ReactECharts
      option={option}
      style={{ height, width: "100%" }}
      opts={{ renderer: "canvas" }}
      notMerge
      lazyUpdate
    />
  );
}
