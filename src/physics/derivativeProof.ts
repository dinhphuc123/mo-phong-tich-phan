export type DerivativeStage = 'initial' | 'converging' | 'tangent' | 'conclusion';

export interface DerivativeParams {
  x0: number;
}

export interface DerivativeFrameState {
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  qx: number;
  qy: number;
  slope: number; // Δy / Δx = 2*x0 + dx
  exactDerivative: number; // 2 * x0
  progress: number; // 0..1
  stage: DerivativeStage;
  stageIndex: 1 | 2 | 3 | 4;
  stageLabel: string;
  isTangent: boolean;
  conclusionAlpha: number;
}

export const DX_START = 2.5;
export const DX_MIN = 0.001;

/**
 * Computes exact geometry and eased convergence state for Newton's Derivative limit
 * on f(x) = x^2 at x0:
 *   f'(x0) = lim_{Δx -> 0} ((x0 + Δx)^2 - x0^2) / Δx = 2*x0
 *
 * Timeline (progress in [0, 1]):
 * - [0.00, 0.16]: Stage 1 (Initial hold at Δx = 2.5 showing wide secant line)
 * - [0.16, 0.72]: Stage 2 (Smooth eased deceleration Δx: 2.5 -> 0.001)
 * - [0.72, 0.84]: Stage 3 (Q coincides with P; secant locks into red tangent line)
 * - [0.84, 1.00]: Stage 4 (Conclusion pause highlighting f'(x0) = 2*x0)
 */
export function computeDerivativeState(
  x0: number,
  rawProgress: number,
): DerivativeFrameState {
  const progress = Math.max(0, Math.min(1, rawProgress));
  const y0 = x0 * x0;
  const exactDerivative = 2 * x0;

  let dx = DX_START;
  let stage: DerivativeStage = 'initial';
  let stageIndex: 1 | 2 | 3 | 4 = 1;
  let stageLabel = 'Giai đoạn 1: Đường cát tuyến qua P và Q (tốc độ biến thiên trung bình)';
  let conclusionAlpha = 0;

  if (progress < 0.16) {
    dx = DX_START;
    stage = 'initial';
    stageIndex = 1;
    stageLabel = `Giai đoạn 1: Điểm Q cách P một khoảng Δx = ${DX_START.toFixed(2)} (Cát tuyến)`;
  } else if (progress < 0.72) {
    const u = (progress - 0.16) / 0.56;
    // Smooth quartic deceleration easing so convergence near Δx -> 0 is clearly visible
    const eased = 1 - Math.pow(1 - u, 3.2);
    dx = DX_START * (1 - eased) + DX_MIN * eased;
    stage = 'converging';
    stageIndex = 2;
    stageLabel = 'Giai đoạn 2: Cho Δx → 0 — Điểm Q trượt về P, cát tuyến tiến tới tiếp tuyến';
  } else if (progress < 0.84) {
    dx = DX_MIN;
    stage = 'tangent';
    stageIndex = 3;
    stageLabel = 'Giai đoạn 3: Khi Δx → 0, cát tuyến trở thành Tiếp tuyến tại P';
    conclusionAlpha = Math.min(1, (progress - 0.72) / 0.08);
  } else {
    dx = DX_MIN;
    stage = 'conclusion';
    stageIndex = 4;
    stageLabel = `Giai đoạn 4: Hội tụ chính xác tại đạo hàm f'(${x0.toFixed(1)}) = ${exactDerivative.toFixed(1)}`;
    conclusionAlpha = 1;
  }

  const qx = x0 + dx;
  const qy = qx * qx;
  const dy = qy - y0;
  const slope = dy / dx;
  const isTangent = dx < 0.04;

  return {
    x0,
    y0,
    dx,
    dy,
    qx,
    qy,
    slope,
    exactDerivative,
    progress,
    stage,
    stageIndex,
    stageLabel,
    isTangent,
    conclusionAlpha,
  };
}
