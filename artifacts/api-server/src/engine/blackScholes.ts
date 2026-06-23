export type OptionType = "call" | "put";

export interface Greeks {
  price: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
}

function normCdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804014327 * Math.exp((-x * x) / 2);
  const p =
    d *
    t *
    (0.3193815 +
      t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}

function normPdf(x: number): number {
  return 0.3989422804014327 * Math.exp((-x * x) / 2);
}

/**
 * Black-Scholes price and greeks for a European option.
 * sigma is annualized volatility, T is time to expiry in years, r is the
 * continuously-compounded risk-free rate.
 */
export function blackScholes(
  type: OptionType,
  spot: number,
  strike: number,
  timeToExpiry: number,
  rate: number,
  sigma: number,
): Greeks {
  const T = Math.max(timeToExpiry, 1e-6);
  const vol = Math.max(sigma, 1e-4);
  const sqrtT = Math.sqrt(T);
  const d1 =
    (Math.log(spot / strike) + (rate + 0.5 * vol * vol) * T) / (vol * sqrtT);
  const d2 = d1 - vol * sqrtT;
  const discount = Math.exp(-rate * T);

  let price: number;
  let delta: number;
  if (type === "call") {
    price = spot * normCdf(d1) - strike * discount * normCdf(d2);
    delta = normCdf(d1);
  } else {
    price = strike * discount * normCdf(-d2) - spot * normCdf(-d1);
    delta = normCdf(d1) - 1;
  }

  const gamma = normPdf(d1) / (spot * vol * sqrtT);
  // vega per 1% change in vol
  const vega = (spot * normPdf(d1) * sqrtT) / 100;

  const thetaAnnual =
    type === "call"
      ? -(spot * normPdf(d1) * vol) / (2 * sqrtT) -
        rate * strike * discount * normCdf(d2)
      : -(spot * normPdf(d1) * vol) / (2 * sqrtT) +
        rate * strike * discount * normCdf(-d2);
  // theta per calendar day
  const theta = thetaAnnual / 365;

  return {
    price: Math.max(price, 0),
    delta,
    gamma,
    theta,
    vega,
  };
}

/** Standard normal sample via Box-Muller. */
export function randn(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
