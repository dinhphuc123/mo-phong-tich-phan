export type MaxwellSourceKind = 'dipole' | 'pulse';
export type MaxwellMediumKind = 'vacuum' | 'dielectric';

export interface MaxwellParams {
  source: MaxwellSourceKind;
  medium: MaxwellMediumKind;
  frequency: number; // 0.6..2.0
  showVectors: boolean;
  showPoynting: boolean;
}

export interface MaxwellObservables {
  steps: number;
  time: number;
  refractiveIndex: number;
  waveSpeedRatio: number; // v / c
  maxE: number;
  maxB: number;
  maxS: number;
  dEdtSource: number;
  dBdtSource: number;
}

export const MAXWELL_N = 260;
export const MAXWELL_SC = 0.85; // Courant number c0 * dt / dx <= 1
export const MAXWELL_SRC_IDX = 42;
export const MAXWELL_SLAB_START = 148;

export class MaxwellSolver {
  public readonly n = MAXWELL_N;
  public params: MaxwellParams;
  public steps = 0;
  public time = 0;

  public readonly ey = new Float32Array(MAXWELL_N);
  public readonly bz = new Float32Array(MAXWELL_N);
  public readonly poynting = new Float32Array(MAXWELL_N);
  public readonly epsR = new Float32Array(MAXWELL_N);

  private prevEyCenter = 0;
  private prevBzCenter = 0;
  private dEdtSample = 0;
  private dBdtSample = 0;

  constructor(initialParams: MaxwellParams, warmupSteps = 180) {
    this.params = { ...initialParams };
    this.reset(initialParams, warmupSteps);
  }

  public buildMedium(medium: MaxwellMediumKind): void {
    for (let i = 0; i < this.n; i++) {
      if (medium === 'dielectric' && i >= MAXWELL_SLAB_START) {
        // Smooth 6-cell edge transition to reduce grid staircasing while keeping reflection crisp
        const ramp = Math.min(1, (i - MAXWELL_SLAB_START) / 5);
        this.epsR[i] = 1.0 + 1.25 * ramp; // eps_r -> 2.25 => n = 1.5
      } else {
        this.epsR[i] = 1.0;
      }
    }
  }

  public reset(nextParams?: MaxwellParams, warmupSteps = 0): void {
    if (nextParams) {
      this.params = { ...nextParams };
    }
    this.buildMedium(this.params.medium);
    this.ey.fill(0);
    this.bz.fill(0);
    this.poynting.fill(0);
    this.steps = 0;
    this.time = 0;
    this.dEdtSample = 0;
    this.dBdtSample = 0;

    if (this.params.source === 'pulse') {
      // Pure rightward-traveling Gaussian EM wave packet
      const x0 = 56;
      const sigma = 11.5;
      for (let i = 0; i < this.n - 1; i++) {
        const dxE = i - x0;
        this.ey[i] = Math.exp(-(dxE * dxE) / (2 * sigma * sigma));
        const dxB = i + 0.5 + 0.5 * MAXWELL_SC - x0;
        this.bz[i] = Math.exp(-(dxB * dxB) / (2 * sigma * sigma));
      }
      this.updatePoynting();
    }

    if (warmupSteps > 0) {
      this.step(warmupSteps);
    }
  }

  public step(numSteps: number): void {
    const { n, ey, bz, epsR } = this;
    const sc = MAXWELL_SC;
    const omega = 0.145 * this.params.frequency;

    // Precompute Mur 1st-order ABC coefficients at x=0 and x=n-1
    const cL = 1.0 / Math.sqrt(epsR[0]);
    const sL = sc * cL;
    const kL = (sL - 1.0) / (sL + 1.0);

    const cR = 1.0 / Math.sqrt(epsR[n - 1]);
    const sR = sc * cR;
    const kR = (sR - 1.0) / (sR + 1.0);

    const probeIdx = Math.floor(n * 0.42);

    for (let s = 0; s < numSteps; s++) {
      this.steps++;
      this.time += sc;

      this.prevEyCenter = ey[probeIdx];
      this.prevBzCenter = bz[probeIdx];

      const e0Prev = ey[0];
      const e1Prev = ey[1];
      const en1Prev = ey[n - 1];
      const en2Prev = ey[n - 2];

      // 1. Faraday's Law: dB_z/dt = -dE_y/dx
      for (let i = 0; i < n - 1; i++) {
        bz[i] -= sc * (ey[i + 1] - ey[i]);
      }

      // 2. Ampère-Maxwell Law (with Displacement Current): eps * dE_y/dt = -dB_z/dx
      for (let i = 1; i < n - 1; i++) {
        ey[i] -= (sc / epsR[i]) * (bz[i] - bz[i - 1]);
      }

      // 3. Soft dipole antenna source (only in 'dipole' mode)
      if (this.params.source === 'dipole') {
        const ramp = Math.min(1, this.steps / 28);
        ey[MAXWELL_SRC_IDX] += ramp * 0.24 * Math.sin(omega * this.time);
      }

      // 4. Mur 1st-order Absorbing Boundary Conditions
      ey[0] = e1Prev + kL * (ey[1] - e0Prev);
      ey[n - 1] = en2Prev + kR * (ey[n - 2] - en1Prev);

      this.dEdtSample = (ey[probeIdx] - this.prevEyCenter) / sc;
      this.dBdtSample = (bz[probeIdx] - this.prevBzCenter) / sc;
    }

    // In pulse mode, loop automatically once pulse leaves the right boundary
    if (this.params.source === 'pulse') {
      let energy = 0;
      for (let i = 0; i < n; i++) {
        energy += ey[i] * ey[i] + bz[i] * bz[i];
      }
      if (energy < 0.08) {
        this.reset(this.params, 0);
        return;
      }
    }

    this.updatePoynting();
  }

  private updatePoynting(): void {
    const { n, ey, bz, poynting } = this;
    for (let i = 0; i < n - 1; i++) {
      const bAvg = 0.5 * (bz[i] + (i > 0 ? bz[i - 1] : bz[i]));
      poynting[i] = ey[i] * bAvg;
    }
    poynting[n - 1] = ey[n - 1] * bz[n - 2];
  }

  public getObservables(): MaxwellObservables {
    let maxE = 0;
    let maxB = 0;
    let maxS = 0;
    for (let i = 0; i < this.n; i++) {
      const ae = Math.abs(this.ey[i]);
      const ab = Math.abs(this.bz[i]);
      const as = Math.abs(this.poynting[i]);
      if (ae > maxE) maxE = ae;
      if (ab > maxB) maxB = ab;
      if (as > maxS) maxS = as;
    }

    const nRef = this.params.medium === 'dielectric' ? 1.5 : 1.0;
    return {
      steps: this.steps,
      time: this.time,
      refractiveIndex: nRef,
      waveSpeedRatio: 1.0 / nRef,
      maxE,
      maxB,
      maxS,
      dEdtSource: this.dEdtSample,
      dBdtSource: this.dBdtSample,
    };
  }
}
