export interface BlackScholesParams {
  spot: number; // Current stock price S_0 in [65, 145]
  strike: number; // Strike price K in [80, 120]
  sigma: number; // Volatility in [0.10, 0.55]
  rate: number; // Risk-free rate r in [0.01, 0.12]
  tau: number; // Manual time-to-maturity T - t in [0.01, 1.0]
  autoSweep: boolean; // Sweep t from 0 -> T (tau: 1.0 -> 0.01)
}

export interface BlackScholesGreeks {
  price: number;
  delta: number;
  gamma: number;
  theta: number;
  intrinsic: number;
  timeValue: number;
  d1: number;
  d2: number;
}

export interface BlackScholesCurvePoint {
  s: number;
  payoff: number;
  callPrice: number;
  fdPrice: number;
  delta: number;
}

export interface GbmPath {
  values: number[];
  itm: boolean;
}

export interface LognormalPdfPoint {
  s: number;
  density: number;
}

export interface BlackScholesFrameState {
  spot: number;
  strike: number;
  sigma: number;
  rate: number;
  t: number;
  T: number;
  tau: number;
  bsPrice: number;
  mcPrice: number;
  fdPrice: number;
  delta: number;
  gamma: number;
  timeValue: number;
  intrinsic: number;
  itmCount: number;
  totalPaths: number;
  paths: GbmPath[];
  lognormalPdf: LognormalPdfPoint[];
  curve: BlackScholesCurvePoint[];
}

export const BS_S_MIN = 50;
export const BS_S_MAX = 155;
export const BS_CURVE_N = 46;
export const BS_PATH_COUNT = 38;
export const BS_PATH_STEPS = 44;
export const BS_T_MATURITY = 1.0;

/**
 * Standard normal CDF N(x) using Abramowitz & Stegun 7.1.26 approximation (error < 1.5e-7).
 */
export function normCdf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const z = Math.abs(x) / Math.SQRT2;
  const p = 0.3275911;
  const t = 1.0 / (1.0 + p * z);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const erf =
    1.0 -
    (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-z * z);
  return 0.5 * (1.0 + sign * erf);
}

export function normPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2.0 * Math.PI);
}

export function blackScholesCall(
  S: number,
  K: number,
  r: number,
  sigma: number,
  tau: number,
): BlackScholesGreeks {
  const safeS = Math.max(1e-6, S);
  const safeTau = Math.max(1e-5, tau);
  const intrinsic = Math.max(0, safeS - K);

  if (tau <= 1e-4) {
    const delta = safeS > K ? 1 : safeS < K ? 0 : 0.5;
    return {
      price: intrinsic,
      delta,
      gamma: 0,
      theta: 0,
      intrinsic,
      timeValue: 0,
      d1: safeS >= K ? 10 : -10,
      d2: safeS >= K ? 10 : -10,
    };
  }

  const sqrtTau = Math.sqrt(safeTau);
  const volSqrtTau = sigma * sqrtTau;
  const d1 =
    (Math.log(safeS / K) + (r + 0.5 * sigma * sigma) * safeTau) / volSqrtTau;
  const d2 = d1 - volSqrtTau;
  const discK = K * Math.exp(-r * safeTau);
  const nd1 = normCdf(d1);
  const nd2 = normCdf(d2);
  const price = Math.max(intrinsic, safeS * nd1 - discK * nd2);
  const gamma = normPdf(d1) / (safeS * volSqrtTau);
  const theta =
    -(safeS * normPdf(d1) * sigma) / (2.0 * sqrtTau) - r * discK * nd2;

  return {
    price,
    delta: nd1,
    gamma,
    theta,
    intrinsic,
    timeValue: Math.max(0, price - intrinsic),
    d1,
    d2,
  };
}

// Deterministic Mulberry32 PRNG + Box-Muller normals for smooth reproducible paths
function createSeededNormals(seed: number, count: number): Float64Array {
  let a = seed >>> 0;
  const nextU = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = new Float64Array(count);
  for (let i = 0; i < count; i += 2) {
    const u1 = Math.max(1e-9, nextU());
    const u2 = nextU();
    const r = Math.sqrt(-2.0 * Math.log(u1));
    const th = 2.0 * Math.PI * u2;
    out[i] = r * Math.cos(th);
    if (i + 1 < count) out[i + 1] = r * Math.sin(th);
  }
  return out;
}

const PRECOMPUTED_PATH_Z = createSeededNormals(
  197305,
  BS_PATH_COUNT * BS_PATH_STEPS,
);
const MC_ANTITHETIC_HALF = 1200;
const PRECOMPUTED_MC_Z = createSeededNormals(7319, MC_ANTITHETIC_HALF);

/**
 * Backward Finite Difference (Implicit Euler) solver for Black-Scholes PDE
 * on S in [0, 220], returning interpolated price on requested grid points.
 */
function solveBlackScholesBackwardFD(
  sGridOut: number[],
  K: number,
  r: number,
  sigma: number,
  tau: number,
): number[] {
  if (tau <= 1e-4) {
    return sGridOut.map((s) => Math.max(0, s - K));
  }

  const M = 110;
  const sMax = 220;
  const dS = sMax / M;
  const nTime = Math.max(12, Math.round(tau * 32));
  const dt = tau / nTime;

  const V = new Float64Array(M + 1);
  for (let i = 0; i <= M; i++) {
    V[i] = Math.max(0, i * dS - K);
  }

  // Tridiagonal coefficients for implicit backward step
  const a = new Float64Array(M);
  const b = new Float64Array(M);
  const c = new Float64Array(M);
  for (let i = 1; i < M; i++) {
    const sig2i2 = sigma * sigma * i * i;
    const ri = r * i;
    a[i] = -0.5 * dt * (sig2i2 - ri);
    b[i] = 1.0 + dt * (sig2i2 + r);
    c[i] = -0.5 * dt * (sig2i2 + ri);
  }

  const cPrime = new Float64Array(M);
  const dPrime = new Float64Array(M);
  const rhs = new Float64Array(M);

  for (let step = 1; step <= nTime; step++) {
    const tauStep = step * dt;
    const upperBound = sMax - K * Math.exp(-r * tauStep);

    for (let i = 1; i < M; i++) {
      rhs[i] = V[i];
    }
    rhs[M - 1] -= c[M - 1] * upperBound;

    // Thomas algorithm for i = 1..M-1
    cPrime[1] = c[1] / b[1];
    dPrime[1] = rhs[1] / b[1];
    for (let i = 2; i < M; i++) {
      const denom = b[i] - a[i] * cPrime[i - 1];
      cPrime[i] = c[i] / denom;
      dPrime[i] = (rhs[i] - a[i] * dPrime[i - 1]) / denom;
    }

    V[0] = 0;
    V[M] = upperBound;
    V[M - 1] = dPrime[M - 1];
    for (let i = M - 2; i >= 1; i--) {
      V[i] = dPrime[i] - cPrime[i] * V[i + 1];
    }
  }

  return sGridOut.map((s) => {
    const idxFloat = Math.max(0, Math.min(M - 1e-6, s / dS));
    const idx = Math.floor(idxFloat);
    const frac = idxFloat - idx;
    return V[idx] * (1 - frac) + V[idx + 1] * frac;
  });
}

export function computeBlackScholesState(
  params: BlackScholesParams,
  simTime: number,
): BlackScholesFrameState {
  const spot = Math.max(65, Math.min(145, params.spot));
  const strike = Math.max(80, Math.min(120, params.strike));
  const sigma = Math.max(0.1, Math.min(0.55, params.sigma));
  const rate = Math.max(0.01, Math.min(0.12, params.rate));

  let t = BS_T_MATURITY - Math.max(0.005, Math.min(BS_T_MATURITY, params.tau));
  if (params.autoSweep) {
    // 14s smooth sweep from t = 0 -> T, with brief 2s hold near maturity
    const cycle = simTime % 16.0;
    if (cycle <= 14.0) {
      const u = cycle / 14.0;
      t = u * 0.992 * BS_T_MATURITY;
    } else {
      t = 0.992 * BS_T_MATURITY;
    }
  }
  const tau = Math.max(0.008, BS_T_MATURITY - t);

  const greeks = blackScholesCall(spot, strike, rate, sigma, tau);

  // Monte Carlo antithetic estimate for current spot & tau
  const drift = (rate - 0.5 * sigma * sigma) * tau;
  const vol = sigma * Math.sqrt(tau);
  let payoffSum = 0;
  for (let i = 0; i < MC_ANTITHETIC_HALF; i++) {
    const z = PRECOMPUTED_MC_Z[i];
    const sPlus = spot * Math.exp(drift + vol * z);
    const sMinus = spot * Math.exp(drift - vol * z);
    payoffSum += Math.max(0, sPlus - strike) + Math.max(0, sMinus - strike);
  }
  const mcPrice =
    Math.exp(-rate * tau) * (payoffSum / (2 * MC_ANTITHETIC_HALF));

  // Curves over [BS_S_MIN, BS_S_MAX]
  const sGrid: number[] = [];
  for (let i = 0; i < BS_CURVE_N; i++) {
    sGrid.push(BS_S_MIN + (i / (BS_CURVE_N - 1)) * (BS_S_MAX - BS_S_MIN));
  }
  const fdGrid = solveBlackScholesBackwardFD(sGrid, strike, rate, sigma, tau);
  const fdSpotArr = solveBlackScholesBackwardFD([spot], strike, rate, sigma, tau);

  const curve: BlackScholesCurvePoint[] = sGrid.map((s, i) => {
    const g = blackScholesCall(s, strike, rate, sigma, tau);
    return {
      s,
      payoff: g.intrinsic,
      callPrice: g.price,
      fdPrice: fdGrid[i],
      delta: g.delta,
    };
  });

  // Visual GBM paths from t = 0 -> T
  const dtPath = BS_T_MATURITY / BS_PATH_STEPS;
  const stepDrift = (rate - 0.5 * sigma * sigma) * dtPath;
  const stepVol = sigma * Math.sqrt(dtPath);
  const paths: GbmPath[] = [];
  let itmCount = 0;

  for (let p = 0; p < BS_PATH_COUNT; p++) {
    const values: number[] = [spot];
    let cur = spot;
    for (let k = 0; k < BS_PATH_STEPS; k++) {
      const z = PRECOMPUTED_PATH_Z[p * BS_PATH_STEPS + k];
      cur = cur * Math.exp(stepDrift + stepVol * z);
      values.push(cur);
    }
    const itm = values[values.length - 1] > strike;
    if (itm) itmCount++;
    paths.push({ values, itm });
  }

  // Lognormal PDF at t = T
  const logMean =
    Math.log(spot) + (rate - 0.5 * sigma * sigma) * BS_T_MATURITY;
  const logStd = sigma * Math.sqrt(BS_T_MATURITY);
  const lognormalPdf: LognormalPdfPoint[] = [];
  for (let i = 0; i <= 48; i++) {
    const s = BS_S_MIN + (i / 48) * (BS_S_MAX - BS_S_MIN);
    const z = (Math.log(s) - logMean) / logStd;
    const density = Math.exp(-0.5 * z * z) / (s * logStd * Math.sqrt(2 * Math.PI));
    lognormalPdf.push({ s, density });
  }

  return {
    spot,
    strike,
    sigma,
    rate,
    t,
    T: BS_T_MATURITY,
    tau,
    bsPrice: greeks.price,
    mcPrice,
    fdPrice: fdSpotArr[0],
    delta: greeks.delta,
    gamma: greeks.gamma,
    timeValue: greeks.timeValue,
    intrinsic: greeks.intrinsic,
    itmCount,
    totalPaths: BS_PATH_COUNT,
    paths,
    lognormalPdf,
    curve,
  };
}
