import { Router, type IRouter } from "express";
import {
  GetEngineStatusResponse,
  StartEngineResponse,
  StopEngineResponse,
  ResetEngineResponse,
  UpdateEngineConfigBody,
  UpdateEngineConfigResponse,
  GetMarketSnapshotResponse,
  GetUnderlyingHistoryResponse,
  GetSignalsResponse,
  GetTradesResponse,
  GetPositionsResponse,
  GetPerformanceResponse,
  GetDashboardSummaryResponse,
} from "@workspace/api-zod";
import { tradingEngine } from "../engine/tradingEngine";
import { fetchRealMarketData } from "../engine/marketData";

const router: IRouter = Router();

type Handler = (req: Parameters<Parameters<IRouter["get"]>[1]>[0]) => unknown;

function send(handler: Handler) {
  return (
    req: Parameters<Parameters<IRouter["get"]>[1]>[0],
    res: Parameters<Parameters<IRouter["get"]>[1]>[1],
  ) => {
    try {
      res.json(handler(req));
    } catch (err) {
      req.log?.error({ err }, "Trading endpoint failed");
      res.status(500).json({ error: "Internal engine error" });
    }
  };
}

router.get(
  "/engine/status",
  send(() => GetEngineStatusResponse.parse(tradingEngine.getStatus())),
);

router.post(
  "/engine/start",
  send(() => StartEngineResponse.parse(tradingEngine.start())),
);

router.post(
  "/engine/stop",
  send(() => StopEngineResponse.parse(tradingEngine.stop())),
);

router.post(
  "/engine/reset",
  send(() => ResetEngineResponse.parse(tradingEngine.reset())),
);

router.put("/engine/config", (req, res) => {
  const parsed = UpdateEngineConfigBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid engine configuration" });
    return;
  }
  try {
    const status = tradingEngine.updateConfig(parsed.data);
    res.json(UpdateEngineConfigResponse.parse(status));
  } catch (err) {
    req.log?.error({ err }, "Engine config update failed");
    res.status(500).json({ error: "Internal engine error" });
  }
});

router.get(
  "/market/snapshot",
  send(() => GetMarketSnapshotResponse.parse(tradingEngine.getSnapshot())),
);

router.get(
  "/market/underlying-history",
  send(() =>
    GetUnderlyingHistoryResponse.parse(tradingEngine.getUnderlyingHistory()),
  ),
);

router.get(
  "/signals",
  send(() => GetSignalsResponse.parse(tradingEngine.getSignals())),
);

router.get(
  "/trades",
  send(() => GetTradesResponse.parse(tradingEngine.getTrades())),
);

router.get(
  "/positions",
  send(() => GetPositionsResponse.parse(tradingEngine.getPositions())),
);

router.get(
  "/performance",
  send(() => GetPerformanceResponse.parse(tradingEngine.getPerformance())),
);

router.get(
  "/dashboard/summary",
  send(() =>
    GetDashboardSummaryResponse.parse(tradingEngine.getDashboardSummary()),
  ),
);

router.get("/market/real", async (req, res) => {
  try {
    const symbol = typeof req.query.symbol === "string" ? req.query.symbol : "SPY";
    const data = await fetchRealMarketData(symbol);
    if (!data) {
      res.status(503).json({ error: "Market data unavailable" });
      return;
    }
    res.json(data);
  } catch (err) {
    req.log?.error({ err }, "Real market data fetch failed");
    res.status(500).json({ error: "Internal engine error" });
  }
});

router.get("/trade-ideas", send(() => tradingEngine.getTradeIdeas()));

export default router;
