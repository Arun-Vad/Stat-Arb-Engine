import { logger } from "../lib/logger";

export interface YahooOption {
  contractSymbol: string;
  strike: number;
  expiration: string;
  lastPrice: number;
  bid: number;
  ask: number;
  change: number;
  percentChange: number;
  volume: number;
  openInterest: number;
  impliedVolatility: number;
  inTheMoney: boolean;
  contractSize: string;
  currency: string;
}

export interface YahooOptionChain {
  underlyingSymbol: string;
  expirationDate: number;
  calls: YahooOption[];
  puts: YahooOption[];
  hasMiniOptions: boolean;
}

export interface RealMarketData {
  symbol: string;
  spot: number;
  timestamp: string;
  regularMarketPrice: number;
  regularMarketChange: number;
  regularMarketChangePercent: number;
  optionsChain: YahooOptionChain[];
}

/**
 * Fetches the latest spot price for a symbol from Yahoo Finance v8 chart API.
 * Returns the regularMarketPrice (last trade price) and exchange metadata.
 * Uses query2.finance.yahoo.com which allows unauthenticated server-side access.
 */
export async function fetchSpotPrice(symbol: string): Promise<{
  price: number;
  exchange: string;
  timezone: string;
  currency: string;
  marketTime: string;
} | null> {
  try {
    const url = `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1m&range=1d`;
    const resp = await fetch(url, {
      headers: {
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });
    if (!resp.ok) {
      logger.warn({ status: resp.status, symbol }, "Yahoo Finance v8 returned non-OK");
      return null;
    }
    const json = await resp.json() as any;
    const meta = json?.chart?.result?.[0]?.meta;
    if (!meta || !meta.regularMarketPrice) {
      logger.warn({ symbol }, "No regularMarketPrice in Yahoo Finance v8 response");
      return null;
    }
    return {
      price: meta.regularMarketPrice as number,
      exchange: (meta.fullExchangeName ?? meta.exchangeName ?? "Unknown") as string,
      timezone: (meta.exchangeTimezoneName ?? "UTC") as string,
      currency: (meta.currency ?? "USD") as string,
      marketTime: new Date((meta.regularMarketTime as number) * 1000).toISOString(),
    };
  } catch (err) {
    logger.error({ err, symbol }, "Failed to fetch spot price from Yahoo Finance");
    return null;
  }
}

/** @deprecated Use fetchSpotPrice instead. Kept for compatibility. */
export async function fetchRealMarketData(symbol: string): Promise<RealMarketData | null> {
  const spot = await fetchSpotPrice(symbol);
  if (!spot) return null;
  return {
    symbol,
    spot: spot.price,
    timestamp: spot.marketTime,
    regularMarketPrice: spot.price,
    regularMarketChange: 0,
    regularMarketChangePercent: 0,
    optionsChain: [],
  };
}

export function computeRealDeviations(data: RealMarketData): {
  parityDeviations: ParityDeviation[];
  volDeviations: VolDeviation[];
} {
  const chain = data.optionsChain[0];
  if (!chain) return { parityDeviations: [], volDeviations: [] };

  const spot = data.spot;
  const tte = 30 / 365; // ~30 days
  const rf = 0.045;

  // Build strike map
  const callsByStrike = new Map<number, YahooOption>();
  const putsByStrike = new Map<number, YahooOption>();
  for (const c of chain.calls) callsByStrike.set(c.strike, c);
  for (const p of chain.puts) putsByStrike.set(p.strike, p);

  const parityDeviations: ParityDeviation[] = [];
  const volDeviations: VolDeviation[] = [];

  // Put-call parity: C - P = S - K*exp(-rT)
  for (const [strike, call] of callsByStrike) {
    const put = putsByStrike.get(strike);
    if (!put) continue;
    const callMid = (call.bid + call.ask) / 2;
    const putMid = (put.bid + put.ask) / 2;
    const fair = spot - strike * Math.exp(-rf * tte);
    const residual = callMid - putMid - fair;
    const threshold = Math.max(0.1, spot * 0.001);

    if (Math.abs(residual) > threshold) {
      parityDeviations.push({
        strike,
        callMid,
        putMid,
        residual,
        fairValue: fair,
        callIv: call.impliedVolatility,
        putIv: put.impliedVolatility,
        volume: (call.volume ?? 0) + (put.volume ?? 0),
        openInterest: (call.openInterest ?? 0) + (put.openInterest ?? 0),
        recommendation: residual > 0
          ? "Sell call / Buy put + stock (synthetic short)"
          : "Buy call / Sell put + stock (synthetic long)",
        expectedPnL: Math.abs(residual) * 100,
        confidence: Math.min(0.99, 0.3 + Math.abs(residual) / spot * 100),
      });
    }
  }

  // Volatility deviation: compare call vs put IV
  for (const [strike, call] of callsByStrike) {
    const put = putsByStrike.get(strike);
    if (!put) continue;
    const ivDiff = call.impliedVolatility - put.impliedVolatility;
    const avgIv = (call.impliedVolatility + put.impliedVolatility) / 2;
    if (Math.abs(ivDiff) > 0.05 && avgIv > 0.01) {
      volDeviations.push({
        strike,
        callIv: call.impliedVolatility,
        putIv: put.impliedVolatility,
        ivDiff,
        avgIv,
        callVolume: call.volume ?? 0,
        putVolume: put.volume ?? 0,
        recommendation: ivDiff > 0
          ? "Sell call spread / Buy put spread (call IV rich)"
          : "Buy call spread / Sell put spread (put IV rich)",
        expectedPnL: Math.abs(ivDiff) * 1000,
        confidence: Math.min(0.99, 0.3 + Math.abs(ivDiff) * 5),
      });
    }
  }

  // Sort by expected PnL descending
  parityDeviations.sort((a, b) => b.expectedPnL - a.expectedPnL);
  volDeviations.sort((a, b) => b.expectedPnL - a.expectedPnL);

  return { parityDeviations, volDeviations };
}

// ─── CBOE delayed-quote types & fetcher ──────────────────────────────────────

export interface CBOEOption {
  option: string;       // raw symbol e.g. "TSLA260729C00395000"
  type: "call" | "put";
  strike: number;
  expiry: string;       // YYYY-MM-DD
  dte: number;          // calendar days to expiry
  bid: number;
  ask: number;
  mid: number;
  iv: number;           // decimal (0.47 = 47%)
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  theo: number;
  volume: number;
  openInterest: number;
}

export interface CBOEData {
  symbol: string;
  spot: number;
  iv30: number;           // 30-day ATM IV, decimal
  lastTradeTime: string;  // ISO string from CBOE
  options: CBOEOption[];
}

/**
 * Fetches TSLA (or any symbol) delayed options data from CBOE's public CDN.
 * No API key required. Updates roughly every 15 minutes during market hours.
 * Returns null on network error or unexpected response shape.
 */
export async function fetchCBOEData(symbol: string): Promise<CBOEData | null> {
  try {
    const url = `https://cdn.cboe.com/api/global/delayed_quotes/options/${encodeURIComponent(symbol)}.json`;
    const resp = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; stat-arb-engine/1.0)",
        "Accept": "application/json",
      },
    });
    if (!resp.ok) {
      logger.warn({ status: resp.status, symbol }, "CBOE delayed-quote fetch failed");
      return null;
    }
    const json = await resp.json() as any;
    const d = json?.data;
    if (!d || !d.current_price) {
      logger.warn({ symbol }, "CBOE response missing current_price");
      return null;
    }

    const spot: number = d.current_price;
    const now = new Date();

    // UTC-normalized today for DTE comparisons (avoids time-of-day off-by-one)
    const todayUTC = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

    const options: CBOEOption[] = [];
    let dropped = 0;
    for (const o of d.options ?? []) {
      // OCC root may contain digits (e.g. adjusted options like "TSLA1")
      const m = (o.option as string).match(/^([A-Z0-9]+)(\d{6})([CP])(\d{8})$/);
      if (!m) { dropped++; continue; }
      const [, , yymmdd, cp, kStr] = m;
      const yr = 2000 + parseInt(yymmdd.slice(0, 2), 10);
      const mo = parseInt(yymmdd.slice(2, 4), 10);
      const dy = parseInt(yymmdd.slice(4, 6), 10);
      // calendar-day diff: UTC boundaries, ceil so today-expiry = DTE 0
      const expiryUTC = Date.UTC(yr, mo - 1, dy);
      const dte = Math.ceil((expiryUTC - todayUTC) / (1000 * 86_400));
      const strike = parseInt(kStr, 10) / 1000;
      const bid: number = o.bid ?? 0;
      const ask: number = o.ask ?? 0;
      const expiry = `${yr}-${String(mo).padStart(2, "0")}-${String(dy).padStart(2, "0")}`;
      options.push({
        option: o.option as string,
        type: cp === "C" ? "call" : "put",
        strike,
        expiry,
        dte,
        bid,
        ask,
        mid: (bid + ask) / 2,
        iv: o.iv ?? 0,               // already decimal from CBOE
        delta: o.delta ?? 0,
        gamma: o.gamma ?? 0,
        theta: o.theta ?? 0,
        vega: o.vega ?? 0,
        theo: o.theo ?? 0,
        volume: o.volume ?? 0,
        openInterest: o.open_interest ?? 0,
      });
    }

    if (dropped > 0) logger.warn({ dropped, total: options.length + dropped, symbol }, "CBOE: some contracts dropped (OCC parse failure)");

    return {
      symbol: (d.symbol as string | undefined) ?? symbol,
      spot,
      iv30: (d.iv30 as number) / 100,   // CBOE stores as % (47.1 → 0.471)
      lastTradeTime: (d.last_trade_time as string | undefined) ?? now.toISOString(),
      options,
    };
  } catch (err) {
    logger.error({ err, symbol }, "CBOE fetch error");
    return null;
  }
}

export interface ParityDeviation {
  strike: number;
  callMid: number;
  putMid: number;
  residual: number;
  fairValue: number;
  callIv: number;
  putIv: number;
  volume: number;
  openInterest: number;
  recommendation: string;
  expectedPnL: number;
  confidence: number;
}

export interface VolDeviation {
  strike: number;
  callIv: number;
  putIv: number;
  ivDiff: number;
  avgIv: number;
  callVolume: number;
  putVolume: number;
  recommendation: string;
  expectedPnL: number;
  confidence: number;
}
