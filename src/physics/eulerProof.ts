export type EulerStage = 'rot90' | 'rot180' | 'rot270' | 'rot360' | 'euler-wave' | 'conclusion';

export interface EulerParams {
  omega: number; // angular frequency multiplier for stage 2 wave visualization
}

export interface EulerFrameState {
  progress: number; // 0..1
  stage: EulerStage;
  stageIndex: 1 | 2 | 3;
  stageLabel: string;
  phase: 'i-powers' | 'euler-wave';
  theta: number; // current angle in radians
  cosVal: number; // Re(z)
  sinVal: number; // Im(z)
  /** Cardinal step achieved in Stage 1: 0=1, 1=i, 2=-1, 3=-i, 4=1 */
  powerStep: 0 | 1 | 2 | 3 | 4;
  powerEquation: string;
  waveThetaMax: number; // 0..4*pi drawn on right wave plot
  showEulerIdentity: boolean;
  conclusionAlpha: number;
  omega: number;
}

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/**
 * Computes synchronized geometry and phase state for:
 * - Stage 1 ([0.00, 0.40]): Geometric proof of i^2 = -1 via 90-degree rotations
 *   1 -> 1*i = i -> i*i = -1 -> -1*i = -i -> -i*i = 1
 * - Stage 2 ([0.40, 0.90]): Continuous Euler rotation e^{i*theta} = cos(theta) + i*sin(theta)
 *   for theta in [0, 4*pi] generating simultaneous cos & sin waves
 * - Stage 3 ([0.90, 1.00]): Conclusion hold highlighting Euler's formula & identity
 */
export function computeEulerState(
  params: EulerParams,
  rawProgress: number,
): EulerFrameState {
  const progress = Math.max(0, Math.min(1, rawProgress));
  const omega = Math.max(0.5, Math.min(2.5, params.omega));

  let stage: EulerStage = 'rot90';
  let stageIndex: 1 | 2 | 3 = 1;
  let stageLabel = '';
  let phase: 'i-powers' | 'euler-wave' = 'i-powers';
  let theta = 0;
  let powerStep: 0 | 1 | 2 | 3 | 4 = 0;
  let powerEquation = 'z₀ = 1 (0°)';
  let waveThetaMax = 0;
  let showEulerIdentity = false;
  let conclusionAlpha = 0;

  if (progress < 0.4) {
    phase = 'i-powers';
    stageIndex = 1;
    const p1 = progress / 0.4; // 0..1 across 4 quarter-turns

    // Helper for smooth move + brief pause on each 90° cardinal
    const seg = Math.min(3, Math.floor(p1 * 4));
    const local = p1 * 4 - seg;
    const moveT = easeInOutCubic(Math.min(1, local / 0.68));
    theta = (seg + moveT) * (Math.PI * 0.5);

    if (seg === 0) {
      stage = 'rot90';
      powerStep = local > 0.65 ? 1 : 0;
      powerEquation = '1 × i = i  (quay 90°)';
      stageLabel = 'Giai đoạn 1a: Nhân với i tương đương quay 90° ngược chiều kim đồng hồ (1 → i)';
    } else if (seg === 1) {
      stage = 'rot180';
      powerStep = local > 0.65 ? 2 : 1;
      powerEquation = '1 × i × i = i² = −1  (quay 180°)';
      stageLabel = 'Giai đoạn 1b: Nhân thêm i → quay thêm 90° (tổng 180°) ⇒ i² = −1!';
    } else if (seg === 2) {
      stage = 'rot270';
      powerStep = local > 0.65 ? 3 : 2;
      powerEquation = 'i² × i = −i  (quay 270°)';
      stageLabel = 'Giai đoạn 1c: Tiếp tục nhân i → quay tới 270° (−1 → −i)';
    } else {
      stage = 'rot360';
      powerStep = local > 0.65 ? 4 : 3;
      powerEquation = '(−i) × i = i⁴ = 1  (đủ 360°)';
      stageLabel = 'Giai đoạn 1d: Nhân i lần thứ 4 → quay đủ 360° trở về 1';
    }
  } else if (progress < 0.9) {
    phase = 'euler-wave';
    stageIndex = 2;
    stage = 'euler-wave';
    const u = (progress - 0.4) / 0.5;
    const maxAngle = 4 * Math.PI;
    waveThetaMax = u * maxAngle;
    theta = waveThetaMax * omega;
    powerStep = 4;
    powerEquation = `e^(iθ) = cosθ + i·sinθ`;

    const modTwoPi = theta % (2 * Math.PI);
    showEulerIdentity = Math.abs(modTwoPi - Math.PI) < 0.24;
    stageLabel = showEulerIdentity
      ? 'Khoảnh khắc vàng θ = π: Đồng nhất thức Euler e^(iπ) + 1 = 0!'
      : 'Giai đoạn 2: Quay liên tục e^(iθ) = cos(θ) + i·sin(θ) tạo sóng hình Sin & Cos';
    conclusionAlpha = Math.max(0, (u - 0.85) / 0.15);
  } else {
    phase = 'euler-wave';
    stageIndex = 3;
    stage = 'conclusion';
    waveThetaMax = 4 * Math.PI;
    theta = Math.PI; // Freeze cleanly at theta = pi to spotlight e^(i*pi) + 1 = 0
    powerStep = 4;
    powerEquation = 'e^(iπ) + 1 = 0';
    showEulerIdentity = true;
    conclusionAlpha = 1;
    stageLabel = 'Kết luận: e^(iθ) = cosθ + i·sinθ — Phép quay phức thống nhất hình học & dao động';
  }

  return {
    progress,
    stage,
    stageIndex,
    stageLabel,
    phase,
    theta,
    cosVal: Math.cos(theta),
    sinVal: Math.sin(theta),
    powerStep,
    powerEquation,
    waveThetaMax,
    showEulerIdentity,
    conclusionAlpha,
    omega,
  };
}
