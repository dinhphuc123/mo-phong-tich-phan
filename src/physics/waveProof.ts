export type WavePulseKind = 'gaussian' | 'triangle';

export interface WaveParams {
  waveSpeed: number; // c in [1.5, 4.0]
  pulseKind: WavePulseKind;
  showComponents: boolean;
}

export interface WaveSimulationData {
  L: number;
  c: number;
  cfl: number;
  nx: number;
  nt: number;
  dx: number;
  dt: number;
  tMax: number;
  pulseKind: WavePulseKind;
  xs: Float32Array;
  ts: Float32Array;
  /** Row-major [tIdx * nx + xIdx] FDM numerical displacement */
  uFdmHistory: Float32Array;
  /** Row-major [tIdx * nx + xIdx] analytic d'Alembert displacement */
  uAnalyticHistory: Float32Array;
}

export interface WaveFrameState {
  progress: number;
  time: number;
  tMax: number;
  c: number;
  cfl: number;
  pulseKind: WavePulseKind;
  showComponents: boolean;
  stageIndex: 1 | 2 | 3 | 4;
  stageLabel: string;
  maxFdmError: number;
  centerDisplacement: number;
  conclusionAlpha: number;
  tIndex: number;
  xs: Float32Array;
  uFdm: Float32Array;
  uAnalytic: Float32Array;
  uRight: Float32Array;
  uLeft: Float32Array;
  simData: WaveSimulationData;
}

export const WAVE_LENGTH = 10.0;
const NX = 201;
const TARGET_CFL = 0.9;

function initialPulse(x: number, L: number, kind: WavePulseKind): number {
  const center = L * 0.5;
  if (kind === 'gaussian') {
    const sigma = 0.52;
    const d = x - center;
    // Subtract tiny endpoint value so f(0)=f(L)=0 smoothly
    const raw = Math.exp(-(d * d) / (2 * sigma * sigma));
    const edge = Math.exp(-(center * center) / (2 * sigma * sigma));
    return Math.max(0, (raw - edge) / (1 - edge));
  }
  const halfWidth = 1.05;
  const dist = Math.abs(x - center);
  return dist < halfWidth ? 1.0 - dist / halfWidth : 0.0;
}

/**
 * Odd 2L-periodic extension of f(x) so that fixed-end boundary conditions
 * u(0,t) = u(L,t) = 0 and 180-degree phase inversion are satisfied exactly.
 */
function evalOddPeriodicPulse(x: number, L: number, kind: WavePulseKind): number {
  const period = 2 * L;
  let r = x % period;
  if (r < 0) r += period;
  if (r <= L) {
    return initialPulse(r, L, kind);
  }
  return -initialPulse(period - r, L, kind);
}

const simCache = new Map<string, WaveSimulationData>();

export function getWaveSimulationData(c: number, pulseKind: WavePulseKind): WaveSimulationData {
  const key = `${c.toFixed(2)}_${pulseKind}`;
  const cached = simCache.get(key);
  if (cached) return cached;

  const L = WAVE_LENGTH;
  const nx = NX;
  const dx = L / (nx - 1);
  const dt = (TARGET_CFL * dx) / c;
  const cfl = (c * dt) / dx;
  // Simulate one complete round trip T = 2L / c so X-pattern + double reflection + reconvergence appear
  const tMax = (2.0 * L) / c;
  const nt = Math.max(40, Math.round(tMax / dt) + 1);

  const xs = new Float32Array(nx);
  for (let i = 0; i < nx; i++) {
    xs[i] = i * dx;
  }

  const ts = new Float32Array(nt);
  for (let n = 0; n < nt; n++) {
    ts[n] = n * dt;
  }

  const uFdmHistory = new Float32Array(nt * nx);
  const uAnalyticHistory = new Float32Array(nt * nx);

  // n = 0: initial displacement u(x,0) = f(x), u_t(x,0) = 0
  for (let i = 0; i < nx; i++) {
    const val = i === 0 || i === nx - 1 ? 0 : initialPulse(xs[i], L, pulseKind);
    uFdmHistory[i] = val;
    uAnalyticHistory[i] = val;
  }

  // n = 1: Taylor / Verlet starter step for u_t(x,0) = 0
  const cfl2 = cfl * cfl;
  if (nt > 1) {
    for (let i = 1; i < nx - 1; i++) {
      const lap = uFdmHistory[i + 1] - 2 * uFdmHistory[i] + uFdmHistory[i - 1];
      uFdmHistory[nx + i] = uFdmHistory[i] + 0.5 * cfl2 * lap;
    }
    const t1 = ts[1];
    for (let i = 0; i < nx; i++) {
      uAnalyticHistory[nx + i] =
        0.5 *
        (evalOddPeriodicPulse(xs[i] - c * t1, L, pulseKind) +
          evalOddPeriodicPulse(xs[i] + c * t1, L, pulseKind));
    }
  }

  // Leapfrog scheme for n >= 2
  for (let n = 1; n < nt - 1; n++) {
    const prevOff = (n - 1) * nx;
    const currOff = n * nx;
    const nextOff = (n + 1) * nx;
    const tNext = ts[n + 1];

    uFdmHistory[nextOff] = 0;
    uFdmHistory[nextOff + nx - 1] = 0;
    for (let i = 1; i < nx - 1; i++) {
      const lap =
        uFdmHistory[currOff + i + 1] - 2 * uFdmHistory[currOff + i] + uFdmHistory[currOff + i - 1];
      uFdmHistory[nextOff + i] = 2 * uFdmHistory[currOff + i] - uFdmHistory[prevOff + i] + cfl2 * lap;
    }

    for (let i = 0; i < nx; i++) {
      uAnalyticHistory[nextOff + i] =
        0.5 *
        (evalOddPeriodicPulse(xs[i] - c * tNext, L, pulseKind) +
          evalOddPeriodicPulse(xs[i] + c * tNext, L, pulseKind));
    }
  }

  const data: WaveSimulationData = {
    L,
    c,
    cfl,
    nx,
    nt,
    dx,
    dt,
    tMax,
    pulseKind,
    xs,
    ts,
    uFdmHistory,
    uAnalyticHistory,
  };
  simCache.set(key, data);
  return data;
}

export function computeWaveState(
  params: WaveParams,
  progress: number,
  outBuffers?: {
    uFdm: Float32Array;
    uAnalytic: Float32Array;
    uRight: Float32Array;
    uLeft: Float32Array;
  },
): WaveFrameState {
  const p = Math.max(0, Math.min(1, progress));
  const sim = getWaveSimulationData(params.waveSpeed, params.pulseKind);

  // Reserve last 8% of cycle as a brief hold at T_max so viewers inspect the full X-diagram
  const animP = p < 0.92 ? p / 0.92 : 1.0;
  const fIdx = animP * (sim.nt - 1);
  const idx0 = Math.min(sim.nt - 1, Math.floor(fIdx));
  const idx1 = Math.min(sim.nt - 1, idx0 + 1);
  const alpha = fIdx - idx0;

  const t = sim.ts[idx0] * (1 - alpha) + sim.ts[idx1] * alpha;

  const uFdm = outBuffers?.uFdm ?? new Float32Array(sim.nx);
  const uAnalytic = outBuffers?.uAnalytic ?? new Float32Array(sim.nx);
  const uRight = outBuffers?.uRight ?? new Float32Array(sim.nx);
  const uLeft = outBuffers?.uLeft ?? new Float32Array(sim.nx);

  const off0 = idx0 * sim.nx;
  const off1 = idx1 * sim.nx;
  let maxErr = 0;

  for (let i = 0; i < sim.nx; i++) {
    const fdmVal = sim.uFdmHistory[off0 + i] * (1 - alpha) + sim.uFdmHistory[off1 + i] * alpha;
    const anaR = 0.5 * evalOddPeriodicPulse(sim.xs[i] - sim.c * t, sim.L, params.pulseKind);
    const anaL = 0.5 * evalOddPeriodicPulse(sim.xs[i] + sim.c * t, sim.L, params.pulseKind);
    const anaVal = anaR + anaL;

    uFdm[i] = fdmVal;
    uAnalytic[i] = anaVal;
    uRight[i] = anaR;
    uLeft[i] = anaL;

    const err = Math.abs(fdmVal - anaVal);
    if (err > maxErr) maxErr = err;
  }

  let stageIndex: 1 | 2 | 3 | 4 = 1;
  let stageLabel = 'Giai đoạn 1 (t = 0): Xung ban đầu f(x) đứng yên tại tâm dây (biên độ A)';

  if (animP >= 0.04 && animP < 0.24) {
    stageIndex = 2;
    stageLabel =
      'Giai đoạn 2: Nghiệm d’Alembert tách đôi thành ½f(x − ct) sang phải & ½f(x + ct) sang trái';
  } else if (animP >= 0.24 && animP < 0.56) {
    stageIndex = 3;
    stageLabel =
      'Giai đoạn 3: Phản xạ tại hai đầu cố định (x = 0, L) — Lật pha 180° từ +A/2 sang −A/2';
  } else if (animP >= 0.56) {
    stageIndex = 4;
    stageLabel =
      'Giai đoạn 4: Giao thoa chồng chất ngược pha (−A) tại tâm & hoàn tất lưới đặc trưng chữ X';
  }

  const conclusionAlpha = animP > 0.45 ? Math.min(1, (animP - 0.45) / 0.12) : 0;

  return {
    progress: p,
    time: t,
    tMax: sim.tMax,
    c: sim.c,
    cfl: sim.cfl,
    pulseKind: params.pulseKind,
    showComponents: params.showComponents,
    stageIndex,
    stageLabel,
    maxFdmError: maxErr,
    centerDisplacement: uFdm[Math.floor(sim.nx / 2)],
    conclusionAlpha,
    tIndex: idx0,
    xs: sim.xs,
    uFdm,
    uAnalytic,
    uRight,
    uLeft,
    simData: sim,
  };
}
