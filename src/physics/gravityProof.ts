export type GravityStage = 'suborbital' | 'circular' | 'elliptical' | 'escape' | 'custom';

export interface GravityParams {
  /** Custom mode: if true, fires a single live projectile at customRatio * v1 */
  customMode: boolean;
  /** Ratio v0 / v1 where v1 = sqrt(GM / r0) is circular velocity at mountaintop r0 = 1.12 R_E */
  customRatio: number;
}

export interface OrbitSample {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  speed: number;
  impacted: boolean;
}

export interface TrajectoryTrace {
  id: 'suborbital' | 'circular' | 'elliptical' | 'escape';
  label: string;
  ratio: number;
  colorHex: string;
  samples: OrbitSample[];
}

export interface GravityFrameState {
  progress: number; // 0..1
  stage: GravityStage;
  stageIndex: 1 | 2 | 3 | 4;
  stageLabel: string;
  activeId: 'suborbital' | 'circular' | 'elliptical' | 'escape' | 'custom';
  ratioV0V1: number;
  speedKmS: number;
  rEarthRadii: number;
  gAtR: number; // m/s^2
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number;
  fy: number;
  impacted: boolean;
  conclusionAlpha: number;
  /** Progress fraction [0..1] for each of the 4 canonical trails to reveal */
  trailReveal: {
    suborbital: number;
    circular: number;
    elliptical: number;
    escape: number;
    custom: number;
  };
  /** Precomputed or custom trajectory points up to current reveal */
  activeTrail: Array<{ x: number; y: number }>;
  allTrails: {
    suborbital: OrbitSample[];
    circular: OrbitSample[];
    elliptical: OrbitSample[];
    escape: OrbitSample[];
    custom: OrbitSample[];
  };
}

// Physical constants (Earth)
export const R_EARTH_M = 6.371e6;
export const GM_EARTH_SI = 3.986004418e14;
export const G_SURFACE = 9.81; // m/s^2 canonical reference
export const A_MOON = G_SURFACE / (60 * 60); // 0.002725 m/s^2 (r_Moon = 60 R_E)

// Dimensionless simulation units: R_E = 1.0, GM = 1.0
export const R_EARTH = 1.0;
export const R_LAUNCH = 1.12; // Tall Newtonian mountain at North Pole (0, 1.12)
export const V1_DIM = Math.sqrt(1.0 / R_LAUNCH); // Circular speed at r0
export const V2_DIM = Math.SQRT2 * V1_DIM; // Escape speed at r0
export const V1_KMS = Math.sqrt(GM_EARTH_SI / (R_EARTH_M * R_LAUNCH)) / 1000; // ~7.46 km/s at r0

/**
 * Integrates 2D radial Newtonian gravity d^2r/dt^2 = -(GM / r^3) * r using RK4.
 */
export function integrateRK4Orbit(
  v0Ratio: number,
  duration: number,
  dt = 0.005,
  maxRadius = 4.6,
): OrbitSample[] {
  let x = 0;
  let y = R_LAUNCH;
  let vx = v0Ratio * V1_DIM;
  let vy = 0;

  const accel = (px: number, py: number): [number, number] => {
    const r2 = px * px + py * py;
    const invR3 = 1.0 / (r2 * Math.sqrt(r2));
    return [-px * invR3, -py * invR3];
  };

  const samples: OrbitSample[] = [
    {
      t: 0,
      x,
      y,
      vx,
      vy,
      r: R_LAUNCH,
      speed: Math.hypot(vx, vy),
      impacted: false,
    },
  ];

  const steps = Math.max(1, Math.floor(duration / dt));
  let t = 0;

  for (let i = 0; i < steps; i++) {
    const [ax1, ay1] = accel(x, y);
    const k1x = vx;
    const k1y = vy;
    const k1vx = ax1;
    const k1vy = ay1;

    const x2 = x + 0.5 * dt * k1x;
    const y2 = y + 0.5 * dt * k1y;
    const vx2 = vx + 0.5 * dt * k1vx;
    const vy2 = vy + 0.5 * dt * k1vy;
    const [ax2, ay2] = accel(x2, y2);
    const k2x = vx2;
    const k2y = vy2;
    const k2vx = ax2;
    const k2vy = ay2;

    const x3 = x + 0.5 * dt * k2x;
    const y3 = y + 0.5 * dt * k2y;
    const vx3 = vx + 0.5 * dt * k2vx;
    const vy3 = vy + 0.5 * dt * k2vy;
    const [ax3, ay3] = accel(x3, y3);
    const k3x = vx3;
    const k3y = vy3;
    const k3vx = ax3;
    const k3vy = ay3;

    const x4 = x + dt * k3x;
    const y4 = y + dt * k3y;
    const vx4 = vx + dt * k3vx;
    const vy4 = vy + dt * k3vy;
    const [ax4, ay4] = accel(x4, y4);
    const k4x = vx4;
    const k4y = vy4;
    const k4vx = ax4;
    const k4vy = ay4;

    x += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    y += (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
    vx += (dt / 6) * (k1vx + 2 * k2vx + 2 * k3vx + k4vx);
    vy += (dt / 6) * (k1vy + 2 * k2vy + 2 * k3vy + k4vy);
    t += dt;

    const r = Math.hypot(x, y);
    if (r <= R_EARTH) {
      // Clamp onto Earth surface cleanly
      const scale = R_EARTH / Math.max(r, 1e-6);
      samples.push({
        t,
        x: x * scale,
        y: y * scale,
        vx: 0,
        vy: 0,
        r: R_EARTH,
        speed: 0,
        impacted: true,
      });
      break;
    }

    samples.push({
      t,
      x,
      y,
      vx,
      vy,
      r,
      speed: Math.hypot(vx, vy),
      impacted: false,
    });

    if (r > maxRadius) {
      break;
    }
  }

  return samples;
}

// Precompute the 4 canonical Newton's Cannonball trajectories once
const T_CIRCLE = 2 * Math.PI * Math.pow(R_LAUNCH, 1.5); // ~7.448
const eEllip = 1.24 * 1.24 - 1;
const aEllip = R_LAUNCH / (1 - eEllip);
const T_ELLIPSE = 2 * Math.PI * Math.pow(aEllip, 1.5); // ~23.69

export const CANONICAL_TRAILS = {
  suborbital: integrateRK4Orbit(0.72, 2.2, 0.005, 4.6),
  circular: integrateRK4Orbit(1.0, T_CIRCLE * 1.05, 0.005, 4.6),
  elliptical: integrateRK4Orbit(1.24, T_ELLIPSE * 1.02, 0.005, 4.6),
  escape: integrateRK4Orbit(1.45, 7.5, 0.005, 4.4),
};

let cachedCustomRatio = -1;
let cachedCustomSamples: OrbitSample[] = [];

function getCustomTrail(ratio: number): OrbitSample[] {
  const clamped = Math.max(0.45, Math.min(1.6, ratio));
  if (Math.abs(clamped - cachedCustomRatio) > 1e-4) {
    cachedCustomRatio = clamped;
    const dur = clamped >= 1.414 ? 8.5 : clamped > 1.0 ? 28.0 : 9.0;
    cachedCustomSamples = integrateRK4Orbit(clamped, dur, 0.005, 4.5);
  }
  return cachedCustomSamples;
}

function sampleAlongTrace(trace: OrbitSample[], u: number): OrbitSample {
  const clamped = Math.max(0, Math.min(1, u));
  const idxFloat = clamped * (trace.length - 1);
  const i0 = Math.floor(idxFloat);
  const i1 = Math.min(trace.length - 1, i0 + 1);
  const f = idxFloat - i0;
  const a = trace[i0];
  const b = trace[i1];
  const x = a.x + (b.x - a.x) * f;
  const y = a.y + (b.y - a.y) * f;
  const vx = a.vx + (b.vx - a.vx) * f;
  const vy = a.vy + (b.vy - a.vy) * f;
  const r = Math.hypot(x, y);
  return {
    t: a.t + (b.t - a.t) * f,
    x,
    y,
    vx,
    vy,
    r,
    speed: Math.hypot(vx, vy),
    impacted: b.impacted && i1 === trace.length - 1 && f > 0.9,
  };
}

/**
 * Evaluates synchronized animation state for Newton's Universal Gravitation proof.
 *
 * Timeline (customMode = false):
 * - [0.00, 0.20]: Stage 1 — Suborbital free fall (v0 = 0.72 v1)
 * - [0.20, 0.46]: Stage 2 — First cosmic velocity circular orbit (v0 = 1.00 v1)
 * - [0.46, 0.74]: Stage 3 — Elliptical Keplerian orbit (v0 = 1.24 v1) + live 1/r^2 sweep
 * - [0.74, 0.88]: Stage 4a — Escape velocity (v0 = 1.45 v1 >= v2)
 * - [0.88, 1.00]: Stage 4b — Final hold highlighting F = G*M*m/r^2 and Moon ratio a_M = g/60^2
 */
export function computeGravityState(
  params: GravityParams,
  rawProgress: number,
): GravityFrameState {
  const progress = Math.max(0, Math.min(1, rawProgress));
  const customSamples = params.customMode ? getCustomTrail(params.customRatio) : [];

  if (params.customMode) {
    const sample = sampleAlongTrace(customSamples, progress);
    const invR3 = 1 / Math.max(1e-4, Math.pow(sample.r, 3));
    const fx = -sample.x * invR3;
    const fy = -sample.y * invR3;
    const ratio = params.customRatio;
    const regimeDesc =
      ratio < 0.995
        ? 'Rơi tự do cắt mặt đất (v₀ < v₁)'
        : ratio < 1.02
          ? 'Quỹ đạo tròn khép kín (v₀ ≈ v₁)'
          : ratio < Math.SQRT2 - 0.005
            ? 'Quỹ đạo Elip Kepler (v₁ < v₀ < v₂)'
            : 'Vận tốc thoát ly (v₀ ≥ v₂)';

    const stage: GravityStage =
      ratio < 0.995
        ? 'suborbital'
        : ratio < 1.02
          ? 'circular'
          : ratio < Math.SQRT2 - 0.005
            ? 'elliptical'
            : 'escape';

    const stageIndex: 1 | 2 | 3 | 4 =
      stage === 'suborbital' ? 1 : stage === 'circular' ? 2 : stage === 'elliptical' ? 3 : 4;

    const endIdx = Math.max(1, Math.floor(progress * (customSamples.length - 1)));
    return {
      progress,
      stage: 'custom',
      stageIndex,
      stageLabel: `Phóng thử nghiệm (v₀ = ${ratio.toFixed(2)}·v₁): ${regimeDesc}`,
      activeId: 'custom',
      ratioV0V1: ratio,
      speedKmS: (sample.speed / V1_DIM) * V1_KMS,
      rEarthRadii: sample.r,
      gAtR: G_SURFACE / (sample.r * sample.r),
      x: sample.x,
      y: sample.y,
      vx: sample.vx,
      vy: sample.vy,
      fx,
      fy,
      impacted: sample.impacted,
      conclusionAlpha: progress > 0.75 ? 1 : 0,
      trailReveal: {
        suborbital: 0,
        circular: 0,
        elliptical: 0,
        escape: 0,
        custom: progress,
      },
      activeTrail: customSamples.slice(0, endIdx + 1).map((s) => ({ x: s.x, y: s.y })),
      allTrails: {
        ...CANONICAL_TRAILS,
        custom: customSamples,
      },
    };
  }

  let stage: GravityStage = 'suborbital';
  let stageIndex: 1 | 2 | 3 | 4 = 1;
  let stageLabel = '';
  let activeId: GravityFrameState['activeId'] = 'suborbital';
  let ratioV0V1 = 0.72;
  let revealSub = 0;
  let revealCirc = 0;
  let revealEllip = 0;
  let revealEsc = 0;
  let localU = 0;
  let conclusionAlpha = 0;

  if (progress < 0.20) {
    stage = 'suborbital';
    stageIndex = 1;
    activeId = 'suborbital';
    ratioV0V1 = 0.72;
    localU = Math.min(1, progress / 0.16);
    revealSub = localU;
    stageLabel = 'Giai đoạn 1: Vận tốc thấp (v₀ < v₁) — Đạn rơi xuống mặt đất như quả táo';
  } else if (progress < 0.46) {
    stage = 'circular';
    stageIndex = 2;
    activeId = 'circular';
    ratioV0V1 = 1.0;
    localU = Math.min(1, (progress - 0.20) / 0.24);
    revealSub = 1;
    revealCirc = localU;
    stageLabel = 'Giai đoạn 2: Vận tốc vũ trụ cấp 1 (v₀ = v₁) — Rơi liên tục tạo quỹ đạo tròn';
  } else if (progress < 0.74) {
    stage = 'elliptical';
    stageIndex = 3;
    activeId = 'elliptical';
    ratioV0V1 = 1.24;
    localU = Math.min(1, (progress - 0.46) / 0.26);
    revealSub = 1;
    revealCirc = 1;
    revealEllip = localU;
    stageLabel = 'Giai đoạn 3: Vận tốc cao (v₁ < v₀ < v₂) — Quỹ đạo Elip Kepler & biến thiên lực 1/r²';
  } else {
    stage = 'escape';
    stageIndex = 4;
    activeId = 'escape';
    ratioV0V1 = 1.45;
    localU = Math.min(1, (progress - 0.74) / 0.15);
    revealSub = 1;
    revealCirc = 1;
    revealEllip = 1;
    revealEsc = localU;
    if (progress < 0.88) {
      stageLabel = 'Giai đoạn 4: Vận tốc thoát ly (v₀ ≥ v₂ = √2·v₁) — Thoát ra không gian sâu';
      conclusionAlpha = Math.max(0, (progress - 0.80) / 0.08);
    } else {
      stageLabel = 'Kết luận: F = G·M·m / r² thống nhất sự rơi của quả táo và quỹ đạo Mặt Trăng';
      conclusionAlpha = 1;
    }
  }

  const activeTrace = CANONICAL_TRAILS[activeId];
  const sample = sampleAlongTrace(activeTrace, localU);
  const invR3 = 1 / Math.max(1e-4, Math.pow(sample.r, 3));
  const fx = -sample.x * invR3;
  const fy = -sample.y * invR3;

  return {
    progress,
    stage,
    stageIndex,
    stageLabel,
    activeId,
    ratioV0V1,
    speedKmS: (sample.speed / V1_DIM) * V1_KMS,
    rEarthRadii: sample.r,
    gAtR: G_SURFACE / (sample.r * sample.r),
    x: sample.x,
    y: sample.y,
    vx: sample.vx,
    vy: sample.vy,
    fx,
    fy,
    impacted: sample.impacted,
    conclusionAlpha,
    trailReveal: {
      suborbital: revealSub,
      circular: revealCirc,
      elliptical: revealEllip,
      escape: revealEsc,
      custom: 0,
    },
    activeTrail: [],
    allTrails: {
      ...CANONICAL_TRAILS,
      custom: [],
    },
  };
}
