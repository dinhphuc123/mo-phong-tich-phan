export interface RelativityParams {
  beta: number; // v / c in [0, 0.96]
  showTriangle: boolean;
}

export interface RelativityFrameState {
  earthTime: number;
  shipTime: number; // proper time tau = t / gamma
  beta: number;
  gamma: number;
  energyRatio: number; // E / (m0 c^2) = gamma
  newtonEnergyRatio: number; // 1 + 0.5 * beta^2
  kineticRatio: number; // gamma - 1
  restTicks: number;
  shipTicks: number;
  // Local coordinates in the optical bench [-TRACK_HALF, +TRACK_HALF], mirror separation L
  restPhotonY: number; // in [-L/2, +L/2]
  shipX: number; // current X of moving light clock
  shipPhotonY: number; // in [-L/2, +L/2]
  // Triangle & zig-zag history within current wrap window
  windowStartX: number;
  triStartX: number;
  triStartY: number; // -L/2 or +L/2 depending on leg direction
  triCurX: number;
  triCurY: number;
  trailX: number[];
  trailY: number[];
}

export const REL_LIGHT_SPEED = 3.2; // World units per unit Earth time
export const REL_MIRROR_GAP = 2.6; // L (distance between top & bottom mirrors)
export const REL_TRACK_SPAN = 14.0; // X spans [-7.0, +7.0]

export function computeRelativityState(
  params: RelativityParams,
  earthTime: number,
): RelativityFrameState {
  const beta = Math.max(0, Math.min(0.96, params.beta));
  const gamma = 1 / Math.sqrt(1 - beta * beta);
  const c = REL_LIGHT_SPEED;
  const L = REL_MIRROR_GAP;
  const halfL = L * 0.5;

  // Rest clock: vertical photon bounces with half-period L / c
  const restHalfPeriod = L / c;
  const restProgress = earthTime / restHalfPeriod;
  const restTicks = Math.floor(restProgress);
  const restFrac = restProgress - restTicks;
  const restPhotonY =
    restTicks % 2 === 0 ? -halfL + restFrac * L : halfL - restFrac * L;

  // Moving clock: horizontal speed v = beta * c, vertical photon speed vy = c / gamma
  // so total speed sqrt(vx^2 + vy^2) = c!
  const shipTime = earthTime / gamma;
  const vy = c / gamma;
  const movingHalfPeriod = L / vy; // = gamma * restHalfPeriod
  const shipProgress = earthTime / movingHalfPeriod;
  const shipTicks = Math.floor(shipProgress);
  const shipFrac = shipProgress - shipTicks;
  const shipPhotonY =
    shipTicks % 2 === 0 ? -halfL + shipFrac * L : halfL - shipFrac * L;

  // Wrap horizontal position seamlessly every REL_TRACK_SPAN
  const v = beta * c;
  const totalDist = v * earthTime;
  const wrapCount = v > 1e-5 ? Math.floor(totalDist / REL_TRACK_SPAN) : 0;
  const windowStartTime = v > 1e-5 ? (wrapCount * REL_TRACK_SPAN) / v : 0;
  const windowStartX = v > 1e-5 ? -REL_TRACK_SPAN * 0.5 : 0;
  const shipX = windowStartX + (totalDist - wrapCount * REL_TRACK_SPAN);

  // Compute zig-zag photon trail vertices inside the current horizontal wrap window
  const trailX: number[] = [];
  const trailY: number[] = [];
  if (v > 1e-5) {
    const firstTickInWin = Math.floor(windowStartTime / movingHalfPeriod);
    for (let k = firstTickInWin; k <= shipTicks; k++) {
      const tBounce = Math.max(windowStartTime, k * movingHalfPeriod);
      const xBounce = windowStartX + v * (tBounce - windowStartTime);
      let yBounce: number;
      if (tBounce === windowStartTime) {
        const f0 = (tBounce / movingHalfPeriod) - k;
        yBounce = k % 2 === 0 ? -halfL + f0 * L : halfL - f0 * L;
      } else {
        yBounce = k % 2 === 0 ? -halfL : halfL;
      }
      trailX.push(xBounce);
      trailY.push(yBounce);
    }
    trailX.push(shipX);
    trailY.push(shipPhotonY);
  } else {
    trailX.push(0, 0);
    trailY.push(-halfL, shipPhotonY);
  }

  // Current Pythagoras right triangle (for the active bounce leg)
  const legStartTime = Math.max(windowStartTime, shipTicks * movingHalfPeriod);
  const triStartX =
    v > 1e-5 ? windowStartX + v * (legStartTime - windowStartTime) : 0;
  const legStartFrac = legStartTime / movingHalfPeriod - shipTicks;
  const triStartY =
    shipTicks % 2 === 0
      ? -halfL + legStartFrac * L
      : halfL - legStartFrac * L;

  return {
    earthTime,
    shipTime,
    beta,
    gamma,
    energyRatio: gamma,
    newtonEnergyRatio: 1 + 0.5 * beta * beta,
    kineticRatio: gamma - 1,
    restTicks,
    shipTicks,
    restPhotonY,
    shipX,
    shipPhotonY,
    windowStartX,
    triStartX,
    triStartY,
    triCurX: shipX,
    triCurY: shipPhotonY,
    trailX,
    trailY,
  };
}
