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
