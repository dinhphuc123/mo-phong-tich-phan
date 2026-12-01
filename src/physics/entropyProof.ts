export type EntropyScenario = 'expansion' | 'thermal';

export interface EntropyParams {
  scenario: EntropyScenario;
  apertureSize: number; // 0.15 .. 0.85 (fraction of chamber height/depth)
}

export interface EntropyHistoryPoint {
  time: number;
  sOverKb: number;
  nL: number;
  tLeft: number;
  tRight: number;
}

export interface EntropyObservables {
  steps: number;
  time: number;
  nTotal: number;
  nL: number;
  nR: number;
  sOverKb: number;
  sMaxOverKb: number;
  omegaLabel: string;
  returnProbLabel: string;
  tLeft: number;
  tRight: number;
  carnotMaxEff: number;
}

export const ENTROPY_N = 120;
export const BOX_HALF_X = 6.2; // Total X in [-6.2, +6.2]
export const BOX_HALF_Y = 2.6; // Total Y in [-2.6, +2.6] relative to chamber center
export const BOX_HALF_Z = 2.6; // Total Z in [-2.6, +2.6]
export const PARTICLE_RADIUS = 0.185;
export const WALL_THICKNESS = 0.14;

/**
 * Xấp xỉ Stirling: ln(m!) ≈ m*ln(m) - m + 0.5*ln(2πm) (với ln(0!) = 0)
 */
export function stirlingLnFactorial(m: number): number {
  if (m <= 1) return 0;
  return m * Math.log(m) - m + 0.5 * Math.log(2 * Math.PI * m);
}

export function computeBoltzmannLnOmega(nL: number, nTotal = ENTROPY_N): number {
  const clamped = Math.max(0, Math.min(nTotal, Math.round(nL)));
  const nR = nTotal - clamped;
  const lnOmega =
    stirlingLnFactorial(nTotal) -
    stirlingLnFactorial(clamped) -
    stirlingLnFactorial(nR);
  return Math.max(0, lnOmega);
}

export function formatExpFromLn(lnVal: number): string {
  if (lnVal <= 0.001) return '1';
  const log10Val = lnVal / Math.LN10;
  const exp = Math.floor(log10Val);
  const mant = Math.pow(10, log10Val - exp);
  if (exp < 4) {
    return Math.round(Math.exp(lnVal)).toLocaleString('en-US');
  }
  return `${mant.toFixed(2)} × 10^${exp}`;
}

// Deterministic pseudo-random generator for reproducible crisp demos
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class EntropySolver {
  public readonly n = ENTROPY_N;
  public params: EntropyParams;
  public steps = 0;
  public time = 0;

  // Flat typed arrays for zero-GC 3D molecular dynamics
  public readonly pos = new Float32Array(ENTROPY_N * 3);
  public readonly vel = new Float32Array(ENTROPY_N * 3);
  public readonly speedArr = new Float32Array(ENTROPY_N);
  public readonly history: EntropyHistoryPoint[] = [];

  public readonly sMaxOverKb: number;
  private readonly returnProbLabel: string;

  constructor(initialParams: EntropyParams) {
    this.params = { ...initialParams };
    this.sMaxOverKb = computeBoltzmannLnOmega(ENTROPY_N / 2, ENTROPY_N);
    const log10Return = -ENTROPY_N * Math.log10(2);
    const exp = Math.floor(log10Return);
    const mant = Math.pow(10, log10Return - exp);
    this.returnProbLabel = `${mant.toFixed(2)} × 10^${exp}`;
    this.reset(initialParams);
  }

  public reset(nextParams?: EntropyParams): void {
    if (nextParams) {
      this.params = { ...nextParams };
    }
    this.steps = 0;
    this.time = 0;
    this.history.length = 0;

    const rand = mulberry32(this.params.scenario === 'expansion' ? 1874 : 1824);
    const r = PARTICLE_RADIUS;
    const minXLeft = -BOX_HALF_X + r + 0.08;
    const maxXLeft = -WALL_THICKNESS * 0.5 - r - 0.08;
    const minXRight = WALL_THICKNESS * 0.5 + r + 0.08;
    const maxXRight = BOX_HALF_X - r - 0.08;
    const maxY = BOX_HALF_Y - r - 0.08;
    const maxZ = BOX_HALF_Z - r - 0.08;

    const minDistSq = (2.15 * r) * (2.15 * r);

    for (let i = 0; i < this.n; i++) {
      const isRightSide = this.params.scenario === 'thermal' && i >= this.n / 2;
      const xLo = isRightSide ? minXRight : minXLeft;
      const xHi = isRightSide ? maxXRight : maxXLeft;

      let px = 0;
      let py = 0;
      let pz = 0;
      for (let attempt = 0; attempt < 60; attempt++) {
        px = xLo + rand() * (xHi - xLo);
        py = -maxY + rand() * (2 * maxY);
        pz = -maxZ + rand() * (2 * maxZ);
        let ok = true;
        for (let j = 0; j < i; j++) {
          const dx = px - this.pos[j * 3];
          const dy = py - this.pos[j * 3 + 1];
          const dz = pz - this.pos[j * 3 + 2];
          if (dx * dx + dy * dy + dz * dz < minDistSq) {
            ok = false;
            break;
          }
        }
        if (ok) break;
      }

      this.pos[i * 3] = px;
      this.pos[i * 3 + 1] = py;
      this.pos[i * 3 + 2] = pz;

      // Random isotropic 3D direction
      const theta = rand() * Math.PI * 2;
      const cosPhi = rand() * 2 - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));

      let speed = 3.1 + rand() * 1.4;
      if (this.params.scenario === 'thermal') {
        speed = isRightSide ? 1.05 + rand() * 0.45 : 4.85 + rand() * 1.1;
      }

      this.vel[i * 3] = speed * sinPhi * Math.cos(theta);
      this.vel[i * 3 + 1] = speed * cosPhi;
      this.vel[i * 3 + 2] = speed * sinPhi * Math.sin(theta);
      this.speedArr[i] = speed;
    }

    this.recordHistory();
  }

  public step(dt: number, subSteps = 3): void {
    const subDt = dt / subSteps;
    const n = this.n;
    const pos = this.pos;
    const vel = this.vel;
    const r = PARTICLE_RADIUS;
    const minDist = 2 * r;
    const minDistSq = minDist * minDist;

    const boundX = BOX_HALF_X - r;
    const boundY = BOX_HALF_Y - r;
    const boundZ = BOX_HALF_Z - r;

    const wallHalf = WALL_THICKNESS * 0.5 + r;
    const portHalfY = BOX_HALF_Y * this.params.apertureSize;
    const portHalfZ = BOX_HALF_Z * this.params.apertureSize;

    for (let s = 0; s < subSteps; s++) {
      this.steps++;
      this.time += subDt;

      // 1. Drift + Exterior Wall & Central Aperture Partition Collisions
      for (let i = 0; i < n; i++) {
        const idx = i * 3;
        const prevX = pos[idx];
        let x = prevX + vel[idx] * subDt;
        let y = pos[idx + 1] + vel[idx + 1] * subDt;
        let z = pos[idx + 2] + vel[idx + 2] * subDt;

        // Outer X walls
        if (x < -boundX) {
          x = -boundX + (-boundX - x);
          vel[idx] = Math.abs(vel[idx]);
        } else if (x > boundX) {
          x = boundX - (x - boundX);
          vel[idx] = -Math.abs(vel[idx]);
        }

        // Outer Y walls
        if (y < -boundY) {
          y = -boundY + (-boundY - y);
          vel[idx + 1] = Math.abs(vel[idx + 1]);
        } else if (y > boundY) {
          y = boundY - (y - boundY);
          vel[idx + 1] = -Math.abs(vel[idx + 1]);
        }

        // Outer Z walls
        if (z < -boundZ) {
          z = -boundZ + (-boundZ - z);
          vel[idx + 2] = Math.abs(vel[idx + 2]);
        } else if (z > boundZ) {
          z = boundZ - (z - boundZ);
          vel[idx + 2] = -Math.abs(vel[idx + 2]);
        }

        // Central dividing wall at X = 0 with rectangular central aperture
        const inAperture = Math.abs(y) < portHalfY && Math.abs(z) < portHalfZ;
        if (!inAperture) {
          if (prevX <= -wallHalf && x > -wallHalf) {
            x = -wallHalf - (x + wallHalf);
            vel[idx] = -Math.abs(vel[idx]);
          } else if (prevX >= wallHalf && x < wallHalf) {
            x = wallHalf + (wallHalf - x);
            vel[idx] = Math.abs(vel[idx]);
          } else if (Math.abs(x) < wallHalf) {
            if (x < 0) {
              x = -wallHalf;
              vel[idx] = -Math.abs(vel[idx]);
            } else {
              x = wallHalf;
              vel[idx] = Math.abs(vel[idx]);
            }
          }
        }

        pos[idx] = x;
        pos[idx + 1] = y;
        pos[idx + 2] = z;
      }

      // 2. Pairwise 3D Elastic Sphere-Sphere Collisions (momentum & energy conserving)
      for (let i = 0; i < n; i++) {
        const i3 = i * 3;
        const xi = pos[i3];
        const yi = pos[i3 + 1];
        const zi = pos[i3 + 2];

        for (let j = i + 1; j < n; j++) {
          const j3 = j * 3;
          const dx = pos[j3] - xi;
          const dy = pos[j3 + 1] - yi;
          const dz = pos[j3 + 2] - zi;
          const distSq = dx * dx + dy * dy + dz * dz;

          if (distSq < minDistSq && distSq > 1e-9) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const ny = dy / dist;
            const nz = dz / dist;

            // Positional correction to prevent sphere overlap
            const overlap = 0.5 * (minDist - dist);
            pos[i3] -= nx * overlap;
            pos[i3 + 1] -= ny * overlap;
            pos[i3 + 2] -= nz * overlap;
            pos[j3] += nx * overlap;
            pos[j3 + 1] += ny * overlap;
            pos[j3 + 2] += nz * overlap;

            // Relative velocity along contact normal
            const dvx = vel[i3] - vel[j3];
            const dvy = vel[i3 + 1] - vel[j3 + 1];
            const dvz = vel[i3 + 2] - vel[j3 + 2];
            const vn = dvx * nx + dvy * ny + dvz * nz;

            if (vn > 0) {
              vel[i3] -= vn * nx;
              vel[i3 + 1] -= vn * ny;
              vel[i3 + 2] -= vn * nz;
              vel[j3] += vn * nx;
              vel[j3 + 1] += vn * ny;
              vel[j3 + 2] += vn * nz;
            }
          }
        }
      }
    }

    for (let i = 0; i < n; i++) {
      const i3 = i * 3;
      const vx = vel[i3];
      const vy = vel[i3 + 1];
      const vz = vel[i3 + 2];
      this.speedArr[i] = Math.sqrt(vx * vx + vy * vy + vz * vz);
    }

    // Record history sample roughly every 0.12 time units
    const lastT = this.history.length > 0 ? this.history[this.history.length - 1].time : -1;
    if (this.time - lastT >= 0.12) {
      this.recordHistory();
    }
  }

  private recordHistory(): void {
    const obs = this.computeCountsAndTemps();
    this.history.push({
      time: this.time,
      sOverKb: obs.sOverKb,
      nL: obs.nL,
      tLeft: obs.tLeft,
      tRight: obs.tRight,
    });
    if (this.history.length > 260) {
      this.history.shift();
    }
  }

  private computeCountsAndTemps() {
    let nL = 0;
    let sumSqL = 0;
    let sumSqR = 0;
    for (let i = 0; i < this.n; i++) {
      const i3 = i * 3;
      const vSq =
        this.vel[i3] * this.vel[i3] +
        this.vel[i3 + 1] * this.vel[i3 + 1] +
        this.vel[i3 + 2] * this.vel[i3 + 2];
      if (this.pos[i3] < 0) {
        nL++;
        sumSqL += vSq;
      } else {
        sumSqR += vSq;
      }
    }
    const nR = this.n - nL;
    const sOverKb = computeBoltzmannLnOmega(nL, this.n);
    // Scaled effective temperatures in Kelvin for intuitive Carnot readout (mean v^2 * 30K)
    const tLeft = nL > 0 ? (sumSqL / nL) * 28 : 0;
    const tRight = nR > 0 ? (sumSqR / nR) * 28 : 0;
    return { nL, nR, sOverKb, tLeft, tRight };
  }

  public getObservables(): EntropyObservables {
    const { nL, nR, sOverKb, tLeft, tRight } = this.computeCountsAndTemps();
    const tHot = Math.max(tLeft, tRight, 1);
    const tCold = Math.min(tLeft, tRight);
    const carnotMaxEff =
      tLeft > 0 && tRight > 0 ? Math.max(0, 1 - tCold / tHot) : 0;

    return {
      steps: this.steps,
      time: this.time,
      nTotal: this.n,
      nL,
      nR,
      sOverKb,
      sMaxOverKb: this.sMaxOverKb,
      omegaLabel: formatExpFromLn(sOverKb),
      returnProbLabel: this.returnProbLabel,
      tLeft,
      tRight,
      carnotMaxEff,
    };
  }
}
