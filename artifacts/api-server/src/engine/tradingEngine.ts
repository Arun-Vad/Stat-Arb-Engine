import { logger } from "../lib/logger";
import { blackScholes, randn, type OptionType } from "./blackScholes";
import { fetchCBOEData, type CBOEData } from "./marketData";

export type Strategy = "parity" | "vol_meanrev" | "both";
export type ExecutionMode = "paper" | "live";
export type SignalType = "parity" | "vol_meanrev";

export interface EngineConfig {
  strategy: Strategy;
  entryZScore: number;
  exitZScore: number;
  parityEdgeThreshold: number;
  maxPositionsPerSignal: number;
  maxConcurrentPositions: number;
  contractMultiplier: number;
  startingCapital: number;
  executionMode: ExecutionMode;
  tickIntervalMs: number;
}

export interface OptionQuote {
  id: string;
  type: OptionType;
  strike: number;
  expiry: string;
  bid: number;
  ask: number;
  mid: number;
  impliedVol: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  theoValue: number;
  mispricing: number;
}

export interface MarketSnapshot {
  underlyingSymbol: string;
  spot: number;
  timestamp: string;
  riskFreeRate: number;
  realizedVol: number;
  atmImpliedVol: number;
  chain: OptionQuote[];
}

export interface UnderlyingPoint {
  timestamp: string;
  spot: number;
  realizedVol: number;
  impliedVol: number;
}

export interface Signal {
  id: string;
  timestamp: string;
  type: SignalType;
  description: string;
  edge: number;
  zScore: number;
  confidence: number;
  acted: boolean;
}

export interface Trade {
  id: string;
  timestamp: string;
  signalType: SignalType;
  side: "buy" | "sell";
  instrument: string;
  quantity: number;
  price: number;
  notional: number;
  status: "filled" | "closed";
}

export interface Position {
  id: string;
  openedAt: string;
  signalType: SignalType;
  instrument: string;
  side: "long" | "short";
  quantity: number;
  entryPrice: number;
  markPrice: number;
  unrealizedPnl: number;
  delta: number;
}

interface InternalPosition extends Position {
  strike: number;
  ticksHeld: number;
  exitTarget: number;
}

export interface EngineStatus {
  running: boolean;
  underlyingSymbol: string;
  spot: number;
  baseIv: number;
  dataMode: "live" | "simulated";
  startedAt: string | null;
  uptimeSeconds: number;
  ticksProcessed: number;
  signalsDetected: number;
  tradesExecuted: number;
  openPositions: number;
  config: EngineConfig;
  liveDataSource: string;
  lastLiveFetch: string | null;
}

export interface EquityPoint {
  timestamp: string;
  equity: number;
}

export interface Performance {
  startingCapital: number;
  equity: number;
  realizedPnl: number;
  unrealizedPnl: number;
  totalPnl: number;
  returnPct: number;
  totalTrades: number;
  winningTrades: number;
  winRate: number;
  sharpe: number;
  maxDrawdown: number;
  equityCurve: EquityPoint[];
}

export interface TradeIdea {
  type: SignalType;
  strike: number;
  residual: number;
  callMid?: number;
  putMid?: number;
  fairValue?: number;
  callIv?: number;
  putIv?: number;
  ivZScore?: number;
  recommendation: string;
  expectedPnL: number;
  confidence: number;
  isActive: boolean;
}

export interface DashboardSummary {
  running: boolean;
  executionMode: ExecutionMode;
  strategy: Strategy;
  spot: number;
  underlyingSymbol: string;
  equity: number;
  totalPnl: number;
  returnPct: number;
  dailyPnl: number;
  openPositions: number;
  netDelta: number;
  grossExposure: number;
  signalsLastMinute: number;
  tradesToday: number;
  winRate: number;
}

const SYMBOL = "TSLA";
const RISK_FREE_RATE = 0.045;
const TIME_TO_EXPIRY = 30 / 365;
const NUM_STRIKES_EACH_SIDE = 8;
const STRIKE_SPACING = 5;
const LONG_RUN_IV = 0.65;   // TSLA realized vol ~65%
const TICKS_PER_YEAR = 252 * 100;

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function std(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  const variance =
    values.reduce((a, b) => a + (b - m) * (b - m), 0) / (values.length - 1);
  return Math.sqrt(variance);
}

let idCounter = 0;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

class TradingEngine {
  private config: EngineConfig = {
    strategy: "both",
    entryZScore: 2,
    exitZScore: 0.5,
    parityEdgeThreshold: 0.20,
    maxPositionsPerSignal: 10,
    maxConcurrentPositions: 8,
    contractMultiplier: 100,
    startingCapital: 1_000_000,
    executionMode: "paper",
    tickIntervalMs: 1500,
  };

  private running = true;
  private startedAt: Date | null = new Date();
  private ticksProcessed = 0;
  private signalsDetected = 0;
  private tradesExecuted = 0;

  private spot = 300;   // TSLA default; overwritten by initFromMarket()
  private realizedVol = LONG_RUN_IV;
  private baseIv = LONG_RUN_IV;
  private returns: number[] = [];
  private ivHistory: number[] = [];
  liveDataSource = "Simulated (CBOE pending)";
  lastLiveFetch: string | null = null;
  private dataMode: "live" | "simulated" = "simulated";
  private chainTTE = TIME_TO_EXPIRY; // updated to real DTE on CBOE load

  // per-strike transient parity dislocations (decay each tick)
  private dislocations = new Map<number, number>();

  private chain: OptionQuote[] = [];
  private underlyingHistory: UnderlyingPoint[] = [];
  private signals: Signal[] = [];
  private trades: Trade[] = [];
  private positions: InternalPosition[] = [];
  private equityCurve: EquityPoint[] = [];

  private realizedPnl = 0;
  private closedTrades = 0;
  private winningTrades = 0;

  private timer: NodeJS.Timeout | null = null;

  constructor() {
    this.buildInitialChain();
    this.startLoop();
    // Seed TSLA spot from Yahoo Finance in background; non-blocking
    this.initFromMarket().catch((err) =>
      logger.warn({ err }, "initFromMarket failed; using default spot"),
    );
  }

  private buildChainFromCBOE(data: CBOEData): OptionQuote[] {
    // Pick DTE bucket closest to 30 days (minimum 7 days to avoid expiry-day noise)
    const dtes = [...new Set(data.options.map((o) => o.dte))]
      .filter((d) => d >= 7)
      .sort((a, b) => Math.abs(a - 30) - Math.abs(b - 30));
    const targetDTE = dtes[0];
    if (targetDTE === undefined) return [];

    this.chainTTE = targetDTE / 365;

    // ±15% of spot or ±$60, whichever is wider; only include legs with a real bid
    const rangeUsd = Math.max(60, data.spot * 0.15);
    return data.options
      .filter(
        (o) =>
          o.dte === targetDTE &&
          Math.abs(o.strike - data.spot) <= rangeUsd &&
          o.bid > 0,
      )
      .map((o) => ({
        id: `${o.strike}-${o.type}`,
        type: o.type as OptionType,
        strike: o.strike,
        expiry: o.expiry,
        bid: round(o.bid, 2),
        ask: round(o.ask, 2),
        mid: round(o.mid, 2),
        impliedVol: round(o.iv, 4),
        delta: round(o.delta, 4),
        gamma: round(o.gamma, 6),
        theta: round(o.theta, 4),
        vega: round(o.vega, 4),
        theoValue: round(o.theo, 2),
        mispricing: round(o.mid - o.theo, 2),
      }));
  }

  async initFromMarket(): Promise<void> {
    const data = await fetchCBOEData(SYMBOL);
    if (!data) {
      logger.warn("CBOE fetch failed; staying in simulated mode");
      return;
    }
    this.spot = round(data.spot, 2);
    this.baseIv = data.iv30;
    this.ivHistory.push(this.baseIv);
    this.chain = this.buildChainFromCBOE(data);
    this.dataMode = "live";
    this.liveDataSource = `CBOE Delayed (${data.lastTradeTime})`;
    this.lastLiveFetch = new Date().toISOString();
    logger.info(
      { spot: this.spot, iv30: this.baseIv, chainSize: this.chain.length, dteDays: Math.round(this.chainTTE * 365) },
      "CBOE live chain loaded",
    );

    // Refresh every 30 s — CBOE CDN updates roughly every 15 min during market hours
    setInterval(() => {
      fetchCBOEData(SYMBOL)
        .then((d) => {
          if (!d) return;
          this.spot = round(d.spot, 2);
          this.baseIv = d.iv30;
          this.ivHistory.push(this.baseIv);
          if (this.ivHistory.length > 120) this.ivHistory.shift();
          this.chain = this.buildChainFromCBOE(d);
          this.liveDataSource = `CBOE Delayed (${d.lastTradeTime})`;
          this.lastLiveFetch = new Date().toISOString();
          logger.info({ spot: this.spot, chainSize: this.chain.length }, "CBOE chain refreshed");
        })
        .catch((err) => logger.warn({ err }, "CBOE refresh failed"));
    }, 30_000);
  }

  private get strikes(): number[] {
    if (this.dataMode === "live") {
      const seen = new Set<number>();
      const result: number[] = [];
      for (const q of this.chain) {
        if (!seen.has(q.strike)) { seen.add(q.strike); result.push(q.strike); }
      }
      return result.sort((a, b) => a - b);
    }
    const atm = Math.round(this.spot / STRIKE_SPACING) * STRIKE_SPACING;
    const out: number[] = [];
    for (let i = -NUM_STRIKES_EACH_SIDE; i <= NUM_STRIKES_EACH_SIDE; i += 1) {
      out.push(atm + i * STRIKE_SPACING);
    }
    return out;
  }

  private buildInitialChain(): void {
    this.recomputeChain();
    const now = new Date().toISOString();
    this.equityCurve.push({ timestamp: now, equity: this.config.startingCapital });
  }

  private skewIv(strike: number): number {
    // gentle volatility smile: OTM puts richer
    const moneyness = (strike - this.spot) / this.spot;
    return this.baseIv + Math.max(0, -moneyness) * 0.6 + moneyness * moneyness * 1.2;
  }

  private expiryIso(): string {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  }

  private recomputeChain(): void {
    const chain: OptionQuote[] = [];
    const expiry = this.expiryIso();
    for (const strike of this.strikes) {
      const fairIv = this.skewIv(strike);
      for (const type of ["call", "put"] as OptionType[]) {
        const g = blackScholes(
          type,
          this.spot,
          strike,
          TIME_TO_EXPIRY,
          RISK_FREE_RATE,
          fairIv,
        );
        const theo = g.price;
        const disloc = this.dislocations.get(strike) ?? 0;
        // calls and puts pushed in opposite directions to create parity gaps
        const legSign = type === "call" ? 1 : -1;
        const noise = randn() * 0.05;
        const mid = Math.max(theo + legSign * disloc + noise, 0.05);
        const spread = Math.max(mid * 0.01, 0.1);
        chain.push({
          id: `${strike}-${type}`,
          type,
          strike,
          expiry,
          bid: round(mid - spread / 2, 2),
          ask: round(mid + spread / 2, 2),
          mid: round(mid, 2),
          impliedVol: round(fairIv, 4),
          delta: round(g.delta, 4),
          gamma: round(g.gamma, 6),
          theta: round(g.theta, 4),
          vega: round(g.vega, 4),
          theoValue: round(theo, 2),
          mispricing: round(mid - theo, 2),
        });
      }
    }
    this.chain = chain;
  }

  private atmStrike(): number {
    if (this.dataMode === "live") {
      const avail = this.strikes;
      if (avail.length === 0) return Math.round(this.spot / STRIKE_SPACING) * STRIKE_SPACING;
      return avail.reduce((best, s) =>
        Math.abs(s - this.spot) < Math.abs(best - this.spot) ? s : best,
      );
    }
    return Math.round(this.spot / STRIKE_SPACING) * STRIKE_SPACING;
  }

  private quote(strike: number, type: OptionType): OptionQuote | undefined {
    return this.chain.find((q) => q.strike === strike && q.type === type);
  }

  private straddleMid(strike: number): number {
    const c = this.quote(strike, "call");
    const p = this.quote(strike, "put");
    return (c?.mid ?? 0) + (p?.mid ?? 0);
  }

  private parityResidual(strike: number): number {
    const c = this.quote(strike, "call");
    const p = this.quote(strike, "put");
    if (!c || !p) return 0;
    const tte = this.chainTTE; // real DTE/365 in live mode
    const fair = this.spot - strike * Math.exp(-RISK_FREE_RATE * tte);
    return c.mid - p.mid - fair;
  }

  private startLoop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), this.config.tickIntervalMs);
  }

  private tick(): void {
    this.ticksProcessed += 1;

    if (this.dataMode === "simulated") {
      // 1) evolve the underlying (GBM)
      const dt = 1 / TICKS_PER_YEAR;
      const drift = -0.5 * LONG_RUN_IV * LONG_RUN_IV * dt;
      const shock = LONG_RUN_IV * Math.sqrt(dt) * randn();
      const ret = drift + shock;
      this.spot = round(this.spot * Math.exp(ret), 2);

      this.returns.push(ret);
      if (this.returns.length > 100) this.returns.shift();
      this.realizedVol = round(std(this.returns) * Math.sqrt(TICKS_PER_YEAR), 4);

      // 2) evolve implied vol (mean-reverting + occasional shocks)
      const reversion = 0.05 * (LONG_RUN_IV - this.baseIv);
      let ivShock = randn() * 0.004;
      if (Math.random() < 0.04) ivShock += (Math.random() - 0.5) * 0.06;
      this.baseIv = Math.max(0.05, round(this.baseIv + reversion + ivShock, 4));
      this.ivHistory.push(this.baseIv);
      if (this.ivHistory.length > 120) this.ivHistory.shift();

      // 3) decay parity dislocations and occasionally inject a new one
      for (const [strike, value] of this.dislocations) {
        const decayed = value * 0.82;
        if (Math.abs(decayed) < 0.02) this.dislocations.delete(strike);
        else this.dislocations.set(strike, decayed);
      }
      if (Math.random() < 0.18) {
        const all = this.strikes;
        const strike = all[Math.floor(Math.random() * all.length)]!;
        const magnitude = (0.8 + Math.random() * 2.5) * (Math.random() < 0.5 ? 1 : -1);
        this.dislocations.set(strike, magnitude);
      }

      // 4) rebuild the live option chain from Black-Scholes
      this.recomputeChain();
    }
    // In live mode: spot + chain are set by the CBOE 30-second refresh;
    // the tick loop only drives strategy execution and history recording.

    // 5) run strategy + execution if engine is running
    if (this.running) {
      this.runStrategies();
      this.manageExits();
    }

    // 6) mark positions and update equity history
    this.markPositions();
    this.recordHistory();
  }

  private ivZScore(): number {
    if (this.ivHistory.length < 20) return 0;
    const m = mean(this.ivHistory);
    const s = std(this.ivHistory);
    if (s < 1e-6) return 0;
    return (this.baseIv - m) / s;
  }

  private runStrategies(): void {
    const { strategy } = this.config;
    if (strategy === "parity" || strategy === "both") this.runParity();
    if (strategy === "vol_meanrev" || strategy === "both") this.runVolMeanRev();
  }

  private runParity(): void {
    for (const strike of this.strikes) {
      const residual = this.parityResidual(strike);
      if (Math.abs(residual) < this.config.parityEdgeThreshold) continue;

      const already = this.positions.some(
        (p) => p.signalType === "parity" && p.strike === strike,
      );
      const edge = round(Math.abs(residual), 2);
      const zScore = round(residual / 0.4, 2);
      const acted =
        !already && this.positions.length < this.config.maxConcurrentPositions;

      this.addSignal({
        type: "parity",
        description: `Put-call parity dislocation at ${strike} strike (${
          residual > 0 ? "calls rich" : "puts rich"
        }), residual ${edge.toFixed(2)}`,
        edge,
        zScore,
        confidence: Math.min(0.99, 0.5 + Math.abs(zScore) / 10),
        acted,
      });

      if (acted) this.openParity(strike, residual);
    }
  }

  private runVolMeanRev(): void {
    const z = this.ivZScore();
    if (Math.abs(z) < this.config.entryZScore) return;

    const already = this.positions.some((p) => p.signalType === "vol_meanrev");
    const acted =
      !already && this.positions.length < this.config.maxConcurrentPositions;

    this.addSignal({
      type: "vol_meanrev",
      description: `Implied vol ${
        z > 0 ? "rich" : "cheap"
      } vs mean (IV ${(this.baseIv * 100).toFixed(1)}%), z-score ${z.toFixed(2)} — ${
        z > 0 ? "sell" : "buy"
      } ATM straddle`,
      edge: round(Math.abs(z) * this.atmVega(), 2),
      zScore: round(z, 2),
      confidence: Math.min(0.99, 0.5 + Math.abs(z) / 8),
      acted,
    });

    if (acted) this.openVol(z);
  }

  private atmVega(): number {
    const strike = this.atmStrike();
    const c = this.quote(strike, "call");
    const p = this.quote(strike, "put");
    return (c?.vega ?? 0) + (p?.vega ?? 0);
  }

  private addSignal(input: Omit<Signal, "id" | "timestamp">): void {
    this.signalsDetected += 1;
    this.signals.unshift({
      id: nextId("sig"),
      timestamp: new Date().toISOString(),
      ...input,
      confidence: round(input.confidence, 2),
    });
    if (this.signals.length > 200) this.signals.pop();
  }

  private openParity(strike: number, residual: number): void {
    const qty = this.config.maxPositionsPerSignal;
    const entry = round(Math.abs(residual), 2);
    const side: "long" | "short" = residual > 0 ? "short" : "long";
    const pos: InternalPosition = {
      id: nextId("pos"),
      openedAt: new Date().toISOString(),
      signalType: "parity",
      instrument: `${SYMBOL} ${strike} C/P parity combo`,
      side,
      quantity: qty,
      entryPrice: entry,
      markPrice: entry,
      unrealizedPnl: 0,
      delta: 0,
      strike,
      ticksHeld: 0,
      exitTarget: this.config.parityEdgeThreshold * 0.3,
    };
    this.positions.push(pos);
    this.recordTrade({
      signalType: "parity",
      side: side === "short" ? "sell" : "buy",
      instrument: pos.instrument,
      quantity: qty,
      price: entry,
      status: "filled",
    });
  }

  private openVol(z: number): void {
    const strike = this.atmStrike();
    const qty = this.config.maxPositionsPerSignal;
    const entry = round(this.straddleMid(strike), 2);
    const side: "long" | "short" = z > 0 ? "short" : "long";
    const pos: InternalPosition = {
      id: nextId("pos"),
      openedAt: new Date().toISOString(),
      signalType: "vol_meanrev",
      instrument: `${SYMBOL} ${strike} ATM straddle`,
      side,
      quantity: qty,
      entryPrice: entry,
      markPrice: entry,
      unrealizedPnl: 0,
      delta: 0,
      strike,
      ticksHeld: 0,
      exitTarget: this.config.exitZScore,
    };
    this.positions.push(pos);
    this.recordTrade({
      signalType: "vol_meanrev",
      side: side === "short" ? "sell" : "buy",
      instrument: pos.instrument,
      quantity: qty,
      price: entry,
      status: "filled",
    });
  }

  private markPositions(): void {
    for (const pos of this.positions) {
      pos.ticksHeld += 1;
      if (pos.signalType === "parity") {
        const mark = round(Math.abs(this.parityResidual(pos.strike)), 2);
        pos.markPrice = mark;
        // entered to capture convergence of the spread toward zero
        pos.unrealizedPnl = round(
          (pos.entryPrice - mark) *
            pos.quantity *
            this.config.contractMultiplier,
          0,
        );
        const c = this.quote(pos.strike, "call");
        const p = this.quote(pos.strike, "put");
        const sign = pos.side === "short" ? -1 : 1;
        pos.delta = round(
          ((c?.delta ?? 0) + (p?.delta ?? 0)) * pos.quantity * sign,
          2,
        );
      } else {
        const mark = round(this.straddleMid(pos.strike), 2);
        pos.markPrice = mark;
        const dir = pos.side === "short" ? 1 : -1;
        pos.unrealizedPnl = round(
          dir *
            (pos.entryPrice - mark) *
            pos.quantity *
            this.config.contractMultiplier,
          0,
        );
        const c = this.quote(pos.strike, "call");
        const p = this.quote(pos.strike, "put");
        const sign = pos.side === "short" ? -1 : 1;
        pos.delta = round(
          ((c?.delta ?? 0) + (p?.delta ?? 0)) * pos.quantity * sign,
          2,
        );
      }
    }
  }

  private manageExits(): void {
    const z = this.ivZScore();
    const remaining: InternalPosition[] = [];
    for (const pos of this.positions) {
      let shouldClose = false;
      if (pos.signalType === "parity") {
        if (pos.markPrice <= pos.exitTarget || pos.ticksHeld > 40) {
          shouldClose = true;
        }
      } else if (Math.abs(z) < pos.exitTarget || pos.ticksHeld > 60) {
        shouldClose = true;
      }

      if (shouldClose) this.closePosition(pos);
      else remaining.push(pos);
    }
    this.positions = remaining;
  }

  private closePosition(pos: InternalPosition): void {
    this.realizedPnl = round(this.realizedPnl + pos.unrealizedPnl, 0);
    this.closedTrades += 1;
    if (pos.unrealizedPnl > 0) this.winningTrades += 1;
    this.recordTrade({
      signalType: pos.signalType,
      side: pos.side === "short" ? "buy" : "sell",
      instrument: pos.instrument,
      quantity: pos.quantity,
      price: pos.markPrice,
      status: "closed",
    });
  }

  private recordTrade(input: {
    signalType: SignalType;
    side: "buy" | "sell";
    instrument: string;
    quantity: number;
    price: number;
    status: "filled" | "closed";
  }): void {
    this.tradesExecuted += 1;
    this.trades.unshift({
      id: nextId("trd"),
      timestamp: new Date().toISOString(),
      notional: round(
        input.price * input.quantity * this.config.contractMultiplier,
        0,
      ),
      ...input,
    });
    if (this.trades.length > 200) this.trades.pop();
  }

  private recordHistory(): void {
    const now = new Date().toISOString();
    this.underlyingHistory.push({
      timestamp: now,
      spot: this.spot,
      realizedVol: this.realizedVol,
      impliedVol: this.baseIv,
    });
    if (this.underlyingHistory.length > 300) this.underlyingHistory.shift();

    this.equityCurve.push({ timestamp: now, equity: this.equity() });
    if (this.equityCurve.length > 500) this.equityCurve.shift();
  }

  private unrealizedPnl(): number {
    return this.positions.reduce((a, p) => a + p.unrealizedPnl, 0);
  }

  private equity(): number {
    return round(
      this.config.startingCapital + this.realizedPnl + this.unrealizedPnl(),
      0,
    );
  }

  // ---- public API ----

  getStatus(): EngineStatus {
    return {
      running: this.running,
      underlyingSymbol: SYMBOL,
      spot: this.spot,
      baseIv: this.baseIv,
      dataMode: this.dataMode,
      startedAt: this.startedAt ? this.startedAt.toISOString() : null,
      uptimeSeconds: this.startedAt
        ? Math.floor((Date.now() - this.startedAt.getTime()) / 1000)
        : 0,
      ticksProcessed: this.ticksProcessed,
      signalsDetected: this.signalsDetected,
      tradesExecuted: this.tradesExecuted,
      openPositions: this.positions.length,
      config: { ...this.config },
      liveDataSource: this.liveDataSource,
      lastLiveFetch: this.lastLiveFetch,
    };
  }

  start(): EngineStatus {
    if (!this.running) {
      this.running = true;
      this.startedAt = new Date();
      logger.info("Trading engine started");
    }
    return this.getStatus();
  }

  stop(): EngineStatus {
    this.running = false;
    logger.info("Trading engine stopped");
    return this.getStatus();
  }

  reset(): EngineStatus {
    this.positions = [];
    this.trades = [];
    this.signals = [];
    this.realizedPnl = 0;
    this.closedTrades = 0;
    this.winningTrades = 0;
    this.tradesExecuted = 0;
    this.signalsDetected = 0;
    this.ticksProcessed = 0;
    this.equityCurve = [
      { timestamp: new Date().toISOString(), equity: this.config.startingCapital },
    ];
    this.startedAt = new Date();
    logger.info("Trading engine reset");
    return this.getStatus();
  }

  updateConfig(update: Partial<EngineConfig>): EngineStatus {
    const prevInterval = this.config.tickIntervalMs;
    const prevCapital = this.config.startingCapital;
    const clamp = (v: number, min: number, max: number) =>
      Math.min(Math.max(v, min), max);
    const sanitized: Partial<EngineConfig> = { ...update };
    if (sanitized.tickIntervalMs !== undefined)
      sanitized.tickIntervalMs = clamp(sanitized.tickIntervalMs, 250, 10000);
    if (sanitized.entryZScore !== undefined)
      sanitized.entryZScore = clamp(sanitized.entryZScore, 0.1, 10);
    if (sanitized.exitZScore !== undefined)
      sanitized.exitZScore = clamp(sanitized.exitZScore, 0, 10);
    if (sanitized.parityEdgeThreshold !== undefined)
      sanitized.parityEdgeThreshold = clamp(sanitized.parityEdgeThreshold, 0.01, 50);
    if (sanitized.maxPositionsPerSignal !== undefined)
      sanitized.maxPositionsPerSignal = Math.round(
        clamp(sanitized.maxPositionsPerSignal, 1, 1000),
      );
    if (sanitized.maxConcurrentPositions !== undefined)
      sanitized.maxConcurrentPositions = Math.round(
        clamp(sanitized.maxConcurrentPositions, 1, 100),
      );
    if (sanitized.contractMultiplier !== undefined)
      sanitized.contractMultiplier = clamp(sanitized.contractMultiplier, 1, 1000);
    if (sanitized.startingCapital !== undefined)
      sanitized.startingCapital = clamp(
        sanitized.startingCapital,
        1000,
        1_000_000_000,
      );
    this.config = { ...this.config, ...sanitized };
    update = sanitized;
    if (
      update.startingCapital !== undefined &&
      update.startingCapital !== prevCapital &&
      this.positions.length === 0 &&
      this.realizedPnl === 0
    ) {
      this.equityCurve = [
        {
          timestamp: new Date().toISOString(),
          equity: this.config.startingCapital,
        },
      ];
    }
    if (
      update.tickIntervalMs !== undefined &&
      update.tickIntervalMs !== prevInterval
    ) {
      this.startLoop();
    }
    return this.getStatus();
  }

  getSnapshot(): MarketSnapshot {
    const atm = this.quote(this.atmStrike(), "call");
    return {
      underlyingSymbol: SYMBOL,
      spot: this.spot,
      timestamp: new Date().toISOString(),
      riskFreeRate: RISK_FREE_RATE,
      realizedVol: this.realizedVol,
      atmImpliedVol: atm?.impliedVol ?? this.baseIv,
      chain: this.chain,
    };
  }

  getUnderlyingHistory(): UnderlyingPoint[] {
    return [...this.underlyingHistory];
  }

  getSignals(): Signal[] {
    return [...this.signals];
  }

  getTrades(): Trade[] {
    return [...this.trades];
  }

  getPositions(): Position[] {
    return this.positions.map((p) => ({
      id: p.id,
      openedAt: p.openedAt,
      signalType: p.signalType,
      instrument: p.instrument,
      side: p.side,
      quantity: p.quantity,
      entryPrice: p.entryPrice,
      markPrice: p.markPrice,
      unrealizedPnl: p.unrealizedPnl,
      delta: p.delta,
    }));
  }

  private sharpe(): number {
    if (this.equityCurve.length < 3) return 0;
    const rets: number[] = [];
    for (let i = 1; i < this.equityCurve.length; i += 1) {
      const prev = this.equityCurve[i - 1]!.equity;
      const cur = this.equityCurve[i]!.equity;
      if (prev !== 0) rets.push((cur - prev) / prev);
    }
    const s = std(rets);
    if (s < 1e-9) return 0;
    return round((mean(rets) / s) * Math.sqrt(TICKS_PER_YEAR), 2);
  }

  private maxDrawdown(): number {
    let peak = -Infinity;
    let maxDd = 0;
    for (const point of this.equityCurve) {
      if (point.equity > peak) peak = point.equity;
      if (peak > 0) {
        const dd = (peak - point.equity) / peak;
        if (dd > maxDd) maxDd = dd;
      }
    }
    return round(maxDd * 100, 2);
  }

  getPerformance(): Performance {
    const unrealized = round(this.unrealizedPnl(), 0);
    const equity = this.equity();
    const totalPnl = round(this.realizedPnl + unrealized, 0);
    return {
      startingCapital: this.config.startingCapital,
      equity,
      realizedPnl: this.realizedPnl,
      unrealizedPnl: unrealized,
      totalPnl,
      returnPct: round((totalPnl / this.config.startingCapital) * 100, 3),
      totalTrades: this.closedTrades,
      winningTrades: this.winningTrades,
      winRate:
        this.closedTrades > 0
          ? round((this.winningTrades / this.closedTrades) * 100, 1)
          : 0,
      sharpe: this.sharpe(),
      maxDrawdown: this.maxDrawdown(),
      equityCurve: [...this.equityCurve],
    };
  }

  private dailyPnl(): number {
    const cutoff = Date.now() - 60_000;
    const ref = this.equityCurve.find(
      (p) => new Date(p.timestamp).getTime() >= cutoff,
    );
    if (!ref) return 0;
    return round(this.equity() - ref.equity, 0);
  }

  getTradeIdeas(): TradeIdea[] {
    const ideas: TradeIdea[] = [];
    const z = this.ivZScore();
    const threshold = this.config.parityEdgeThreshold;

    // Parity deviations
    for (const strike of this.strikes) {
      const residual = this.parityResidual(strike);
      if (Math.abs(residual) < threshold) continue;
      const call = this.quote(strike, "call");
      const put = this.quote(strike, "put");
      const callMid = call?.mid ?? 0;
      const putMid = put?.mid ?? 0;
      const fair = this.spot - strike * Math.exp(-RISK_FREE_RATE * TIME_TO_EXPIRY);
      const isActive = this.positions.some(
        (p) => p.signalType === "parity" && p.strike === strike,
      );
      const expectedPnL = round(
        Math.abs(residual) * this.config.maxPositionsPerSignal * this.config.contractMultiplier,
        0,
      );
      const confidence = round(Math.min(0.99, 0.5 + Math.abs(residual) / 10), 2);
      ideas.push({
        type: "parity",
        strike,
        residual: round(residual, 2),
        callMid: round(callMid, 2),
        putMid: round(putMid, 2),
        fairValue: round(fair, 2),
        callIv: call?.impliedVol,
        putIv: put?.impliedVol,
        recommendation:
          residual > 0
            ? `Sell ${strike} call / Buy ${strike} put + ${SYMBOL} stock (synthetic short) to capture ${expectedPnL} convergence`
            : `Buy ${strike} call / Sell ${strike} put + short ${SYMBOL} stock (synthetic long) to capture ${expectedPnL} convergence`,
        expectedPnL,
        confidence,
        isActive,
      });
    }

    // Vol mean-reversion
    if (Math.abs(z) >= this.config.entryZScore) {
      const strike = this.atmStrike();
      const call = this.quote(strike, "call");
      const put = this.quote(strike, "put");
      const isActive = this.positions.some((p) => p.signalType === "vol_meanrev");
      const vega = (call?.vega ?? 0) + (put?.vega ?? 0);
      const expectedPnL = round(
        Math.abs(z) * vega * this.config.maxPositionsPerSignal * this.config.contractMultiplier,
        0,
      );
      const confidence = round(Math.min(0.99, 0.5 + Math.abs(z) / 8), 2);
      ideas.push({
        type: "vol_meanrev",
        strike,
        residual: round(z, 2),
        callIv: call?.impliedVol,
        putIv: put?.impliedVol,
        ivZScore: round(z, 2),
        recommendation:
          z > 0
            ? `Sell ${strike} ATM straddle (IV rich at ${(this.baseIv * 100).toFixed(1)}%) — expect ${expectedPnL} as vol reverts to mean`
            : `Buy ${strike} ATM straddle (IV cheap at ${(this.baseIv * 100).toFixed(1)}%) — expect ${expectedPnL} as vol reverts to mean`,
        expectedPnL,
        confidence,
        isActive,
      });
    }

    // Sort by expected PnL descending
    ideas.sort((a, b) => b.expectedPnL - a.expectedPnL);
    return ideas.slice(0, 10);
  }

  getDashboardSummary(): DashboardSummary {
    const perf = this.getPerformance();
    const netDelta = round(
      this.positions.reduce((a, p) => a + p.delta, 0),
      2,
    );
    const grossExposure = round(
      this.positions.reduce(
        (a, p) =>
          a + Math.abs(p.markPrice * p.quantity * this.config.contractMultiplier),
        0,
      ),
      0,
    );
    const cutoff = Date.now() - 60_000;
    const signalsLastMinute = this.signals.filter(
      (s) => new Date(s.timestamp).getTime() >= cutoff,
    ).length;
    return {
      running: this.running,
      executionMode: this.config.executionMode,
      strategy: this.config.strategy,
      spot: this.spot,
      underlyingSymbol: SYMBOL,
      equity: perf.equity,
      totalPnl: perf.totalPnl,
      returnPct: perf.returnPct,
      dailyPnl: this.dailyPnl(),
      openPositions: this.positions.length,
      netDelta,
      grossExposure,
      signalsLastMinute,
      tradesToday: this.tradesExecuted,
      winRate: perf.winRate,
    };
  }
}

export const tradingEngine = new TradingEngine();
