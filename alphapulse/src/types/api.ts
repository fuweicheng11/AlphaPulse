// API response wrapper
export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
  total?: number;
  count?: number;
  page?: number;
  page_size?: number;
}

// /api/v1/dashboard/summary
export interface DashboardSummary {
  total_stocks: number;
  total_feature_rows: number;
  latest_pred_date: string;
  up_count: number;
  down_count: number;
  flat_count: number;
}

// /api/v1/market/breadth
export interface MarketBreadth {
  trade_date: string;
  up_count: number;
  down_count: number;
  flat_count: number;
  avg_pct_chg: number;
  total_amount_yi: number;
}

// /api/v1/predictions
export interface Prediction {
  code: string;
  name: string;
  pred_label: number;
  confidence: number;
  model_version: string;
}

// /api/v1/market/top-gainers | top-losers
export interface StockMover {
  code: string;
  name: string;
  close: number;
  pct_chg: number;
  volume: number;
  amount: number;
  turnover: number;
}

// /api/v1/market/movers (gainers + losers + spark)
export interface StockMoverWithSpark extends StockMover {
  spark: number[];
}

export interface MoversResponse {
  trade_date: string;
  spark_days: number;
  gainers: StockMoverWithSpark[];
  losers: StockMoverWithSpark[];
}

// /api/v1/model/top-picks
export interface ModelPick {
  code: string;
  name: string;
  pred_label: number;
  confidence: number;
  model_version: string;
  close: number | null;
  pct_chg: number | null;
  turnover: number | null;
  spark: number[];
}

export interface ModelPicksResponse {
  pred_date: string;
  direction: "up" | "down";
  picks: ModelPick[];
}

// /api/v1/stock/search
export interface StockSearchItem {
  code: string;
  name: string;
  exchange: string;
}

// /api/v1/stock/{code}/info
export interface StockInfoBasic {
  code: string;
  name: string;
  exchange: string;
}

export interface StockInfoLatest {
  trade_date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  amount: number;
  pct_chg: number;
  turnover: number;
}

export interface StockInfo {
  basic: StockInfoBasic;
  latest: StockInfoLatest | null;
}

// /api/v1/stock/{code}/daily
export interface DailyBar {
  trade_date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  amount: number;
  pct_chg: number;
  amplitude: number;
  turnover: number;
}

// /api/v1/stock/{code}/features
export interface FeatureRow {
  trade_date: string;
  ma5: number;
  ma10: number;
  ma20: number;
  ma60: number;
  macd_dif: number;
  macd_dea: number;
  macd_bar: number;
  rsi: number;
  boll_upper: number;
  boll_mid: number;
  boll_lower: number;
  boll_width: number;
  atr: number;
  volume_ma5: number;
  volume_ratio: number;
  ret_1d: number;
  ret_5d: number;
  ret_20d: number;
  volatility: number;
  kdj_k: number;
  kdj_d: number;
  kdj_j: number;
}

// /api/v1/reports
export interface ReportPreview {
  code: string;
  name: string;
  report_date: string;
  preview: string;
  model_name: string;
}

// /api/v1/macro/overview
export interface MacroOverview {
  trade_date: string;
  latest: {
    shibor_on: number | null;
    shibor_1y: number | null;
    cpi_yoy: number | null;
    cpi_prev: number | null;
    pmi: number | null;
    pmi_prev: number | null;
    m2: number | null;
    m2_growth: number | null;
  };
  regime: {
    regime_label: string;
    regime_score: number;
    policy_bias: string;
    growth_state: string;
    inflation_state: string;
    liquidity_state: string;
    risk_state: string;
    headline: string;
  };
  takeaways: string[];
}

// /api/v1/macro/series
export interface MacroSeriesRow {
  date: string;
  shibor_on: number | null;
  shibor_1y: number | null;
  cpi_yoy: number | null;
  cpi_prev: number | null;
  pmi: number | null;
  pmi_prev: number | null;
  m2: number | null;
  m2_growth: number | null;
}

// /api/v1/macro/analysis
export interface MacroAnalysis {
  regime: {
    regime_label: string;
    regime_score: number;
    policy_bias: string;
    growth_state: string;
    inflation_state: string;
    liquidity_state: string;
    risk_state: string;
    headline: string;
  };
  takeaways: { title: string; value: string; detail: string }[];
  market_impact: string[];
  sector_rotation: string[];
  next_events: { date: string; event: string; importance: string }[];
  risks: string[];
  conclusion: string;
}
