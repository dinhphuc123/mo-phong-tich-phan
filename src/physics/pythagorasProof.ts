export type PythagorasStage = 'initial' | 'moving' | 'split' | 'conclusion';

export interface PythagorasParams {
  a: number;
  b: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface PythagorasFrameState {
  a: number;
  b: number;
  c: number;
  outerSize: number;
  progress: number; // 0..1
  stage: PythagorasStage;
  stageIndex: 1 | 2 | 3 | 4;
  stageLabel: string;
  // Base triangle vertices in local [0, S] x [0, S] coordinates
  baseTriangles: [Point2D[], Point2D[], Point2D[], Point2D[]];
  // Current translation offsets [dx, dy] for each of the 4 triangles
  offsets: [[number, number], [number, number], [number, number], [number, number]];
  // Tilted c^2 square vertices and area opacity
  c2Square: Point2D[];
  c2Center: Point2D;
  c2Alpha: number;
  // Split a^2 and b^2 squares and opacities
  a2Origin: Point2D;
  b2Origin: Point2D;
  abAlpha: number;
  // Conclusion formula highlight opacity
  conclusionAlpha: number;
}

/**
 * Computes exact geometry and 4-stage linear interpolation state
 * for the Proof by Rearrangement of the Pythagorean Theorem inside an (a+b) x (a+b) square.
 *
 * Timeline breakdown (progress in [0, 1]):
 * - [0.00, 0.22]: Stage 1 (Initial pause showing c^2 in the center)
 * - [0.22, 0.44]: Stage 2A (Linear interpolation: Triangle 3 slides (-b, -a) to dock with Triangle 1)
 * - [0.44, 0.66]: Stage 2B (Linear interpolation: Triangle 2 slides (0, +b) & Triangle 4 slides (+a, 0))
 * - [0.66, 0.80]: Stage 3 (Transition to final state showing a^2 and b^2 clearly)
 * - [0.80, 1.00]: Stage 4 (Conclusion hold displaying a^2 + b^2 = c^2)
 */
export function computePythagorasState(
  a: number,
  b: number,
  rawProgress: number,
): PythagorasFrameState {
  const progress = Math.max(0, Math.min(1, rawProgress));
  const c = Math.hypot(a, b);
  const S = a + b;

  // Base coordinates of the 4 congruent right triangles in Stage 1:
  // T1 (Bottom-Left): (0,0), (a,0), (0,b) -> fixed
  // T2 (Bottom-Right): (a,0), (S,0), (S,a) -> slides (0, +b)
  // T3 (Top-Right): (S,a), (S,S), (b,S) -> slides (-b, -a)
  // T4 (Top-Left): (b,S), (0,S), (0,b) -> slides (+a, 0)
  const baseTriangles: [Point2D[], Point2D[], Point2D[], Point2D[]] = [
    [
      { x: 0, y: 0 },
      { x: a, y: 0 },
      { x: 0, y: b },
    ],
    [
      { x: a, y: 0 },
      { x: S, y: 0 },
      { x: S, y: a },
    ],
    [
      { x: S, y: a },
      { x: S, y: S },
      { x: b, y: S },
    ],
    [
      { x: b, y: S },
      { x: 0, y: S },
      { x: 0, y: b },
    ],
  ];

  let u3 = 0; // Beat 2A interpolation factor for T3
  let u24 = 0; // Beat 2B interpolation factor for T2 & T4
  let c2Alpha = 1;
  let abAlpha = 0;
  let conclusionAlpha = 0;
  let stage: PythagorasStage = 'initial';
  let stageIndex: 1 | 2 | 3 | 4 = 1;
  let stageLabel = 'Giai đoạn 1: Diện tích trống ở giữa là hình vuông cạnh c (c²)';

  if (progress < 0.22) {
    stage = 'initial';
    stageIndex = 1;
    stageLabel = 'Giai đoạn 1: 4 tam giác ở 4 góc tạo thành hình vuông c² ở giữa';
    c2Alpha = 1;
  } else if (progress < 0.44) {
    stage = 'moving';
    stageIndex = 2;
    stageLabel = 'Giai đoạn 2: Dịch chuyển tam giác ghép thành 2 hình chữ nhật a × b';
    u3 = (progress - 0.22) / 0.22; // Pure linear interpolation
    c2Alpha = Math.max(0, 1 - u3 * 2.2);
  } else if (progress < 0.66) {
    stage = 'moving';
    stageIndex = 2;
    stageLabel = 'Giai đoạn 2: Hoàn thiện ghép 2 hình chữ nhật a × b';
    u3 = 1;
    u24 = (progress - 0.44) / 0.22; // Pure linear interpolation
    c2Alpha = 0;
  } else if (progress < 0.82) {
    stage = 'split';
    stageIndex = 3;
    stageLabel = 'Giai đoạn 3: Diện tích trống tách thành hai hình vuông a² và b²';
    u3 = 1;
    u24 = 1;
    c2Alpha = 0;
    abAlpha = Math.min(1, (progress - 0.66) / 0.08);
  } else {
    stage = 'conclusion';
    stageIndex = 4;
    stageLabel = 'Giai đoạn 4: Kết luận bảo toàn diện tích — a² + b² = c²';
    u3 = 1;
    u24 = 1;
    c2Alpha = 0;
    abAlpha = 1;
    conclusionAlpha = Math.min(1, (progress - 0.82) / 0.06);
  }

  const offsets: [
    [number, number],
    [number, number],
    [number, number],
    [number, number],
  ] = [
    [0, 0],
    [0, b * u24],
    [-b * u3, -a * u3],
    [a * u24, 0],
  ];

  const c2Square: Point2D[] = [
    { x: a, y: 0 },
    { x: S, y: a },
    { x: b, y: S },
    { x: 0, y: b },
  ];

  return {
    a,
    b,
    c,
    outerSize: S,
    progress,
    stage,
    stageIndex,
    stageLabel,
    baseTriangles,
    offsets,
    c2Square,
    c2Center: { x: S * 0.5, y: S * 0.5 },
    c2Alpha,
    a2Origin: { x: 0, y: b },
    b2Origin: { x: a, y: 0 },
    abAlpha,
    conclusionAlpha,
  };
}
