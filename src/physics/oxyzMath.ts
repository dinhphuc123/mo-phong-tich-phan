export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface OxyzParams {
  // Plane (P): A*x + B*y + C*z + D = 0
  showPlane: boolean;
  planeA: number;
  planeB: number;
  planeC: number;
  planeD: number;

  // Line d: through M0 with direction u
  showLine: boolean;
  lineM0: Vec3;
  lineU: Vec3;

  // Sphere (S): center I, radius R
  showSphere: boolean;
  sphereI: Vec3;
  sphereR: number;

  // Point A & distance to (P)
  showPointA: boolean;
  pointA: Vec3;
}

export interface OxyzComputed {
  planeNorm: number;
  distAtoP: number;
  footH: Vec3; // Orthogonal projection of A onto (P)
  angleLinePlaneDeg: number; // Angle between d and (P) in [0, 90]
  sinAngleLinePlane: number;
  distItoP: number;
  spherePlaneRelation: 'intersect' | 'tangent' | 'disjoint';
  intersectCircleRadius: number;
  intersectCircleCenter: Vec3;
  planeTex: string;
  lineTex: string;
  sphereTex: string;
}

export const OXYZ_PRESETS: Record<string, { label: string; params: OxyzParams }> = {
  distance: {
    label: 'Mặt phẳng (P) & Khoảng cách d(A, (P))',
    params: {
      showPlane: true,
      planeA: 1,
      planeB: 2,
      planeC: 2,
      planeD: -4,
      showLine: false,
      lineM0: { x: 1, y: 0, z: 2 },
      lineU: { x: 1, y: -1, z: 2 },
      showSphere: false,
      sphereI: { x: 1, y: 2, z: 1 },
      sphereR: 2.2,
      showPointA: true,
      pointA: { x: 2, y: 3, z: 2 },
    },
  },
  angle: {
    label: 'Góc giữa đường thẳng d và mặt phẳng (P)',
    params: {
      showPlane: true,
      planeA: 0,
      planeB: 1,
      planeC: 0,
      planeD: 0,
      showLine: true,
      lineM0: { x: -1, y: 0, z: 0 },
      lineU: { x: 1, y: 1, z: 1 },
      showSphere: false,
      sphereI: { x: 0, y: 2, z: 0 },
      sphereR: 2,
      showPointA: false,
      pointA: { x: 2, y: 3, z: 1 },
    },
  },
  sphereCut: {
    label: 'Mặt cầu (S) cắt mặt phẳng (P)',
    params: {
      showPlane: true,
      planeA: 0,
      planeB: 1,
      planeC: 0,
      planeD: -1,
      showLine: false,
      lineM0: { x: 0, y: 0, z: 0 },
      lineU: { x: 1, y: 1, z: 0 },
      showSphere: true,
      sphereI: { x: 0, y: 2, z: 0 },
      sphereR: 2.2,
      showPointA: false,
      pointA: { x: 2, y: 3, z: 1 },
    },
  },
};

function fmtSigned(coeff: number, varName: string, isFirst: boolean): string {
  if (Math.abs(coeff) < 1e-6) return '';
  const sign = coeff < 0 ? (isFirst ? '-' : ' - ') : isFirst ? '' : ' + ';
  const absVal = Math.abs(coeff);
  const numStr = varName && Math.abs(absVal - 1) < 1e-6 ? '' : Number.isInteger(absVal) ? String(absVal) : absVal.toFixed(1);
  return `${sign}${numStr}${varName}`;
}

export function computeOxyz(p: OxyzParams): OxyzComputed {
  const { planeA: A, planeB: B, planeC: C, planeD: D } = p;
  const planeNorm = Math.sqrt(A * A + B * B + C * C) || 1;

  // Distance & foot from A to (P)
  const valA = A * p.pointA.x + B * p.pointA.y + C * p.pointA.z + D;
  const distAtoP = Math.abs(valA) / planeNorm;
  const tA = -valA / (planeNorm * planeNorm);
  const footH: Vec3 = {
    x: p.pointA.x + A * tA,
    y: p.pointA.y + B * tA,
    z: p.pointA.z + C * tA,
  };

  // Angle between line d (direction u) and plane (P) (normal n)
  const uNorm = Math.sqrt(p.lineU.x ** 2 + p.lineU.y ** 2 + p.lineU.z ** 2) || 1;
  const dotUN = Math.abs(p.lineU.x * A + p.lineU.y * B + p.lineU.z * C);
  const sinAngleLinePlane = Math.min(1, dotUN / (uNorm * planeNorm));
  const angleLinePlaneDeg = (Math.asin(sinAngleLinePlane) * 180) / Math.PI;

  // Sphere (S) and Plane (P) relative position
  const valI = A * p.sphereI.x + B * p.sphereI.y + C * p.sphereI.z + D;
  const distItoP = Math.abs(valI) / planeNorm;
  const tI = -valI / (planeNorm * planeNorm);
  const intersectCircleCenter: Vec3 = {
    x: p.sphereI.x + A * tI,
    y: p.sphereI.y + B * tI,
    z: p.sphereI.z + C * tI,
  };

  let spherePlaneRelation: 'intersect' | 'tangent' | 'disjoint' = 'disjoint';
  let intersectCircleRadius = 0;
  if (distItoP < p.sphereR - 0.03) {
    spherePlaneRelation = 'intersect';
    intersectCircleRadius = Math.sqrt(Math.max(0, p.sphereR * p.sphereR - distItoP * distItoP));
  } else if (Math.abs(distItoP - p.sphereR) <= 0.03) {
    spherePlaneRelation = 'tangent';
  }

  // Format KaTeX equations
  let pTerms = '';
  const tX = fmtSigned(A, 'x', true);
  pTerms += tX;
  const tY = fmtSigned(B, 'y', pTerms === '');
  pTerms += tY;
  const tZ = fmtSigned(C, 'z', pTerms === '');
  pTerms += tZ;
  const tD = fmtSigned(D, '', pTerms === '');
  pTerms += tD;
  const planeTex = `(P): ${pTerms || '0'} = 0`;

  const fmtCoord = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
  const lineTex = `d: \\begin{cases} x = ${fmtCoord(p.lineM0.x)} ${fmtSigned(p.lineU.x, 't', false)} \\\\ y = ${fmtCoord(p.lineM0.y)} ${fmtSigned(p.lineU.y, 't', false)} \\\\ z = ${fmtCoord(p.lineM0.z)} ${fmtSigned(p.lineU.z, 't', false)} \\end{cases}`;

  const fmtSq = (v: number, name: string) =>
    Math.abs(v) < 1e-6 ? `${name}^2` : `(${name} ${v > 0 ? '-' : '+'} ${fmtCoord(Math.abs(v))})^2`;
  const sphereTex = `(S): ${fmtSq(p.sphereI.x, 'x')} + ${fmtSq(p.sphereI.y, 'y')} + ${fmtSq(p.sphereI.z, 'z')} = ${(p.sphereR * p.sphereR).toFixed(2)}`;

  return {
    planeNorm,
    distAtoP,
    footH,
    angleLinePlaneDeg,
    sinAngleLinePlane,
    distItoP,
    spherePlaneRelation,
    intersectCircleRadius,
    intersectCircleCenter,
    planeTex,
    lineTex,
    sphereTex,
  };
}
