export type IntegratorMethod = 'split-step' | 'rk4';
export type PotentialPreset = 'free' | 'barrier' | 'harmonic';

export interface WavepacketParams {
  sigma0: number;
  k0: number;
  x0: number;
  potential: PotentialPreset;
  method: IntegratorMethod;
}

export interface QuantumObservables {
  time: number;
  norm: number;
  meanX: number;
  sigmaX: number;
  analyticSigmaX: number;
  maxDensity: number;
}

/**
 * 1D Time-Dependent Schrödinger Equation Solver (ħ = 1, m = 1):
 *   i ∂ψ/∂t = - (1/2) ∂²ψ/∂x² + V(x) ψ
 *
 * Supports:
 * - Split-Step Fourier (Strang splitting, exact dispersion for V=0, unitary norm)
 * - 4th-Order Runge-Kutta (RK4) with 4th-order finite-difference Laplacian
 */
export class Schrodinger1DSolver {
  public readonly n: number;
  public readonly xMin: number;
  public readonly xMax: number;
  public readonly dx: number;
  public readonly x: Float64Array;
  public readonly k: Float64Array;
  public readonly V: Float64Array;
  public readonly psiRe: Float64Array;
  public readonly psiIm: Float64Array;
  public readonly density: Float64Array;

  public time = 0;
  public params: WavepacketParams;

  // Scratch buffers for zero-GC stepping
  private readonly tmpRe: Float64Array;
  private readonly tmpIm: Float64Array;
  private readonly k1Re: Float64Array;
  private readonly k1Im: Float64Array;
  private readonly k2Re: Float64Array;
  private readonly k2Im: Float64Array;
  private readonly k3Re: Float64Array;
  private readonly k3Im: Float64Array;
  private readonly k4Re: Float64Array;
  private readonly k4Im: Float64Array;
  private readonly workRe: Float64Array;
  private readonly workIm: Float64Array;

  // Bit-reversal table & twiddle factors for radix-2 FFT
  private readonly bitRev: Uint16Array;
  private readonly cosTable: Float64Array;
  private readonly sinTable: Float64Array;

  constructor(n = 512, xMin = -30, xMax = 30, initialParams?: Partial<WavepacketParams>) {
    this.n = n;
    this.xMin = xMin;
    this.xMax = xMax;
    this.dx = (xMax - xMin) / n;

    this.x = new Float64Array(n);
    this.k = new Float64Array(n);
    this.V = new Float64Array(n);
    this.psiRe = new Float64Array(n);
    this.psiIm = new Float64Array(n);
    this.density = new Float64Array(n);

    this.tmpRe = new Float64Array(n);
    this.tmpIm = new Float64Array(n);
    this.k1Re = new Float64Array(n);
    this.k1Im = new Float64Array(n);
    this.k2Re = new Float64Array(n);
    this.k2Im = new Float64Array(n);
    this.k3Re = new Float64Array(n);
    this.k3Im = new Float64Array(n);
    this.k4Re = new Float64Array(n);
    this.k4Im = new Float64Array(n);
    this.workRe = new Float64Array(n);
    this.workIm = new Float64Array(n);

    const L = xMax - xMin;
    const dk = (2 * Math.PI) / L;
    for (let i = 0; i < n; i++) {
      this.x[i] = xMin + i * this.dx;
      const ki = i <= n / 2 ? i : i - n;
      this.k[i] = ki * dk;
    }

    // Precompute FFT bit-reversal & twiddles
    const bits = Math.round(Math.log2(n));
    this.bitRev = new Uint16Array(n);
    for (let i = 0; i < n; i++) {
      let r = 0;
      for (let b = 0; b < bits; b++) {
        if ((i >> b) & 1) r |= 1 << (bits - 1 - b);
      }
      this.bitRev[i] = r;
    }
    this.cosTable = new Float64Array(n / 2);
    this.sinTable = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) {
      const angle = (-2 * Math.PI * i) / n;
      this.cosTable[i] = Math.cos(angle);
      this.sinTable[i] = Math.sin(angle);
    }

    this.params = {
      sigma0: initialParams?.sigma0 ?? 1.35,
      k0: initialParams?.k0 ?? 2.2,
      x0: initialParams?.x0 ?? -12.0,
      potential: initialParams?.potential ?? 'free',
      method: initialParams?.method ?? 'split-step',
    };

    this.reset(this.params);
  }

  public setPotential(preset: PotentialPreset): void {
    this.params.potential = preset;
    for (let i = 0; i < this.n; i++) {
      const xi = this.x[i];
      if (preset === 'free') {
        this.V[i] = 0;
      } else if (preset === 'barrier') {
        // Smooth Gaussian potential barrier centered at x = 2.0
        const d = xi - 2.0;
        this.V[i] = 3.2 * Math.exp(-(d * d) / (2 * 0.85 * 0.85));
      } else {
        // Harmonic oscillator trap V(x) = 0.5 * omega^2 * x^2
        const omega = 0.22;
        this.V[i] = 0.5 * omega * omega * xi * xi;
      }
    }
  }

  public reset(nextParams?: Partial<WavepacketParams>): void {
    if (nextParams) {
      this.params = { ...this.params, ...nextParams };
    }
    this.setPotential(this.params.potential);
    this.time = 0;

    const { sigma0, k0, x0 } = this.params;
    const normFactor = Math.pow(2 * Math.PI * sigma0 * sigma0, -0.25);
    const inv4SigSq = 1 / (4 * sigma0 * sigma0);

    let sumProb = 0;
    for (let i = 0; i < this.n; i++) {
      const xi = this.x[i];
      const dx0 = xi - x0;
      const env = normFactor * Math.exp(-dx0 * dx0 * inv4SigSq);
      const phase = k0 * xi;
      const re = env * Math.cos(phase);
      const im = env * Math.sin(phase);
      this.psiRe[i] = re;
      this.psiIm[i] = im;
      const p = re * re + im * im;
      this.density[i] = p;
      sumProb += p * this.dx;
    }

    // Exact discrete normalization
    if (sumProb > 0) {
      const invSqrt = 1 / Math.sqrt(sumProb);
      for (let i = 0; i < this.n; i++) {
        this.psiRe[i] *= invSqrt;
        this.psiIm[i] *= invSqrt;
        this.density[i] = this.psiRe[i] * this.psiRe[i] + this.psiIm[i] * this.psiIm[i];
      }
    }
  }

  public step(dtTotal: number): void {
    if (dtTotal <= 0) return;

    if (this.params.method === 'split-step') {
      const maxSubDt = 0.025;
      const steps = Math.max(1, Math.ceil(dtTotal / maxSubDt));
      const dt = dtTotal / steps;
      for (let s = 0; s < steps; s++) {
        this.stepSplitFourier(dt);
      }
    } else {
      // RK4 stability for 1D Schrödinger 4th-order stencil: dt <= 0.4 * dx^2
      const maxSubDt = Math.min(0.004, 0.38 * this.dx * this.dx);
      const steps = Math.max(1, Math.ceil(dtTotal / maxSubDt));
      const dt = dtTotal / steps;
      for (let s = 0; s < steps; s++) {
        this.stepRK4(dt);
      }
    }

    this.time += dtTotal;
    for (let i = 0; i < this.n; i++) {
      const re = this.psiRe[i];
      const im = this.psiIm[i];
      this.density[i] = re * re + im * im;
    }
  }

  private stepSplitFourier(dt: number): void {
    const n = this.n;
    const halfDt = 0.5 * dt;

    // 1. Half-step potential in position space
    for (let i = 0; i < n; i++) {
      const angle = -this.V[i] * halfDt;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const re = this.psiRe[i];
      const im = this.psiIm[i];
      this.tmpRe[i] = re * c - im * s;
      this.tmpIm[i] = re * s + im * c;
    }

    // 2. Forward FFT
    this.fft(this.tmpRe, this.tmpIm, false);

    // 3. Full-step kinetic propagator in k-space: exp(-i * (k^2 / 2) * dt)
    for (let i = 0; i < n; i++) {
      const ki = this.k[i];
      const angle = -0.5 * ki * ki * dt;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const re = this.tmpRe[i];
      const im = this.tmpIm[i];
      this.tmpRe[i] = re * c - im * s;
      this.tmpIm[i] = re * s + im * c;
    }

    // 4. Inverse FFT
    this.fft(this.tmpRe, this.tmpIm, true);

    // 5. Half-step potential in position space
    for (let i = 0; i < n; i++) {
      const angle = -this.V[i] * halfDt;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const re = this.tmpRe[i];
      const im = this.tmpIm[i];
      this.psiRe[i] = re * c - im * s;
      this.psiIm[i] = re * s + im * c;
    }
  }

  /**
   * Computes dψ/dt = -i H ψ = -i (-1/2 ∂²ψ/∂x² + V(x)ψ)
   * using 4th-order central difference on periodic domain.
   */
  private computeRhs(
    inRe: Float64Array,
    inIm: Float64Array,
    outRe: Float64Array,
    outIm: Float64Array,
  ): void {
    const n = this.n;
    const inv12Dx2 = 1 / (12 * this.dx * this.dx);
    const mask = n - 1; // n is power of 2

    for (let i = 0; i < n; i++) {
      const im2 = (i - 2) & mask;
      const im1 = (i - 1) & mask;
      const ip1 = (i + 1) & mask;
      const ip2 = (i + 2) & mask;

      const lapRe =
        (-inRe[im2] + 16 * inRe[im1] - 30 * inRe[i] + 16 * inRe[ip1] - inRe[ip2]) * inv12Dx2;
      const lapIm =
        (-inIm[im2] + 16 * inIm[im1] - 30 * inIm[i] + 16 * inIm[ip1] - inIm[ip2]) * inv12Dx2;

      const v = this.V[i];
      const hRe = -0.5 * lapRe + v * inRe[i];
      const hIm = -0.5 * lapIm + v * inIm[i];

      // -i * (hRe + i * hIm) = hIm - i * hRe
      outRe[i] = hIm;
      outIm[i] = -hRe;
    }
  }

  private stepRK4(dt: number): void {
    const n = this.n;
    const halfDt = 0.5 * dt;

    this.computeRhs(this.psiRe, this.psiIm, this.k1Re, this.k1Im);

    for (let i = 0; i < n; i++) {
      this.workRe[i] = this.psiRe[i] + halfDt * this.k1Re[i];
      this.workIm[i] = this.psiIm[i] + halfDt * this.k1Im[i];
    }
    this.computeRhs(this.workRe, this.workIm, this.k2Re, this.k2Im);

    for (let i = 0; i < n; i++) {
      this.workRe[i] = this.psiRe[i] + halfDt * this.k2Re[i];
      this.workIm[i] = this.psiIm[i] + halfDt * this.k2Im[i];
    }
    this.computeRhs(this.workRe, this.workIm, this.k3Re, this.k3Im);

    for (let i = 0; i < n; i++) {
      this.workRe[i] = this.psiRe[i] + dt * this.k3Re[i];
      this.workIm[i] = this.psiIm[i] + dt * this.k3Im[i];
    }
    this.computeRhs(this.workRe, this.workIm, this.k4Re, this.k4Im);

    const sixthDt = dt / 6;
    for (let i = 0; i < n; i++) {
      this.psiRe[i] +=
        sixthDt * (this.k1Re[i] + 2 * this.k2Re[i] + 2 * this.k3Re[i] + this.k4Re[i]);
      this.psiIm[i] +=
        sixthDt * (this.k1Im[i] + 2 * this.k2Im[i] + 2 * this.k3Im[i] + this.k4Im[i]);
    }
  }

  private fft(re: Float64Array, im: Float64Array, inverse: boolean): void {
    const n = this.n;
    for (let i = 0; i < n; i++) {
      const j = this.bitRev[i];
      if (i < j) {
        let tr = re[i];
        re[i] = re[j];
        re[j] = tr;
        let ti = im[i];
        im[i] = im[j];
        im[j] = ti;
      }
    }

    const sign = inverse ? -1 : 1;
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1;
      const step = n / size;
      for (let i = 0; i < n; i += size) {
        for (let j = 0; j < half; j++) {
          const tableIdx = j * step;
          const wr = this.cosTable[tableIdx];
          const wi = sign * this.sinTable[tableIdx];
          const idx1 = i + j;
          const idx2 = idx1 + half;
          const tr = wr * re[idx2] - wi * im[idx2];
          const ti = wr * im[idx2] + wi * re[idx2];
          re[idx2] = re[idx1] - tr;
          im[idx2] = im[idx1] - ti;
          re[idx1] += tr;
          im[idx1] += ti;
        }
      }
    }

    if (inverse) {
      const invN = 1 / n;
      for (let i = 0; i < n; i++) {
        re[i] *= invN;
        im[i] *= invN;
      }
    }
  }

  public getObservables(): QuantumObservables {
    let norm = 0;
    let sumX = 0;
    let sumX2 = 0;
    let maxDensity = 0;

    for (let i = 0; i < this.n; i++) {
      const p = this.density[i];
      const w = p * this.dx;
      const xi = this.x[i];
      norm += w;
      sumX += xi * w;
      sumX2 += xi * xi * w;
      if (p > maxDensity) maxDensity = p;
    }

    const meanX = norm > 0 ? sumX / norm : 0;
    const variance = Math.max(0, (norm > 0 ? sumX2 / norm : 0) - meanX * meanX);
    const sigmaX = Math.sqrt(variance);

    const { sigma0 } = this.params;
    const ratio = this.time / (2 * sigma0 * sigma0);
    const analyticSigmaX = sigma0 * Math.sqrt(1 + ratio * ratio);

    return {
      time: this.time,
      norm,
      meanX,
      sigmaX,
      analyticSigmaX,
      maxDensity,
    };
  }
}
