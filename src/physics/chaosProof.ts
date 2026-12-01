export interface ChaosParams {
  r: number; // Growth parameter in [2.5, 4.0]
  x0: number; // Initial population ratio in [0.05, 0.95]
  autoSweep: boolean;
  showButterfly: boolean;
}

export interface CobwebPoint {
  x: number;
  y: number;
}

export interface BifurcationSample {
  r: number;
  x: number;
}

export interface ChaosFrameState {
  r: number;
  x0: number;
  simTime: number;
  regimeLabel: string;
  isChaotic: boolean;
  lyapunov: number;
  fixedPoint: number; // 1 - 1/r
  stabilityDeriv: number; // |2 - r|
  cobwebFull: CobwebPoint[]; // From x0 through transient + attractor
  attractorValues: number[]; // Unique/recent steady-state x values
  parabolaY: number[]; // Sampled r*x*(1-x) for x in [0..1]
  butterflyR: number;
  butterflyX: number[]; // length 51 (n = 0..50)
  butterflyXPrime: number[]; // length 51 (n = 0..50), x0' = 0.500001
  butterflyDivGen: number; // First generation where |x - x'| > 0.05
  butterflyMaxDiff: number;
}

export const CHAOS_R_MIN = 2.5;
export const CHAOS_R_MAX = 4.0;
export const CHAOS_PARABOLA_N = 81;
export const CHAOS_BUTTERFLY_N = 50;

// Precompute crisp fractal bifurcation diagram points once at module load
export const BIFURCATION_POINTS: BifurcationSample[] = (() => {
  const pts: BifurcationSample[] = [];
  const rSteps = 320;
  const burnIn = 260;
  const keep = 56;
  for (let i = 0; i <= rSteps; i++) {
    const r = CHAOS_R_MIN + (i / rSteps) * (CHAOS_R_MAX - CHAOS_R_MIN);
    let x = 0.5;
    for (let k = 0; k < burnIn; k++) {
      x = r * x * (1 - x);
    }
    for (let k = 0; k < keep; k++) {
      x = r * x * (1 - x);
      pts.push({ r, x });
    }
  }
  return pts;
})();

export function classifyLogisticRegime(r: number, lyapunov: number): string {
  if (r < 3.0) return 'Hội tụ 1 điểm cân bằng (x* = 1 − 1/r)';
  if (r < 3.44949) return 'Nhân đôi chu kỳ: Chu kỳ 2';
  if (r < 3.54409) return 'Nhân đôi chu kỳ: Chu kỳ 4';
  if (r < 3.56995) return 'Thác nhân đôi chu kỳ (8, 16, … · δ ≈ 4.6692)';
  if (r >= 3.8284 && r <= 3.8495) return 'Cửa sổ ổn định: Chu kỳ lẻ 3';
  if (lyapunov <= 0) return 'Cửa sổ tuần hoàn trong hỗn loạn';
  return 'Hỗn loạn hoàn toàn (Chaos · λ > 0)';
}

export function computeChaosState(
  params: ChaosParams,
  simTime: number,
): ChaosFrameState {
  let r = Math.max(CHAOS_R_MIN, Math.min(CHAOS_R_MAX, params.r));
  if (params.autoSweep) {
    // Smooth sweep 2.6 -> 4.0 over 16s, hold 4s at r = 3.95..4.0, repeat
    const cycle = simTime % 20.0;
    if (cycle <= 16.0) {
      const t = cycle / 16.0;
      const smooth = t * t * (3 - 2 * t);
      r = 2.6 + smooth * (4.0 - 2.6);
    } else {
      r = 3.96;
    }
  }

  const x0 = Math.max(0.05, Math.min(0.95, params.x0));

  // Cobweb path: start at (x0, 0) -> (x0, f(x0)) -> (f(x0), f(x0)) ...
  const cobwebFull: CobwebPoint[] = [{ x: x0, y: 0 }];
  let x = x0;
  const totalCobwebSteps = 44;
  for (let i = 0; i < totalCobwebSteps; i++) {
    const xNext = r * x * (1 - x);
    cobwebFull.push({ x, y: xNext });
    cobwebFull.push({ x: xNext, y: xNext });
    x = xNext;
  }

  // Steady-state attractor & Lyapunov exponent over 300 iterations
  let xLyap = x0;
  let lyapSum = 0;
  for (let i = 0; i < 200; i++) {
    xLyap = r * xLyap * (1 - xLyap);
  }
  const attractorValues: number[] = [];
  for (let i = 0; i < 160; i++) {
    const deriv = Math.abs(r * (1 - 2 * xLyap));
    lyapSum += Math.log(Math.max(1e-12, deriv));
    xLyap = r * xLyap * (1 - xLyap);
    if (i >= 128) attractorValues.push(xLyap);
  }
  const lyapunov = lyapSum / 160;
  const regimeLabel = classifyLogisticRegime(r, lyapunov);

  // Sample parabola y = r*x*(1-x)
  const parabolaY: number[] = [];
  for (let i = 0; i < CHAOS_PARABOLA_N; i++) {
    const px = i / (CHAOS_PARABOLA_N - 1);
    parabolaY.push(r * px * (1 - px));
  }

  // Butterfly Effect experiment: Δx₀ = 10^-6 at chaotic r (use active r if chaotic, else 3.95)
  const butterflyR = r > 3.575 && lyapunov > 0.05 ? r : 3.95;
  const butterflyX: number[] = [0.5];
  const butterflyXPrime: number[] = [0.500001];
  let bx = 0.5;
  let bxp = 0.500001;
  let butterflyDivGen = CHAOS_BUTTERFLY_N;
  let butterflyMaxDiff = Math.abs(bx - bxp);

  for (let n = 1; n <= CHAOS_BUTTERFLY_N; n++) {
    bx = butterflyR * bx * (1 - bx);
    bxp = butterflyR * bxp * (1 - bxp);
    butterflyX.push(bx);
    butterflyXPrime.push(bxp);
    const diff = Math.abs(bx - bxp);
    if (diff > butterflyMaxDiff) butterflyMaxDiff = diff;
    if (butterflyDivGen === CHAOS_BUTTERFLY_N && diff > 0.05) {
      butterflyDivGen = n;
    }
  }

  return {
    r,
    x0,
    simTime,
    regimeLabel,
    isChaotic: lyapunov > 0,
    lyapunov,
    fixedPoint: 1 - 1 / r,
    stabilityDeriv: Math.abs(2 - r),
    cobwebFull,
    attractorValues,
    parabolaY,
    butterflyR,
    butterflyX,
    butterflyXPrime,
    butterflyDivGen,
    butterflyMaxDiff,
  };
}
