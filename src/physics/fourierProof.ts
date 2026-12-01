export type FourierSubMode = 'synthesis' | 'analysis';

export interface FourierParams {
  subMode: FourierSubMode;
  /** Max odd harmonic order K in synthesis mode: 'auto' cycles 1 -> 3 -> 5 -> 11 -> 25 */
  harmonicPreset: 'auto' | 1 | 3 | 5 | 11 | 25;
  noiseLevel: number; // 0.0 .. 0.6 for FFT analysis demo
}

export interface EpicycleCircle {
  order: number;
  cx: number;
  cy: number;
  radius: number;
  tipX: number;
  tipY: number;
}

export interface SpectrumBar {
  freqLabel: string;
  freqValue: number;
  amplitude: number;
  active: boolean;
  isSignalPeak: boolean;
}

export interface FourierFrameState {
  progress: number;
  subMode: FourierSubMode;
  theta: number; // 0 .. 2*PI
  maxOddOrder: number;
  activeTermCount: number;
  stageIndex: 1 | 2 | 3 | 4 | 5;
  stageLabel: string;
  formulaEquation: string;
  tipX: number;
  tipY: number;
  epicycles: EpicycleCircle[];
  /** Synthesized or noisy time-domain samples across [0, 2*PI] (newest at index 0 -> scrolling right) */
  waveSamples: Float32Array;
  idealSquareSamples: Float32Array;
  spectrumBars: SpectrumBar[];
  conclusionAlpha: number;
}

export const FOURIER_WAVE_N = 200;

/** Simple deterministic PRNG for reproducible noisy signal in FFT Analysis mode */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface AnalysisCacheEntry {
  noiseLevel: number;
  signal: Float32Array;
  cleanSignal: Float32Array;
  fftAmps: Float32Array; // bins 0..14 Hz
}

let analysisCache: AnalysisCacheEntry | null = null;

function getAnalysisDataset(noiseLevel: number): AnalysisCacheEntry {
  if (analysisCache && Math.abs(analysisCache.noiseLevel - noiseLevel) < 1e-4) {
    return analysisCache;
  }

  const N = 256; // 1 second window at fs = 256 Hz -> exact integer bin frequencies 1..15 Hz
  const signal = new Float32Array(N);
  const cleanSignal = new Float32Array(N);
  const rand = mulberry32(1822);

  for (let n = 0; n < N; n++) {
    const t = n / N;
    const clean =
      0.85 * Math.sin(2 * Math.PI * 2 * t) +
      0.55 * Math.sin(2 * Math.PI * 5 * t) +
      0.38 * Math.sin(2 * Math.PI * 9 * t);
    // Box-Muller-ish zero-mean noise
    const u1 = Math.max(1e-6, rand());
    const u2 = rand();
    const g = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    cleanSignal[n] = clean;
    signal[n] = clean + noiseLevel * g;
  }

  // Exact single-sided DFT amplitude spectrum for k = 0..14 Hz
  const fftAmps = new Float32Array(15);
  for (let k = 0; k < 15; k++) {
    let re = 0;
    let im = 0;
    for (let n = 0; n < N; n++) {
      const ang = (-2 * Math.PI * k * n) / N;
      re += signal[n] * Math.cos(ang);
      im += signal[n] * Math.sin(ang);
    }
    const scale = k === 0 ? 1 / N : 2 / N;
    fftAmps[k] = Math.hypot(re, im) * scale;
  }

  analysisCache = { noiseLevel, signal, cleanSignal, fftAmps };
  return analysisCache;
}

export function computeFourierState(
  params: FourierParams,
  progress: number,
  outWave?: Float32Array,
  outIdeal?: Float32Array,
): FourierFrameState {
  const p = Math.max(0, Math.min(1, progress));
  const waveSamples = outWave ?? new Float32Array(FOURIER_WAVE_N);
  const idealSquareSamples = outIdeal ?? new Float32Array(FOURIER_WAVE_N);

  if (params.subMode === 'analysis') {
    const ds = getAnalysisDataset(params.noiseLevel);
    const theta = p * 2 * Math.PI;
    const tOffset = p; // 0..1s

    // 3 phasor epicycles corresponding to the 3 extracted dominant frequencies (2, 5, 9 Hz)
    const tones: Array<[number, number]> = [
      [2, ds.fftAmps[2]],
      [5, ds.fftAmps[5]],
      [9, ds.fftAmps[9]],
    ];
    const epicycles: EpicycleCircle[] = [];
    let cx = 0;
    let cy = 0;
    for (const [freq, amp] of tones) {
      const ang = freq * 2 * Math.PI * tOffset;
      const tipX = cx + amp * Math.cos(ang);
      const tipY = cy + amp * Math.sin(ang);
      epicycles.push({ order: freq, cx, cy, radius: amp, tipX, tipY });
      cx = tipX;
      cy = tipY;
    }

    // Time-domain scrolling window: index 0 = current tOffset, index i = tOffset - i/N_w
    const N = ds.signal.length;
    for (let i = 0; i < FOURIER_WAVE_N; i++) {
      const tVal = tOffset - i / (FOURIER_WAVE_N - 1);
      let wrapped = tVal % 1;
      if (wrapped < 0) wrapped += 1;
      const sIdx = Math.min(N - 1, Math.floor(wrapped * N));
      waveSamples[i] = ds.signal[sIdx] * 0.72;
      idealSquareSamples[i] = ds.cleanSignal[sIdx] * 0.72;
    }

    const spectrumBars: SpectrumBar[] = [];
    for (let f = 1; f <= 13; f++) {
      const isPeak = f === 2 || f === 5 || f === 9;
      spectrumBars.push({
        freqLabel: `${f}Hz`,
        freqValue: f,
        amplitude: ds.fftAmps[f],
        active: isPeak,
        isSignalPeak: isPeak,
      });
    }

    return {
      progress: p,
      subMode: 'analysis',
      theta,
      maxOddOrder: 9,
      activeTermCount: 3,
      stageIndex: 5,
      stageLabel:
        'Chiều Phân tích (FFT): Tách tín hiệu nhiễu thành 3 vạch phổ rõ nét tại 2 Hz, 5 Hz & 9 Hz',
      formulaEquation: 'f̂(ξ) = ∫ f(t)·e^(−2πiξt) dt  ⇒  |f̂(2)|, |f̂(5)|, |f̂(9)|',
      tipX: cx,
      tipY: cy,
      epicycles,
      waveSamples,
      idealSquareSamples,
      spectrumBars,
      conclusionAlpha: 1,
    };
  }

  // Synthesis Mode: Square Wave with odd harmonics N = 1 -> 3 -> 5 -> 11 -> 25
  let maxOddOrder = 25;
  let stageIndex: 1 | 2 | 3 | 4 | 5 = 5;

  if (params.harmonicPreset === 'auto') {
    if (p < 0.16) {
      maxOddOrder = 1;
      stageIndex = 1;
    } else if (p < 0.34) {
      maxOddOrder = 3;
      stageIndex = 2;
    } else if (p < 0.54) {
      maxOddOrder = 5;
      stageIndex = 3;
    } else if (p < 0.76) {
      maxOddOrder = 11;
      stageIndex = 4;
    } else {
      maxOddOrder = 25;
      stageIndex = 5;
    }
  } else {
    maxOddOrder = params.harmonicPreset;
    stageIndex =
      maxOddOrder === 1
        ? 1
        : maxOddOrder === 3
          ? 2
          : maxOddOrder === 5
            ? 3
            : maxOddOrder === 11
              ? 4
              : 5;
  }

  // Sweep 5 full rotations over the entire animation so each harmonic stage draws cleanly
  const theta = p * 5 * 2 * Math.PI;
  const epicycles: EpicycleCircle[] = [];
  let cx = 0;
  let cy = 0;

  for (let k = 1; k <= maxOddOrder; k += 2) {
    const r = 4 / (k * Math.PI);
    const ang = k * theta;
    const tipX = cx + r * Math.cos(ang);
    const tipY = cy + r * Math.sin(ang);
    epicycles.push({ order: k, cx, cy, radius: r, tipX, tipY });
    cx = tipX;
    cy = tipY;
  }

  // Compute time-domain wave at index 0 = current theta, scrolling backward in phase
  for (let i = 0; i < FOURIER_WAVE_N; i++) {
    const phase = theta - (i / (FOURIER_WAVE_N - 1)) * (2 * Math.PI);
    let ySum = 0;
    for (let k = 1; k <= maxOddOrder; k += 2) {
      ySum += (4 / (k * Math.PI)) * Math.sin(k * phase);
    }
    waveSamples[i] = ySum;
    idealSquareSamples[i] = Math.sin(phase) >= 0 ? 1 : -1;
  }

  // Frequency spectrum bars for harmonics k = 1..25 (highlighting active odd harmonics)
  const spectrumBars: SpectrumBar[] = [];
  for (let k = 1; k <= 25; k += 2) {
    spectrumBars.push({
      freqLabel: `${k}f₀`,
      freqValue: k,
      amplitude: 4 / (k * Math.PI),
      active: k <= maxOddOrder,
      isSignalPeak: k <= maxOddOrder,
    });
  }

  const activeTermCount = (maxOddOrder + 1) / 2;
  const stageLabels: Record<1 | 2 | 3 | 4 | 5, string> = {
    1: 'Giai đoạn 1 (N = 1): Sóng sin cơ bản (4/π)sin(ωt) — mới chỉ là một đường cong tròn',
    2: 'Giai đoạn 2 (K ≤ 3 · 2 sóng): Cộng thêm họa âm bậc 3 — đỉnh bắt đầu dẹt thành xung vuông',
    3: 'Giai đoạn 3 (K ≤ 5 · 3 sóng): Cộng họa âm bậc 5 — cạnh đứng dốc hơn rõ rệt',
    4: 'Giai đoạn 4 (K ≤ 11 · 6 sóng): 6 vòng Epicycles nối tiếp — hiện tượng Gibbs lộ rõ ở góc nhọn',
    5: 'Giai đoạn 5 (K ≤ 25 · 13 sóng): 13 vòng Epicycles hội tụ gần như hoàn hảo thành Sóng vuông!',
  };

  return {
    progress: p,
    subMode: 'synthesis',
    theta,
    maxOddOrder,
    activeTermCount,
    stageIndex,
    stageLabel: stageLabels[stageIndex],
    formulaEquation: `f(t) = (4/π) Σ [1/k · sin(kωt)],  k = 1, 3, ..., ${maxOddOrder}`,
    tipX: cx,
    tipY: cy,
    epicycles,
    waveSamples,
    idealSquareSamples,
    spectrumBars,
    conclusionAlpha: maxOddOrder >= 11 || p > 0.6 ? 1 : 0.35,
  };
}
