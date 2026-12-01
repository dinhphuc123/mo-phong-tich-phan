export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type OxyzObjectType = 'point' | 'vector' | 'line' | 'plane' | 'sphere';

interface BaseObj {
  id: string;
  name: string;
  color: string;
  visible: boolean;
}

export interface PointObj extends BaseObj {
  type: 'point';
  coords: Vec3;
  showGuideBox: boolean;
}

export interface VectorObj extends BaseObj {
  type: 'vector';
  origin: Vec3;
  dir: Vec3;
}

export interface LineObj extends BaseObj {
  type: 'line';
  m0: Vec3;
  u: Vec3;
  showDirVec: boolean;
  fromPoints?: [string, string]; // Dynamic GeoGebra link: line through [idA, idB]
}

export interface PlaneObj extends BaseObj {
  type: 'plane';
  a: number;
  b: number;
  c: number;
  d: number;
  showNormal: boolean;
  fromPoints?: [string, string, string]; // Dynamic GeoGebra link: plane through [idA, idB, idC]
}

export interface SphereObj extends BaseObj {
  type: 'sphere';
  center: Vec3;
  r: number;
}

export type OxyzObject = PointObj | VectorObj | LineObj | PlaneObj | SphereObj;

export interface RightAngleMarker3D {
  vertex: Vec3;
  dir1: Vec3; // unit vector along leg 1
  dir2: Vec3; // unit vector along leg 2
}

export interface AuxiliaryVisuals {
  segments: { p1: Vec3; p2: Vec3; color: string; dashed?: boolean; labelTex?: string }[];
  points: { pos: Vec3; color: string; labelTex: string }[];
  rightAngles: RightAngleMarker3D[];
  circles: { center: Vec3; normal: Vec3; radius: number; color: string }[];
}

export interface PairAnalysisResult {
  title: string;
  formulasTex: string[];
  summaryText: string;
  visuals: AuxiliaryVisuals;
}

// Vector math helpers
export const vAdd = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const vSub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const vScale = (a: Vec3, s: number): Vec3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const vDot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const vCross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
export const vNorm = (a: Vec3): number => Math.sqrt(vDot(a, a));
export const vUnit = (a: Vec3): Vec3 => {
  const n = vNorm(a);
  return n > 1e-8 ? vScale(a, 1 / n) : { x: 1, y: 0, z: 0 };
};

/**
 * Resolves dynamic GeoGebra-style dependencies:
 * - Line through 2 points [A, B]: m0 = A, u = B - A
 * - Plane through 3 points [A, B, C]: n = (B - A) x (C - A), d = -n . A
 */
export function resolveDynamicObjects(rawObjects: OxyzObject[]): OxyzObject[] {
  const pointMap = new Map<string, PointObj>();
  for (const o of rawObjects) {
    if (o.type === 'point') pointMap.set(o.id, o);
  }

  return rawObjects.map((obj) => {
    if (obj.type === 'line' && obj.fromPoints) {
      const p1 = pointMap.get(obj.fromPoints[0]);
      const p2 = pointMap.get(obj.fromPoints[1]);
      if (p1 && p2) {
        const u = vSub(p2.coords, p1.coords);
        return {
          ...obj,
          m0: { ...p1.coords },
          u: vNorm(u) > 1e-5 ? u : { x: 1, y: 0, z: 0 },
        };
      }
    }
    if (obj.type === 'plane' && obj.fromPoints) {
      const p1 = pointMap.get(obj.fromPoints[0]);
      const p2 = pointMap.get(obj.fromPoints[1]);
      const p3 = pointMap.get(obj.fromPoints[2]);
      if (p1 && p2 && p3) {
        const ab = vSub(p2.coords, p1.coords);
        const ac = vSub(p3.coords, p1.coords);
        let n = vCross(ab, ac);
        if (vNorm(n) < 1e-5) {
          n = { x: 0, y: 0, z: 1 };
        }
        const d = -vDot(n, p1.coords);
        return {
          ...obj,
          a: Math.round(n.x * 100) / 100,
          b: Math.round(n.y * 100) / 100,
          c: Math.round(n.z * 100) / 100,
          d: Math.round(d * 100) / 100,
        };
      }
    }
    return obj;
  });
}

function fmtNum(v: number): string {
  const r = Math.round(v * 100) / 100;
  return Object.is(r, -0) ? '0' : Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/\.?0+$/, '');
}

function fmtSigned(coeff: number, varName: string, isFirst: boolean): string {
  if (Math.abs(coeff) < 1e-6) return '';
  const sign = coeff < 0 ? (isFirst ? '-' : ' - ') : isFirst ? '' : ' + ';
  const absVal = Math.abs(coeff);
  const numStr = varName && Math.abs(absVal - 1) < 1e-6 ? '' : fmtNum(absVal);
  return `${sign}${numStr}${varName}`;
}

export function formatObjectTex(obj: OxyzObject): string {
  if (obj.type === 'point') {
    return `${obj.name}(${fmtNum(obj.coords.x)};\\,${fmtNum(obj.coords.y)};\\,${fmtNum(obj.coords.z)})`;
  }
  if (obj.type === 'vector') {
    return `\\vec{${obj.name}} = (${fmtNum(obj.dir.x)};\\,${fmtNum(obj.dir.y)};\\,${fmtNum(obj.dir.z)})`;
  }
  if (obj.type === 'line') {
    return `${obj.name}: \\frac{x ${obj.m0.x >= 0 ? '-' : '+'} ${fmtNum(Math.abs(obj.m0.x))}}{${fmtNum(obj.u.x)}} = \\frac{y ${obj.m0.y >= 0 ? '-' : '+'} ${fmtNum(Math.abs(obj.m0.y))}}{${fmtNum(obj.u.y)}} = \\frac{z ${obj.m0.z >= 0 ? '-' : '+'} ${fmtNum(Math.abs(obj.m0.z))}}{${fmtNum(obj.u.z)}}`;
  }
  if (obj.type === 'plane') {
    let terms = '';
    terms += fmtSigned(obj.a, 'x', true);
    terms += fmtSigned(obj.b, 'y', terms === '');
    terms += fmtSigned(obj.c, 'z', terms === '');
    terms += fmtSigned(obj.d, '', terms === '');
    return `(${obj.name}): ${terms || '0'} = 0`;
  }
  const sq = (v: number, axis: string) =>
    Math.abs(v) < 1e-6 ? `${axis}^2` : `(${axis} ${v > 0 ? '-' : '+'} ${fmtNum(Math.abs(v))})^2`;
  return `(${obj.name}): ${sq(obj.center.x, 'x')} + ${sq(obj.center.y, 'y')} + ${sq(obj.center.z, 'z')} = ${fmtNum(obj.r * obj.r)}`;
}

export function formatObjectLabel3D(obj: OxyzObject): string {
  if (obj.type === 'point') {
    return `${obj.name}(${fmtNum(obj.coords.x)};${fmtNum(obj.coords.y)};${fmtNum(obj.coords.z)})`;
  }
  if (obj.type === 'vector') return `\\vec{${obj.name}}`;
  if (obj.type === 'line') return obj.name;
  if (obj.type === 'plane') return `(${obj.name})`;
  return `(${obj.name})`;
}

function emptyVisuals(): AuxiliaryVisuals {
  return { segments: [], points: [], rightAngles: [], circles: [] };
}

function perpUnitInPlane(nUnit: Vec3, fallbackTarget: Vec3, foot: Vec3): Vec3 {
  const diff = vSub(fallbackTarget, foot);
  const inPlane = vSub(diff, vScale(nUnit, vDot(diff, nUnit)));
  if (vNorm(inPlane) > 1e-5) return vUnit(inPlane);
  const arbitrary = Math.abs(nUnit.x) < 0.8 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  return vUnit(vCross(nUnit, arbitrary));
}

export function analyzePair(o1: OxyzObject, o2: OxyzObject): PairAnalysisResult | null {
  if (o1.id === o2.id) return null;
  const vis = emptyVisuals();

  // Canonical order helper
  const pair = <T1 extends OxyzObject, T2 extends OxyzObject>(
    t1: T1['type'],
    t2: T2['type'],
  ): [T1, T2] | null => {
    if (o1.type === t1 && o2.type === t2) return [o1 as T1, o2 as T2];
    if (o2.type === t1 && o1.type === t2) return [o2 as T1, o1 as T2];
    return null;
  };

  // 1. Point - Point
  const pp = pair<PointObj, PointObj>('point', 'point');
  if (pp) {
    const [A, B] = pp;
    const vec = vSub(B.coords, A.coords);
    const dist = vNorm(vec);
    const mid = vScale(vAdd(A.coords, B.coords), 0.5);
    vis.segments.push({ p1: A.coords, p2: B.coords, color: '#f43f5e', dashed: true });
    vis.points.push({
      pos: mid,
      color: '#10b981',
      labelTex: `M(${fmtNum(mid.x)};${fmtNum(mid.y)};${fmtNum(mid.z)})`,
    });
    return {
      title: `Khoảng cách & Trung điểm ${A.name}${B.name}`,
      formulasTex: [
        `\\overrightarrow{${A.name}${B.name}} = (${fmtNum(vec.x)};\\,${fmtNum(vec.y)};\\,${fmtNum(vec.z)})`,
        `${A.name}${B.name} = ${dist.toFixed(3)}`,
      ],
      summaryText: `Trung điểm M(${fmtNum(mid.x)}; ${fmtNum(mid.y)}; ${fmtNum(mid.z)})`,
      visuals: vis,
    };
  }

  // 2. Point - Plane
  const pPlane = pair<PointObj, PlaneObj>('point', 'plane');
  if (pPlane) {
    const [A, P] = pPlane;
    const nVec = { x: P.a, y: P.b, z: P.c };
    const nLen = vNorm(nVec) || 1;
    const val = P.a * A.coords.x + P.b * A.coords.y + P.c * A.coords.z + P.d;
    const dist = Math.abs(val) / nLen;
    const t = -val / (nLen * nLen);
    const H = vAdd(A.coords, vScale(nVec, t));

    vis.points.push({
      pos: H,
      color: '#10b981',
      labelTex: `H(${fmtNum(H.x)};${fmtNum(H.y)};${fmtNum(H.z)})`,
    });
    if (dist > 0.05) {
      vis.segments.push({ p1: A.coords, p2: H, color: '#f43f5e', dashed: true });
      const dir1 = vUnit(vSub(A.coords, H));
      const planeCenter = vScale(vUnit(nVec), -P.d / nLen);
      const dir2 = perpUnitInPlane(vUnit(nVec), planeCenter, H);
      vis.rightAngles.push({ vertex: H, dir1, dir2 });
    }

    return {
      title: `Khoảng cách & Hình chiếu ${A.name} lên (${P.name})`,
      formulasTex: [
        `d(${A.name},(${P.name})) = \\frac{|${fmtNum(val)}|}{\\sqrt{${fmtNum(nLen * nLen)}}} = ${dist.toFixed(3)}`,
        `H(${H.x.toFixed(2)};\\,${H.y.toFixed(2)};\\,${H.z.toFixed(2)})`,
      ],
      summaryText: dist < 1e-4 ? `Điểm ${A.name} thuộc mặt phẳng (${P.name})` : `H là hình chiếu vuông góc của ${A.name} lên (${P.name})`,
      visuals: vis,
    };
  }

  // 3. Point - Line
  const pLine = pair<PointObj, LineObj>('point', 'line');
  if (pLine) {
    const [A, L] = pLine;
    const uLenSq = vDot(L.u, L.u) || 1;
    const m0A = vSub(A.coords, L.m0);
    const t = vDot(m0A, L.u) / uLenSq;
    const H = vAdd(L.m0, vScale(L.u, t));
    const dist = vNorm(vSub(A.coords, H));

    vis.points.push({
      pos: H,
      color: '#10b981',
      labelTex: `H(${fmtNum(H.x)};${fmtNum(H.y)};${fmtNum(H.z)})`,
    });
    if (dist > 0.05) {
      vis.segments.push({ p1: A.coords, p2: H, color: '#f43f5e', dashed: true });
      vis.rightAngles.push({
        vertex: H,
        dir1: vUnit(vSub(A.coords, H)),
        dir2: vUnit(L.u),
      });
    }

    return {
      title: `Khoảng cách từ ${A.name} đến đường thẳng ${L.name}`,
      formulasTex: [
        `d(${A.name},${L.name}) = \\frac{|[\\overrightarrow{M_0${A.name}}, \\vec{u}]|}{|\\vec{u}|} = ${dist.toFixed(3)}`,
        `H(${H.x.toFixed(2)};\\,${H.y.toFixed(2)};\\,${H.z.toFixed(2)})`,
      ],
      summaryText: `Hình chiếu vuông góc H của ${A.name} trên ${L.name}`,
      visuals: vis,
    };
  }

  // 4. Line - Plane
  const lPlane = pair<LineObj, PlaneObj>('line', 'plane');
  if (lPlane) {
    const [L, P] = lPlane;
    const nVec = { x: P.a, y: P.b, z: P.c };
    const nLen = vNorm(nVec) || 1;
    const uLen = vNorm(L.u) || 1;
    const dotUN = vDot(L.u, nVec);
    const sinPhi = Math.min(1, Math.abs(dotUN) / (uLen * nLen));
    const phiDeg = (Math.asin(sinPhi) * 180) / Math.PI;
    const valM0 = P.a * L.m0.x + P.b * L.m0.y + P.c * L.m0.z + P.d;

    if (Math.abs(dotUN) > 1e-5) {
      const t = -valM0 / dotUN;
      const I = vAdd(L.m0, vScale(L.u, t));
      vis.points.push({
        pos: I,
        color: '#f59e0b',
        labelTex: `I(${fmtNum(I.x)};${fmtNum(I.y)};${fmtNum(I.z)})`,
      });
      return {
        title: `Giao điểm & Góc giữa ${L.name} và (${P.name})`,
        formulasTex: [
          `\\sin(${L.name},(${P.name})) = \\frac{|\\vec{u}\\cdot\\vec{n}|}{|\\vec{u}||\\vec{n}|} = ${sinPhi.toFixed(3)} \\Rightarrow \\varphi \\approx ${phiDeg.toFixed(1)}^\\circ`,
          `I = ${L.name} \\cap (${P.name}) = (${I.x.toFixed(2)};\\,${I.y.toFixed(2)};\\,${I.z.toFixed(2)})`,
        ],
        summaryText: `Đường thẳng cắt mặt phẳng tại giao điểm I`,
        visuals: vis,
      };
    }

    const dist = Math.abs(valM0) / nLen;
    return {
      title: `Vị trí tương đối ${L.name} và (${P.name})`,
      formulasTex: [
        `\\varphi = 0^\\circ \\quad (\\vec{u} \\perp \\vec{n})`,
        `d(${L.name},(${P.name})) = ${dist.toFixed(3)}`,
      ],
      summaryText: dist < 1e-4 ? `Đường thẳng ${L.name} nằm trong (${P.name})` : `Đường thẳng ${L.name} song song với (${P.name})`,
      visuals: vis,
    };
  }

  // 5. Line - Line (including Skew Lines & Common Perpendicular MN!)
  const ll = pair<LineObj, LineObj>('line', 'line');
  if (ll) {
    const [L1, L2] = ll;
    const u1 = L1.u;
    const u2 = L2.u;
    const u1Len = vNorm(u1) || 1;
    const u2Len = vNorm(u2) || 1;
    const cosPhi = Math.min(1, Math.abs(vDot(u1, u2)) / (u1Len * u2Len));
    const phiDeg = (Math.acos(cosPhi) * 180) / Math.PI;

    const cross = vCross(u1, u2);
    const crossLen = vNorm(cross);
    const w0 = vSub(L1.m0, L2.m0);

    if (crossLen < 1e-5) {
      // Parallel or coincident
      const dist = vNorm(vCross(w0, u1)) / u1Len;
      return {
        title: `Hai đường thẳng ${L1.name} và ${L2.name}`,
        formulasTex: [`\\varphi = 0^\\circ`, `d(${L1.name},${L2.name}) = ${dist.toFixed(3)}`],
        summaryText: dist < 1e-4 ? 'Hai đường thẳng trùng nhau' : 'Hai đường thẳng song song',
        visuals: vis,
      };
    }

    // Closest points M on L1, N on L2
    const a = vDot(u1, u1);
    const b = vDot(u1, u2);
    const c = vDot(u2, u2);
    const d = vDot(u1, w0);
    const e = vDot(u2, w0);
    const denom = a * c - b * b;
    const t1 = (b * e - c * d) / denom;
    const t2 = (a * e - b * d) / denom;

    const M = vAdd(L1.m0, vScale(u1, t1));
    const N = vAdd(L2.m0, vScale(u2, t2));
    const dist = vNorm(vSub(M, N));

    if (dist < 1e-3) {
      vis.points.push({
        pos: M,
        color: '#f59e0b',
        labelTex: `I(${fmtNum(M.x)};${fmtNum(M.y)};${fmtNum(M.z)})`,
      });
      return {
        title: `Hai đường thẳng cắt nhau (${L1.name}, ${L2.name})`,
        formulasTex: [
          `\\cos(${L1.name},${L2.name}) = ${cosPhi.toFixed(3)} \\Rightarrow \\varphi \\approx ${phiDeg.toFixed(1)}^\\circ`,
          `I(${M.x.toFixed(2)};\\,${M.y.toFixed(2)};\\,${M.z.toFixed(2)})`,
        ],
        summaryText: 'Hai đường thẳng cắt nhau tại I',
        visuals: vis,
      };
    }

    // Skew lines! Draw common perpendicular MN + 2 right-angle markers
    vis.points.push(
      { pos: M, color: '#f43f5e', labelTex: `M(${fmtNum(M.x)};${fmtNum(M.y)};${fmtNum(M.z)})` },
      { pos: N, color: '#10b981', labelTex: `N(${fmtNum(N.x)};${fmtNum(N.y)};${fmtNum(N.z)})` },
    );
    vis.segments.push({ p1: M, p2: N, color: '#f43f5e', dashed: false });
    const dirMN = vUnit(vSub(N, M));
    vis.rightAngles.push(
      { vertex: M, dir1: dirMN, dir2: vUnit(u1) },
      { vertex: N, dir1: vScale(dirMN, -1), dir2: vUnit(u2) },
    );

    return {
      title: `Hai đường thẳng chéo nhau & Đoạn vuông góc chung`,
      formulasTex: [
        `d(${L1.name},${L2.name}) = \\frac{|[\\vec{u}_1,\\vec{u}_2]\\cdot\\overrightarrow{M_1M_2}|}{|[\\vec{u}_1,\\vec{u}_2]|} = ${dist.toFixed(3)}`,
        `\\widehat{(${L1.name},${L2.name})} \\approx ${phiDeg.toFixed(1)}^\\circ`,
      ],
      summaryText: `Đoạn vuông góc chung MN: M(${M.x.toFixed(2)};${M.y.toFixed(2)};${M.z.toFixed(2)}), N(${N.x.toFixed(2)};${N.y.toFixed(2)};${N.z.toFixed(2)})`,
      visuals: vis,
    };
  }

  // 6. Sphere - Plane
  const sPlane = pair<SphereObj, PlaneObj>('sphere', 'plane');
  if (sPlane) {
    const [S, P] = sPlane;
    const nVec = { x: P.a, y: P.b, z: P.c };
    const nLen = vNorm(nVec) || 1;
    const val = P.a * S.center.x + P.b * S.center.y + P.c * S.center.z + P.d;
    const dist = Math.abs(val) / nLen;
    const t = -val / (nLen * nLen);
    const H = vAdd(S.center, vScale(nVec, t));

    if (dist < S.r - 0.02) {
      const rSmall = Math.sqrt(Math.max(0, S.r * S.r - dist * dist));
      vis.points.push({ pos: H, color: '#f59e0b', labelTex: `H(${fmtNum(H.x)};${fmtNum(H.y)};${fmtNum(H.z)})` });
      vis.segments.push({ p1: S.center, p2: H, color: '#a855f7', dashed: true });
      vis.circles.push({ center: H, normal: vUnit(nVec), radius: rSmall, color: '#eab308' });
      return {
        title: `Mặt phẳng (${P.name}) cắt Mặt cầu (${S.name})`,
        formulasTex: [
          `d(I,(${P.name})) = ${dist.toFixed(3)} < R = ${fmtNum(S.r)}`,
          `r = \\sqrt{R^2 - d^2} = ${rSmall.toFixed(3)}`,
        ],
        summaryText: `Giao tuyến là đường tròn tâm H(${H.x.toFixed(2)}; ${H.y.toFixed(2)}; ${H.z.toFixed(2)}), bán kính r = ${rSmall.toFixed(3)}`,
        visuals: vis,
      };
    }
    if (Math.abs(dist - S.r) <= 0.02) {
      vis.points.push({ pos: H, color: '#10b981', labelTex: `H(${fmtNum(H.x)};${fmtNum(H.y)};${fmtNum(H.z)})` });
      return {
        title: `Mặt phẳng (${P.name}) tiếp xúc Mặt cầu (${S.name})`,
        formulasTex: [`d(I,(${P.name})) = R = ${fmtNum(S.r)}`],
        summaryText: `Tiếp điểm H(${H.x.toFixed(2)}; ${H.y.toFixed(2)}; ${H.z.toFixed(2)})`,
        visuals: vis,
      };
    }
    return {
      title: `Mặt phẳng (${P.name}) và Mặt cầu (${S.name}) không giao nhau`,
      formulasTex: [`d(I,(${P.name})) = ${dist.toFixed(3)} > R = ${fmtNum(S.r)}`],
      summaryText: 'Mặt phẳng nằm ngoài mặt cầu',
      visuals: vis,
    };
  }

  // 7. Plane - Plane
  const plpl = pair<PlaneObj, PlaneObj>('plane', 'plane');
  if (plpl) {
    const [P1, P2] = plpl;
    const n1 = { x: P1.a, y: P1.b, z: P1.c };
    const n2 = { x: P2.a, y: P2.b, z: P2.c };
    const cosPhi = Math.min(1, Math.abs(vDot(n1, n2)) / ((vNorm(n1) || 1) * (vNorm(n2) || 1)));
    const phiDeg = (Math.acos(cosPhi) * 180) / Math.PI;
    return {
      title: `Góc giữa hai mặt phẳng (${P1.name}) và (${P2.name})`,
      formulasTex: [
        `\\cos((${P1.name}),(${P2.name})) = \\frac{|\\vec{n}_1\\cdot\\vec{n}_2|}{|\\vec{n}_1||\\vec{n}_2|} = ${cosPhi.toFixed(3)}`,
        `\\varphi \\approx ${phiDeg.toFixed(1)}^\\circ`,
      ],
      summaryText: phiDeg < 0.1 ? 'Hai mặt phẳng song song hoặc trùng nhau' : `Hai mặt phẳng cắt nhau góc ${phiDeg.toFixed(1)}°`,
      visuals: vis,
    };
  }

  // 8. Vector - Vector
  const vv = pair<VectorObj, VectorObj>('vector', 'vector');
  if (vv) {
    const [V1, V2] = vv;
    const dot = vDot(V1.dir, V2.dir);
    const cross = vCross(V1.dir, V2.dir);
    const cosPhi = Math.max(-1, Math.min(1, dot / ((vNorm(V1.dir) || 1) * (vNorm(V2.dir) || 1))));
    const phiDeg = (Math.acos(cosPhi) * 180) / Math.PI;
    return {
      title: `Tích vô hướng & Tích có hướng (\\vec{${V1.name}}, \\vec{${V2.name}})`,
      formulasTex: [
        `\\vec{${V1.name}}\\cdot\\vec{${V2.name}} = ${fmtNum(dot)} \\quad;\\quad (\\vec{${V1.name}},\\vec{${V2.name}}) \\approx ${phiDeg.toFixed(1)}^\\circ`,
        `[\\vec{${V1.name}},\\vec{${V2.name}}] = (${fmtNum(cross.x)};\\,${fmtNum(cross.y)};\\,${fmtNum(cross.z)})`,
      ],
      summaryText: `Độ dài tích có hướng (diện tích hình bình hành): ${vNorm(cross).toFixed(3)}`,
      visuals: vis,
    };
  }

  return {
    title: `Quan hệ giữa ${o1.name} và ${o2.name}`,
    formulasTex: [formatObjectTex(o1), formatObjectTex(o2)],
    summaryText: 'Chọn cặp Điểm–Mặt phẳng, Đường–Mặt phẳng, Hai đường thẳng, hoặc Mặt cầu–Mặt phẳng để dựng phép đo chi tiết.',
    visuals: vis,
  };
}

// Curated Textbook Templates (Z-up standard!)
export interface OxyzTemplate {
  key: string;
  label: string;
  objects: OxyzObject[];
  pairIds: [string, string];
}

export const OXYZ_TEMPLATES: OxyzTemplate[] = [
  {
    key: 'point_plane',
    label: '1. Kéo thả Điểm A 3D & Khoảng cách d(A, (P))',
    objects: [
      {
        id: 'pA',
        type: 'point',
        name: 'A',
        color: '#e11d48',
        visible: true,
        showGuideBox: true,
        coords: { x: 3, y: 2, z: 3.5 },
      },
      {
        id: 'plP',
        type: 'plane',
        name: 'P',
        color: '#0284c7',
        visible: true,
        showNormal: true,
        a: 1,
        b: 1,
        c: 2,
        d: -2,
      },
    ],
    pairIds: ['pA', 'plP'],
  },
  {
    key: 'dynamic_plane_3pts',
    label: '2. Mặt phẳng (ABC) động qua 3 điểm & Khoảng cách từ D',
    objects: [
      {
        id: 'pA',
        type: 'point',
        name: 'A',
        color: '#0284c7',
        visible: true,
        showGuideBox: false,
        coords: { x: 3, y: 0, z: 0 },
      },
      {
        id: 'pB',
        type: 'point',
        name: 'B',
        color: '#16a34a',
        visible: true,
        showGuideBox: false,
        coords: { x: 0, y: 3, z: 0 },
      },
      {
        id: 'pC',
        type: 'point',
        name: 'C',
        color: '#9333ea',
        visible: true,
        showGuideBox: false,
        coords: { x: 0, y: 0, z: 3 },
      },
      {
        id: 'pD',
        type: 'point',
        name: 'D',
        color: '#e11d48',
        visible: true,
        showGuideBox: true,
        coords: { x: 3, y: 3, z: 3.5 },
      },
      {
        id: 'plABC',
        type: 'plane',
        name: 'ABC',
        color: '#0284c7',
        visible: true,
        showNormal: true,
        a: 9,
        b: 9,
        c: 9,
        d: -27,
        fromPoints: ['pA', 'pB', 'pC'],
      },
    ],
    pairIds: ['pD', 'plABC'],
  },
  {
    key: 'skew_lines',
    label: '3. Hai đường thẳng chéo nhau & Đoạn vuông góc chung MN',
    objects: [
      {
        id: 'd1',
        type: 'line',
        name: 'd_1',
        color: '#0284c7',
        visible: true,
        showDirVec: true,
        m0: { x: 2, y: 0, z: 0.5 },
        u: { x: 0, y: 1, z: 0.3 },
      },
      {
        id: 'd2',
        type: 'line',
        name: 'd_2',
        color: '#d97706',
        visible: true,
        showDirVec: true,
        m0: { x: 0, y: 2, z: 3 },
        u: { x: 1, y: 0, z: 0.2 },
      },
    ],
    pairIds: ['d1', 'd2'],
  },
  {
    key: 'line_plane',
    label: '4. Đường thẳng d cắt Mặt phẳng (P) & Góc (d, (P))',
    objects: [
      {
        id: 'plP',
        type: 'plane',
        name: 'P',
        color: '#0284c7',
        visible: true,
        showNormal: true,
        a: 0,
        b: 0,
        c: 1,
        d: -1,
      },
      {
        id: 'd1',
        type: 'line',
        name: 'd',
        color: '#d97706',
        visible: true,
        showDirVec: true,
        m0: { x: 1, y: 1, z: 0 },
        u: { x: 1, y: 0.5, z: 1.5 },
      },
    ],
    pairIds: ['d1', 'plP'],
  },
  {
    key: 'sphere_plane',
    label: '5. Mặt cầu (S) cắt Mặt phẳng (P) theo đường tròn (C)',
    objects: [
      {
        id: 'spS',
        type: 'sphere',
        name: 'S',
        color: '#9333ea',
        visible: true,
        center: { x: 1, y: 1, z: 2.2 },
        r: 2.2,
      },
      {
        id: 'plP',
        type: 'plane',
        name: 'P',
        color: '#0284c7',
        visible: true,
        showNormal: false,
        a: 0,
        b: 0,
        c: 1,
        d: -1.2,
      },
    ],
    pairIds: ['spS', 'plP'],
  },
  {
    key: 'vectors',
    label: '6. Tích vô hướng & Tích có hướng hai vectơ u⃗, v⃗',
    objects: [
      {
        id: 'vu',
        type: 'vector',
        name: 'u',
        color: '#0284c7',
        visible: true,
        origin: { x: 0, y: 0, z: 0 },
        dir: { x: 3, y: 1, z: 1 },
      },
      {
        id: 'vv',
        type: 'vector',
        name: 'v',
        color: '#16a34a',
        visible: true,
        origin: { x: 0, y: 0, z: 0 },
        dir: { x: 1, y: 3, z: 2 },
      },
    ],
    pairIds: ['vu', 'vv'],
  },
];

export function encodeOxyzScene(objects: OxyzObject[], pairIds: [string, string]): string {
  const json = JSON.stringify({ o: objects, p: pairIds });
  return btoa(encodeURIComponent(json));
}

export function decodeOxyzScene(encoded: string): { objects: OxyzObject[]; pairIds: [string, string] } | null {
  try {
    const json = decodeURIComponent(atob(encoded));
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed.o) && Array.isArray(parsed.p)) {
      return { objects: parsed.o, pairIds: [parsed.p[0] || '', parsed.p[1] || ''] };
    }
    return null;
  } catch {
    return null;
  }
}
