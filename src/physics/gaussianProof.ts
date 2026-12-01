export type CltSourceKind = 'uniform' | 'exponential';

export interface GaussianParams {
  rows: 10 | 12 | 14;
  cltSource: CltSourceKind;
}

export interface GaltonBallSample {
  id: number;
  releaseT: number; // 0..0.80 progress when ball starts falling
  landT: number;    // 0.06..0.88 progress when ball settles in bin
  binIndex: number; // 0..rows
  slotInBin: number; // 0, 1, 2... vertical stacking index inside bin
  /** Cumulative x position in step units [-rows/2 .. +rows/2] after each row r=0..rows */
  pathX: Float32Array;
}

export interface GaltonDataset {
  rows: number;
  totalBalls: number;
  balls: GaltonBallSample[];
  cltSource: CltSourceKind;
  cltBins: number;
  cltZMin: number;
  cltZMax: number;
  /** Normalized densities for n = 1, 2, 5, 30 */
  cltHistN1: Float32Array;
  cltHistN2: Float32Array;
  cltHistN5: Float32Array;
  cltHistN30: Float32Array;
}

export interface GaussianFrameState {
  params: GaussianParams;
  dataset: GaltonDataset;
  progress: number;
  stageIndex: 1 | 2 | 3 | 4;
  stageLabel: string;
  landedCount: number;
  activeFallingCount: number;
  binCounts: Int32Array;
  sampleMean: number; // in [0..rows] bin units
  sampleStd: number;
  theoreticalMean: number;
  theoreticalStd: number;
  cltSampleSizeLabel: string;
  /** Interpolated CLT histogram densities across 36 z-bins */
  cltDensities: Float32Array;
  sigmaBandsAlpha: number;
  conclusionAlpha: number;
}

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

function buildCltHistogram(
  source: CltSourceKind,
  n: number,
  numDraws: number,
  zMin: number,
  zMax: number,
  numBins: number,
  rand: () => number,
): Float32Array {
  const counts = new Float32Array(numBins);
  const binW = (zMax - zMin) / numBins;
  const mu0 = source === 'uniform' ? 0.5 : 1.0;
  const sig0 = source === 'uniform' ? 1 / Math.sqrt(12) : 1.0;
  const se = sig0 / Math.sqrt(n);

  for (let d = 0; d < numDraws; d++) {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const u = Math.max(1e-7, Math.min(1 - 1e-7, rand()));
      sum += source === 'uniform' ? u : -Math.log(u);
    }
    const mean = sum / n;
    const z = (mean - mu0) / se;
    const bi = Math.floor((z - zMin) / binW);
    if (bi >= 0 && bi < numBins) {
      counts[bi] += 1;
    }
  }

  // Normalize to probability density
  const norm = 1 / (numDraws * binW);
  for (let b = 0; b < numBins; b++) {
    counts[b] *= norm;
  }
  return counts;
}

const TOTAL_BALLS = 1200;
const CLT_BINS = 36;
const CLT_Z_MIN = -3.6;
const CLT_Z_MAX = 3.6;

const DATASET_CACHE = new Map<string, GaltonDataset>();

export function getGaltonDataset(rows: 10 | 12 | 14, cltSource: CltSourceKind): GaltonDataset {
  const key = `${rows}_${cltSource}`;
  const cached = DATASET_CACHE.get(key);
  if (cached) return cached;

  const rand = mulberry32(20260810 + rows * 97 + (cltSource === 'uniform' ? 1 : 2));
  const balls: GaltonBallSample[] = [];
  const binCounters = new Int32Array(rows + 1);

  for (let b = 0; b < TOTAL_BALLS; b++) {
    const pathX = new Float32Array(rows + 1);
    let x = 0;
    let rightCount = 0;
    pathX[0] = 0;

    for (let r = 0; r < rows; r++) {
      const goRight = rand() >= 0.5;
      if (goRight) {
        x += 0.5;
        rightCount += 1;
      } else {
        x -= 0.5;
      }
      pathX[r + 1] = x;
    }

    const slotInBin = binCounters[rightCount]++;
    // Release balls gradually over progress [0.00, 0.78] with gentle ramp
    const frac = b / TOTAL_BALLS;
    const releaseT = Math.pow(frac, 0.92) * 0.78;
    const fallDur = 0.085;
    const landT = Math.min(0.875, releaseT + fallDur);

    balls.push({
      id: b,
      releaseT,
      landT,
      binIndex: rightCount,
      slotInBin,
      pathX,
    });
  }

  const cltRand = mulberry32(991122 + (cltSource === 'uniform' ? 13 : 29));
  const cltHistN1 = buildCltHistogram(cltSource, 1, 6000, CLT_Z_MIN, CLT_Z_MAX, CLT_BINS, cltRand);
  const cltHistN2 = buildCltHistogram(cltSource, 2, 6000, CLT_Z_MIN, CLT_Z_MAX, CLT_BINS, cltRand);
  const cltHistN5 = buildCltHistogram(cltSource, 5, 6000, CLT_Z_MIN, CLT_Z_MAX, CLT_BINS, cltRand);
  const cltHistN30 = buildCltHistogram(cltSource, 30, 6000, CLT_Z_MIN, CLT_Z_MAX, CLT_BINS, cltRand);

  const ds: GaltonDataset = {
    rows,
    totalBalls: TOTAL_BALLS,
    balls,
    cltSource,
    cltBins: CLT_BINS,
    cltZMin: CLT_Z_MIN,
    cltZMax: CLT_Z_MAX,
    cltHistN1,
    cltHistN2,
    cltHistN5,
    cltHistN30,
  };
  DATASET_CACHE.set(key, ds);
  return ds;
}

export function normalPdf(x: number, mu: number, sigma: number): number {
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

function easeInOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function computeGaussianState(
  params: GaussianParams,
  rawProgress: number,
  outBinCounts?: Int32Array,
  outCltDensities?: Float32Array,
): GaussianFrameState {
  const progress = Math.max(0, Math.min(1, rawProgress));
  const dataset = getGaltonDataset(params.rows, params.cltSource);
  const binCounts = outBinCounts ?? new Int32Array(params.rows + 1);
  binCounts.fill(0);

  let landedCount = 0;
  let activeFallingCount = 0;
  let sumX = 0;
  let sumX2 = 0;

  for (let i = 0; i < dataset.balls.length; i++) {
    const ball = dataset.balls[i];
    if (progress >= ball.landT) {
      binCounts[ball.binIndex] += 1;
      landedCount += 1;
      sumX += ball.binIndex;
      sumX2 += ball.binIndex * ball.binIndex;
    } else if (progress >= ball.releaseT) {
      activeFallingCount += 1;
    }
  }

  const theoreticalMean = params.rows * 0.5;
  const theoreticalStd = Math.sqrt(params.rows * 0.25);

  const sampleMean = landedCount > 0 ? sumX / landedCount : theoreticalMean;
  const variance =
    landedCount > 1
      ? Math.max(0, (sumX2 - (sumX * sumX) / landedCount) / (landedCount - 1))
      : theoreticalStd * theoreticalStd;
  const sampleStd = Math.sqrt(variance);

  // Interpolate CLT histogram across n = 1 -> 2 -> 5 -> 30
  const cltDensities = outCltDensities ?? new Float32Array(CLT_BINS);
  let stageIndex: 1 | 2 | 3 | 4 = 1;
  let stageLabel = '';
  let cltSampleSizeLabel = 'n = 1';
  let sigmaBandsAlpha = 0.35;
  let conclusionAlpha = 0;

  if (progress < 0.24) {
    stageIndex = 1;
    const t = easeInOut(Math.max(0, (progress - 0.14) / 0.1));
    for (let b = 0; b < CLT_BINS; b++) {
      cltDensities[b] = dataset.cltHistN1[b] * (1 - t) + dataset.cltHistN2[b] * t;
    }
    cltSampleSizeLabel = t < 0.4 ? 'n = 1 (Phân phối gốc)' : 'n = 1 → 2';
    sigmaBandsAlpha = 0.25;
    stageLabel =
      'Giai đoạn 1: Thả bi qua Bảng Galton (p = 0.5) & Phân phối gốc chưa có dạng chuông (n = 1)';
  } else if (progress < 0.50) {
    stageIndex = 2;
    const t = easeInOut(Math.max(0, (progress - 0.35) / 0.15));
    for (let b = 0; b < CLT_BINS; b++) {
      cltDensities[b] = dataset.cltHistN2[b] * (1 - t) + dataset.cltHistN5[b] * t;
    }
    cltSampleSizeLabel = t < 0.5 ? 'n = 2' : 'n = 2 → 5';
    sigmaBandsAlpha = 0.45 + 0.2 * t;
    stageLabel =
      'Giai đoạn 2: Xấp xỉ De Moivre–Laplace — các cột bi và trung bình mẫu n = 2→5 dần uốn cong hình chuông';
  } else if (progress < 0.87) {
    stageIndex = 3;
    const t = easeInOut(Math.max(0, (progress - 0.54) / 0.24));
    for (let b = 0; b < CLT_BINS; b++) {
      cltDensities[b] = dataset.cltHistN5[b] * (1 - t) + dataset.cltHistN30[b] * t;
    }
    cltSampleSizeLabel = t < 0.35 ? 'n = 5 → 15' : 'n = 30 (Hội tụ Gauss!)';
    sigmaBandsAlpha = 0.65 + 0.35 * t;
    stageLabel =
      'Giai đoạn 3: Hội tụ CLT (n = 30) & Quy tắc thực nghiệm 68.27% (±1σ) · 95.45% (±2σ) · 99.73% (±3σ)';
  } else {
    stageIndex = 4;
    for (let b = 0; b < CLT_BINS; b++) {
      cltDensities[b] = dataset.cltHistN30[b];
    }
    cltSampleSizeLabel = 'n = 30 (Chuẩn tắc N(0,1))';
    sigmaBandsAlpha = 1;
    conclusionAlpha = easeInOut(Math.min(1, (progress - 0.87) / 0.06));
    stageLabel =
      'Kết luận: Tổng các biến ngẫu nhiên độc lập hội tụ về Phân phối chuẩn Gauss f(x) = (1/σ√2π)·exp(−(x−μ)²/2σ²)';
  }

  return {
    params,
    dataset,
    progress,
    stageIndex,
    stageLabel,
    landedCount,
    activeFallingCount,
    binCounts,
    sampleMean,
    sampleStd,
    theoreticalMean,
    theoreticalStd,
    cltSampleSizeLabel,
    cltDensities,
    sigmaBandsAlpha,
    conclusionAlpha,
  };
}
