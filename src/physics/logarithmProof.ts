export type LogarithmStage = 'aligned' | 'sliding' | 'reading' | 'conclusion';

export interface LogarithmParams {
  x: number;
  y: number;
}

export interface LogarithmFrameState {
  x: number;
  y: number;
  product: number;
  u1: number; // log2(x)
  u2: number; // log2(y)
  uSum: number; // log2(x * y) = u1 + u2
  log10x: number;
  log10y: number;
  log10Prod: number;
  progress: number; // 0..1
  stage: LogarithmStage;
  stageIndex: 1 | 2 | 3 | 4;
  stageLabel: string;
  // Smooth interpolation factors
  slideFactor: number; // 0 -> 1: slides u2 & Scale B right by log(x)
  projectFactor: number; // 0 -> 1: draws projection lines to x*y
  conclusionAlpha: number; // 0 -> 1: displays log(x)+log(y)=log(xy)
}

/**
 * Computes exact logarithm coordinates and 4-stage linear interpolation state
 * for log_b(x * y) = log_b(x) + log_b(y) and the Napier Slide Rule mechanism.
 *
 * Domain: x, y in [1.2, 3.8] => product in [1.44, 14.44], fitting inside [1, 16] (u in [0, 4]).
 *
 * Timeline (progress in [0, 1]):
 * - [0.00, 0.20]: Stage 1 (Aligned pause at tick 1; marks u1 and u2)
 * - [0.20, 0.52]: Stage 2 (Slide Scale B by log(x) & stack vector u2 after u1)
 * - [0.52, 0.78]: Stage 3 (Project from u1+u2 up to 2^(u1+u2) and from y on B down to x*y on A)
 * - [0.78, 1.00]: Stage 4 (Conclusion hold displaying log(x) + log(y) = log(x*y))
 */
export function computeLogarithmState(
  x: number,
  y: number,
  rawProgress: number,
): LogarithmFrameState {
  const progress = Math.max(0, Math.min(1, rawProgress));
  const product = x * y;
  const u1 = Math.log2(x);
  const u2 = Math.log2(y);
  const uSum = u1 + u2;

  const log10x = Math.log10(x);
  const log10y = Math.log10(y);
  const log10Prod = log10x + log10y;

  let slideFactor = 0;
  let projectFactor = 0;
  let conclusionAlpha = 0;
  let stage: LogarithmStage = 'aligned';
  let stageIndex: 1 | 2 | 3 | 4 = 1;
  let stageLabel = 'Giai đoạn 1: Hai thước A và B trùng khớp tại vạch 1';

  if (progress < 0.20) {
    stage = 'aligned';
    stageIndex = 1;
    stageLabel = 'Giai đoạn 1: Hai thước trùng tại vạch 1 · Đánh dấu u₁ = log₂(x) và u₂ = log₂(y)';
  } else if (progress < 0.52) {
    stage = 'sliding';
    stageIndex = 2;
    slideFactor = (progress - 0.20) / 0.32;
    stageLabel = 'Giai đoạn 2: Trượt thước B sang phải đoạn log(x) (cộng nối tiếp đoạn u₁ + u₂)';
  } else if (progress < 0.78) {
    stage = 'reading';
    stageIndex = 3;
    slideFactor = 1;
    projectFactor = Math.min(1, (progress - 0.52) / 0.18);
    stageLabel = 'Giai đoạn 3: Cộng thêm đoạn log(y) và chiếu đọc tích x · y trên thước A';
  } else {
    stage = 'conclusion';
    stageIndex = 4;
    slideFactor = 1;
    projectFactor = 1;
    conclusionAlpha = Math.min(1, (progress - 0.78) / 0.08);
    stageLabel = 'Giai đoạn 4: Kết luận đẳng cấu phép nhân ↔ phép cộng: log(x) + log(y) = log(x·y)';
  }

  return {
    x,
    y,
    product,
    u1,
    u2,
    uSum,
    log10x,
    log10y,
    log10Prod,
    progress,
    stage,
    stageIndex,
    stageLabel,
    slideFactor,
    projectFactor,
    conclusionAlpha,
  };
}
