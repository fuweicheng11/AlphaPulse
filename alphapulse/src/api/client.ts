import type {
  ApiResponse,
  DashboardSummary,
  MarketBreadth,
  MacroOverview,
  MacroSeriesRow,
  ModelPick,
  StockMoverWithSpark,
  MarketIndex,
  Journal,
  SectorRotation,
  SparkLine,
  StockDetail,
  DailyBar,
  StockSearchItem,
  StockInfo,
  StockInfoBasic,
  StockInfoLatest,
  FeatureRow,
  ReportPreview,
} from "@/types/api";

// dev 走 vite proxy（空 baseURL + /api/...）
// prod 走绝对地址（VITE_API_BASE 覆盖，否则回退到本机 8000）
// 之前写死 http://127.0.0.1:8000 会在 dev 直接跨域打后端，绕过 vite proxy，与 vite.config.ts 里的 /api → localhost:8000 冲突。
const API_BASE =
  import.meta.env.VITE_API_BASE ??
  (import.meta.env.DEV ? "" : "http://127.0.0.1:8000");

async function request<T>(path: string, init?: RequestInit, retries = 1): Promise<ApiResponse<T>> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        ...init,
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`${res.status} ${res.statusText} ${text}`);
      }
      return res.json();
    } catch (err: any) {
      if (attempt < retries) {
        // 超时或网络错误自动重试一次
        console.warn(`[API] retry ${attempt + 1}/${retries} ${path}`);
        await new Promise(r => setTimeout(r, 500));
        continue;
      }
      if (err?.name === "TimeoutError") {
        console.warn(`[API] timeout ${path}`);
      } else {
        console.warn(`[API] error ${path}:`, err);
      }
      return { code: -1, message: String(err), data: undefined as unknown as T };
    }
  }
  return { code: -1, message: "max retries", data: undefined as unknown as T };
}

export async function fetchDashboard() {
  return request<DashboardSummary>("/api/v1/market/dashboard");
}

export async function fetchMarketBreadth() {
  return request<MarketBreadth>("/api/v1/market/breadth");
}

export async function fetchIndices() {
  return request<MarketIndex[]>("/api/v1/market/indices");
}

export async function fetchMovers(limit = 5, sparkDays = 20) {
  const params = new URLSearchParams({ limit: String(limit), spark_days: String(sparkDays) });
  return request<{ trade_date: string; gainers: StockMoverWithSpark[]; losers: StockMoverWithSpark[] }>(
    `/api/v1/market/movers?${params.toString()}`
  );
}

export async function fetchModelTopPicks(direction: "up" | "down" = "up", limit = 5, sparkDays = 20) {
  const params = new URLSearchParams({
    direction,
    limit: String(limit),
    spark_days: String(sparkDays),
  });
  return request<{ picks: ModelPick[] }>(`/api/v1/model/top-picks?${params.toString()}`);
}

export async function fetchMacroOverview() {
  return request<MacroOverview>("/api/v1/macro/overview");
}

export async function fetchMacroSeries(months = 24) {
  return request<MacroSeriesRow[]>(`/api/v1/macro/series?months=${months}`);
}

export async function fetchStockDetail(code: string, historyDays = 90, sparkDays = 20) {
  const params = new URLSearchParams({
    code,
    history_days: String(historyDays),
    spark_days: String(sparkDays),
  });
  return request<StockDetail>(`/api/v1/stock/detail?${params.toString()}`);
}

export async function fetchStockDaily(code: string, days = 60) {
  return request<DailyBar[]>(`/api/v1/stock/${encodeURIComponent(code)}/daily?days=${days}`);
}

export async function fetchStockInfo(code: string) {
  // 后端 /api/v1/stock/{code}/info 返回 { basic, latest }
  return request<StockInfo>(`/api/v1/stock/${encodeURIComponent(code)}/info`);
}

export async function fetchStockList(page = 1, pageSize = 50) {
  // SearchWatchlist EmptyState 需要按页拉 HS300 做随机推荐，之前签名没接参数。
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  return request<StockSearchItem[]>(
    `/api/v1/stock/list?${params.toString()}`,
  );
}

export async function fetchStockPredict(code: string) {
  return request<any>(`/api/v1/stock/${encodeURIComponent(code)}/predict`);
}

export async function fetchStockReport(code: string) {
  return request<any>(`/api/v1/report/${encodeURIComponent(code)}`);
}

export async function fetchStockFeatures(code: string, limit = 30) {
  return request<FeatureRow[]>(`/api/v1/stock/${encodeURIComponent(code)}/features?limit=${limit}`);
}

export async function fetchJournals(page = 1, pageSize = 20) {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  return request<{ items: Journal[]; total: number }>(`/api/v1/journal/papers?${params.toString()}`);
}

export async function fetchReports(limit = 20) {
  const params = new URLSearchParams({ limit: String(limit) });
  return request<ReportPreview[]>(`/api/v1/reports?${params.toString()}`);
}

export async function fetchStockSearch(q: string, limit = 20) {
  const params = new URLSearchParams({ q, limit: String(limit) });
  return request<StockSearchItem[]>(`/api/v1/stock/search?${params.toString()}`);
}

export async function fetchSectorRotation() {
  return request<SectorRotation>("/api/v1/market/sectors");
}

export async function fetchAllForPptx() {
  const [
    dashResp,
    breadthResp,
    moversResp,
    picksResp,
    macroResp,
  ] = await Promise.allSettled([
    fetchDashboard(),
    fetchMarketBreadth(),
    fetchMovers(10, 20),
    fetchModelTopPicks("up", 10, 20),
    fetchMacroOverview(),
  ]);

  const dash = dashResp.status === "fulfilled" ? dashResp.value.data : null;
  const breadth = breadthResp.status === "fulfilled" ? breadthResp.value.data : null;
  const movers = moversResp.status === "fulfilled" ? moversResp.value.data : null;
  const picks = picksResp.status === "fulfilled" ? picksResp.value.data : null;
  const macro = macroResp.status === "fulfilled" ? macroResp.value.data : null;

  return {
    dashboard: dash,
    breadth,
    gainers: movers?.gainers ?? [],
    losers: movers?.losers ?? [],
    picks: picks?.picks ?? [],
    macro,
    tradeDate: dash?.latest_pred_date ?? macro?.trade_date ?? new Date().toISOString().slice(0, 10),
  };
}
