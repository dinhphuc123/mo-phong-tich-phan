export type IntegralMethod = 'left' | 'right' | 'mid' | 'trap';
export type IntegralFuncKey = 'parabola' | 'arch' | 'sine' | 'cubic' | 'exp' | 'custom';
export type IntegralStage = 'coarse' | 'refining' | 'converged' | 'solid';

export interface IntegralParams {
  funcKey: IntegralFuncKey;
  customExpr: string;
  enableG: boolean;
  gExpr: string;
  a: number;
  b: number;
  n: number;
  method: IntegralMethod;
  showSolid: boolean;
  revolveAngle: number; // 0..360 degrees
}

export interface IntersectionPoint {
  x: number;
  y: number;
}

export interface IntegralFrameState {
  funcLabel: string;
  enableG: boolean;
  gLabel: string;
  a: number;
  b: number;
  n: number;
  dx: number;
  method: IntegralMethod;
  showSolid: boolean;
  revolveAngle: number;
  riemannSum: number;
  exactIntegral: number; // ∫f(x)dx when 1 curve, or S = ∫|f(x)-g(x)|dx when 2 curves
  absError: number;
  volume3D: number; // V = pi * ∫f²dx or pi * ∫|f²-g²|dx
  intersections: IntersectionPoint[];
  progress: number;
  stage: IntegralStage;
  stageIndex: 1 | 2 | 3 | 4;
  stageLabel: string;
  customError: string | null;
  gError: string | null;
  mathWarnings: string[];
  evalFn: (x: number) => number;
  evalG: (x: number) => number;
}

interface PresetFunc {
  label: string;
  f: (x: number) => number;
  F: (x: number) => number;
  defaultA: number;
  defaultB: number;
}

export const INTEGRAL_PRESETS: Record<Exclude<IntegralFuncKey, 'custom'>, PresetFunc> = {
  parabola: {
    label: '0.25x² + 0.5',
    f: (x) => 0.25 * x * x + 0.5,
    F: (x) => (0.25 / 3) * x * x * x + 0.5 * x,
    defaultA: 0,
    defaultB: 4,
  },
  arch: {
    label: '-0.35x² + 2.1x',
    f: (x) => -0.35 * x * x + 2.1 * x,
    F: (x) => (-0.35 / 3) * x * x * x + 1.05 * x * x,
    defaultA: 0,
    defaultB: 6,
  },
  sine: {
    label: 'sin(x) + 1.5',
    f: (x) => Math.sin(x) + 1.5,
    F: (x) => -Math.cos(x) + 1.5 * x,
    defaultA: 0,
    defaultB: 5,
  },
  cubic: {
    label: '0.2x³ - 0.8x',
    f: (x) => 0.2 * x * x * x - 0.8 * x,
    F: (x) => 0.05 * Math.pow(x, 4) - 0.4 * x * x,
    defaultA: -2.2,
    defaultB: 2.6,
  },
  exp: {
    label: '0.5·e^(0.35x)',
    f: (x) => 0.5 * Math.exp(0.35 * x),
    F: (x) => (0.5 / 0.35) * Math.exp(0.35 * x),
    defaultA: -1,
    defaultB: 4,
  },
};

export function compileCustomFunction(raw: string): (x: number) => number {
  const expr = raw.trim();
  if (!expr) throw new Error('Vui lòng nhập biểu thức.');
  if (!/^[0-9a-zA-Z+\-*/^().,\s]+$/.test(expr)) {
    throw new Error('Biểu thức chứa ký tự không hợp lệ.');
  }
  let js = expr
    .replace(/,/g, '.')
    .replace(/\^/g, '**')
    .replace(/(\d)([a-zA-Z(])/g, '$1*$2')
    .replace(/(\))(\d|[a-zA-Z(])/g, '$1*$2')
    .replace(/\b(x)\s*\(/g, '$1*(');

  const map: Record<string, string> = {
    sin: 'Math.sin',
    cos: 'Math.cos',
    tan: 'Math.tan',
    sqrt: 'Math.sqrt',
    abs: 'Math.abs',
    ln: 'Math.log',
    log: 'Math.log10',
    exp: 'Math.exp',
    pi: 'Math.PI',
    e: 'Math.E',
  };
  js = js.replace(/\b[a-zA-Z]+\b/g, (tok) => {
    if (tok === 'x') return 'x';
    const mapped = map[tok.toLowerCase()];
    if (mapped) return mapped;
    throw new Error(`Không nhận diện được hàm/biến: "${tok}"`);
  });

  const fn = new Function('x', `"use strict"; return (${js});`) as (x: number) => number;
  const check = fn(1.234);
  if (typeof check !== 'number') {
    throw new Error('Biểu thức không trả về giá trị số.');
  }
  return fn;
}

function simpsonIntegral(f: (x: number) => number, a: number, b: number, steps = 400): number {
  if (Math.abs(b - a) < 1e-9) return 0;
  const h = (b - a) / steps;
  const safe = (x: number) => {
    const v = f(x);
    return Number.isFinite(v) ? v : 0;
  };
  let sum = safe(a) + safe(b);
  for (let i = 1; i < steps; i++) {
    sum += (i % 2 === 0 ? 2 : 4) * safe(a + i * h);
  }
  return (h / 3) * sum;
}

function findIntersections(
  f: (x: number) => number,
  g: (x: number) => number,
  xMin: number,
  xMax: number,
): IntersectionPoint[] {
  const pts: IntersectionPoint[] = [];
  const samples = 240;
  const step = (xMax - xMin) / samples;
  const diff = (x: number) => {
    const d = f(x) - g(x);
    return Number.isFinite(d) ? d : NaN;
  };

  for (let i = 0; i < samples; i++) {
    const x1 = xMin + i * step;
    const x2 = x1 + step;
    const d1 = diff(x1);
    const d2 = diff(x2);
    if (!Number.isFinite(d1) || !Number.isFinite(d2)) continue;
    if (d1 === 0) {
      pts.push({ x: x1, y: f(x1) });
    } else if (d1 * d2 < 0) {
      // Bisection
      let lo = x1;
      let hi = x2;
      let dLo = d1;
      for (let k = 0; k < 24; k++) {
        const mid = (lo + hi) / 2;
        const dMid = diff(mid);
        if (Math.abs(dMid) < 1e-7) {
          lo = mid;
          break;
        }
        if (dLo * dMid < 0) {
          hi = mid;
        } else {
          lo = mid;
          dLo = dMid;
        }
      }
      const rx = (lo + hi) / 2;
      const ry = f(rx);
      if (Number.isFinite(ry) && (pts.length === 0 || Math.abs(rx - pts[pts.length - 1].x) > 0.05)) {
        pts.push({ x: rx, y: ry });
      }
    }
  }
  return pts.slice(0, 6);
}

export function computeIntegralState(
  params: IntegralParams,
  rawProgress: number,
  useProgressForN = false,
): IntegralFrameState {
  const progress = Math.max(0, Math.min(1, rawProgress));
  const a = Math.min(params.a, params.b);
  const b = Math.max(params.a, params.b);

  let evalFn: (x: number) => number;
  let funcLabel: string;
  let customError: string | null = null;
  let analyticF: ((x: number) => number) | null = null;

  if (params.funcKey === 'custom') {
    try {
      evalFn = compileCustomFunction(params.customExpr);
      funcLabel = params.customExpr.trim();
    } catch (err) {
      customError = err instanceof Error ? err.message : 'Biểu thức không hợp lệ.';
      evalFn = INTEGRAL_PRESETS.parabola.f;
      funcLabel = INTEGRAL_PRESETS.parabola.label;
      analyticF = INTEGRAL_PRESETS.parabola.F;
    }
  } else {
    const preset = INTEGRAL_PRESETS[params.funcKey];
    evalFn = preset.f;
    funcLabel = preset.label;
    analyticF = preset.F;
  }

  let evalG: (x: number) => number = () => 0;
  let gLabel = params.gExpr.trim() || '0';
  let gError: string | null = null;

  if (params.enableG) {
    try {
      evalG = compileCustomFunction(params.gExpr);
    } catch (err) {
      gError = err instanceof Error ? err.message : 'Biểu thức g(x) không hợp lệ.';
      evalG = () => 0;
    }
  }

  const n = useProgressForN
    ? Math.max(1, Math.min(80, Math.round(2 + Math.pow(progress, 1.6) * 78)))
    : Math.max(1, Math.min(80, Math.round(params.n)));

  const dx = (b - a) / n;
  const safeVal = (fn: (x: number) => number, x: number) => {
    const v = fn(x);
    return Number.isFinite(v) ? v : 0;
  };

  let exactIntegral = 0;
  let riemannSum = 0;
  let volume3D = 0;

  if (params.enableG) {
    // 2-curve mode: S = ∫|f(x) - g(x)|dx, V = pi * ∫|f(x)^2 - g(x)^2|dx
    exactIntegral = simpsonIntegral(
      (x) => Math.abs(safeVal(evalFn, x) - safeVal(evalG, x)),
      a,
      b,
      400,
    );
    for (let i = 0; i < n; i++) {
      const x0 = a + i * dx;
      const x1 = x0 + dx;
      const hAt = (x: number) => Math.abs(safeVal(evalFn, x) - safeVal(evalG, x));
      if (params.method === 'left') riemannSum += hAt(x0) * dx;
      else if (params.method === 'right') riemannSum += hAt(x1) * dx;
      else if (params.method === 'mid') riemannSum += hAt((x0 + x1) / 2) * dx;
      else riemannSum += ((hAt(x0) + hAt(x1)) / 2) * dx;
    }
    volume3D =
      Math.PI *
      simpsonIntegral(
        (x) => {
          const fv = safeVal(evalFn, x);
          const gv = safeVal(evalG, x);
          return Math.abs(fv * fv - gv * gv);
        },
        a,
        b,
        300,
      );
  } else {
    exactIntegral = analyticF ? analyticF(b) - analyticF(a) : simpsonIntegral(evalFn, a, b, 400);
    for (let i = 0; i < n; i++) {
      const x0 = a + i * dx;
      const x1 = x0 + dx;
      if (params.method === 'left') riemannSum += safeVal(evalFn, x0) * dx;
      else if (params.method === 'right') riemannSum += safeVal(evalFn, x1) * dx;
      else if (params.method === 'mid') riemannSum += safeVal(evalFn, (x0 + x1) / 2) * dx;
      else riemannSum += ((safeVal(evalFn, x0) + safeVal(evalFn, x1)) / 2) * dx;
    }
    volume3D =
      Math.PI *
      simpsonIntegral(
        (x) => {
          const fv = safeVal(evalFn, x);
          return fv * fv;
        },
        a,
        b,
        300,
      );
  }

  const absError = Math.abs(riemannSum - exactIntegral);
  const intersections = params.enableG
    ? findIntersections(evalFn, evalG, Math.min(-3, a - 1), Math.max(6, b + 1))
    : [];

  // Smart mathematical warnings
  const mathWarnings: string[] = [];
  if (b > a) {
    let hasDiscontinuity = false;
    let hasOppositeSigns = false;
    const checkSamples = 120;
    for (let i = 0; i <= checkSamples; i++) {
      const x = a + (i / checkSamples) * (b - a);
      const fv = evalFn(x);
      if (!Number.isFinite(fv) || Math.abs(fv) > 1e4) hasDiscontinuity = true;
      if (params.enableG) {
        const gv = evalG(x);
        if (!Number.isFinite(gv) || Math.abs(gv) > 1e4) hasDiscontinuity = true;
        if (Number.isFinite(fv) && Number.isFinite(gv) && fv * gv < -1e-4) {
          hasOppositeSigns = true;
        }
      }
    }
    if (hasDiscontinuity) {
      mathWarnings.push(
        'Hàm số có điểm gián đoạn hoặc tiệm cận trong [a, b] — kết quả tích phân số chỉ mang tính tham khảo.',
      );
    }
    if (params.enableG && params.showSolid && hasOppositeSigns) {
      mathWarnings.push(
        'Lưu ý Toán 12: f(x) và g(x) khác phía so với trục Ox trên [a, b] — công thức V = π∫|f²−g²|dx chỉ đúng khi hai đồ thị nằm cùng một phía với Ox.',
      );
    }
  }

  let stage: IntegralStage = 'coarse';
  let stageIndex: 1 | 2 | 3 | 4 = 1;
  let stageLabel = `Chia thô thành n = ${n} dải (Δx = ${dx.toFixed(2)})`;

  if (params.showSolid) {
    stage = 'solid';
    stageIndex = 4;
    stageLabel = `Quay quanh Ox góc θ = ${Math.round(params.revolveAngle)}° — V = ${volume3D.toFixed(3)}`;
  } else if (n >= 45) {
    stage = 'converged';
    stageIndex = 3;
    stageLabel = `Hội tụ cao (n = ${n}) — Sai số còn ${absError.toFixed(4)}`;
  } else if (n >= 12) {
    stage = 'refining';
    stageIndex = 2;
    stageLabel = `Tăng n = ${n} — Sai số giảm còn ${absError.toFixed(4)}`;
  }

  return {
    funcLabel,
    enableG: params.enableG,
    gLabel,
    a,
    b,
    n,
    dx,
    method: params.method,
    showSolid: params.showSolid,
    revolveAngle: params.revolveAngle,
    riemannSum,
    exactIntegral,
    absError,
    volume3D,
    intersections,
    progress,
    stage,
    stageIndex,
    stageLabel,
    customError,
    gError,
    mathWarnings,
    evalFn,
    evalG,
  };
}
