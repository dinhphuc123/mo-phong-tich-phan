export type PolyhedronKind = 'cube' | 'octahedron' | 'dodecahedron';

export type PolyhedronStage =
  | 'intro-3d'
  | 'puncture'
  | 'flatten'
  | 'reduce'
  | 'minimal';

export interface PolyhedronEdgeDef {
  id: number;
  u: number;
  v: number;
  faceA: number;
  faceB: number;
}

export interface PolyhedronFaceDef {
  id: number;
  vertices: number[];
  isPunctured: boolean;
}

export interface ReductionStep {
  stepNumber: number; // 1..totalSteps
  op: 'A' | 'B';
  edgeId: number;
  vertexId: number | null; // non-null for Op B (degree-1 vertex removed)
  openedFaceId: number | null; // non-null for Op A (bounded face opened into F0)
  vBefore: number;
  eBefore: number;
  fBefore: number;
  vAfter: number;
  eAfter: number;
  fAfter: number;
  chiAfter: number;
  description: string;
}

export interface PolyhedronModel {
  kind: PolyhedronKind;
  nameVi: string;
  v0: number;
  e0: number;
  f0: number;
  vertices3D: Array<[number, number, number]>;
  vertices2D: Array<[number, number]>;
  edges: PolyhedronEdgeDef[];
  faces: PolyhedronFaceDef[];
  steps: ReductionStep[];
}

export interface PolyhedronFrameState {
  kind: PolyhedronKind;
  model: PolyhedronModel;
  progress: number; // 0..1
  stage: PolyhedronStage;
  stageIndex: 1 | 2 | 3 | 4;
  stageLabel: string;
  /** 0 = 3D polyhedron, 1 = flat 2D stereographic planar graph */
  flattenT: number;
  /** 1 = punctured face intact, 0 = punctured face dissolved into infinite outer face */
  punctureAlpha: number;
  /** Gentle 3D tumble angle during Stage 1, damped to 0 before flattening */
  spinAngleY: number;
  spinAngleX: number;
  /** How many reduction steps are fully completed */
  completedSteps: number;
  /** Active step index (0-based into model.steps) or -1 if not in reduction */
  activeStepIndex: number;
  /** 0..1 within active reduction step: [0,0.45]=highlight red, [0.45,0.8]=fade out, [0.8,1]=pause */
  activeStepLocalT: number;
  highlightEdgeId: number | null;
  highlightVertexId: number | null;
  activeOp: 'A' | 'B' | null;
  activeOpDeltaText: string;
  currentV: number;
  currentE: number;
  currentF: number;
  currentChi: number;
  /** Per-vertex opacity (0..1) */
  vertexAlpha: number[];
  /** Per-edge opacity (0..1) */
  edgeAlpha: number[];
  /** Per-face opacity (0..1) */
  faceAlpha: number[];
  conclusionAlpha: number;
}

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function normalize3(v: [number, number, number]): [number, number, number] {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function sub3(
  a: [number, number, number],
  b: [number, number, number],
): [number, number, number] {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross3(
  a: [number, number, number],
  b: [number, number, number],
): [number, number, number] {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot3(a: [number, number, number], b: [number, number, number]): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Rotates all vertices so `poleDir` aligns with +Z (0, 0, 1) and computes
 * stereographic projection from North Pole (0, 0, 1) onto the XY plane.
 */
function orientAndProject(
  rawVerts: Array<[number, number, number]>,
  rawFaces: number[][],
): {
  vertices3D: Array<[number, number, number]>;
  vertices2D: Array<[number, number]>;
} {
  // Compute centroid of face 0 (the punctured face)
  const f0 = rawFaces[0];
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const idx of f0) {
    cx += rawVerts[idx][0];
    cy += rawVerts[idx][1];
    cz += rawVerts[idx][2];
  }
  const zAxis = normalize3([cx / f0.length, cy / f0.length, cz / f0.length]);

  // Build orthonormal basis (xAxis, yAxis, zAxis)
  const ref: [number, number, number] =
    Math.abs(zAxis[0]) < 0.85 ? [1, 0, 0] : [0, 1, 0];
  const xAxis = normalize3(cross3(ref, zAxis));
  const yAxis = normalize3(cross3(zAxis, xAxis));

  const vertices3D = rawVerts.map((v) => {
    const u = normalize3(v);
    return [dot3(u, xAxis), dot3(u, yAxis), dot3(u, zAxis)] as [number, number, number];
  });

  // Stereographic projection from (0, 0, +1) -> (x / (1 - z), y / (1 - z))
  const projRaw = vertices3D.map(([x, y, z]) => {
    const denom = Math.max(0.08, 1 - z);
    return [x / denom, y / denom] as [number, number];
  });

  let maxR = 1e-6;
  for (const [px, py] of projRaw) {
    const r = Math.hypot(px, py);
    if (r > maxR) maxR = r;
  }

  const vertices2D = projRaw.map(([px, py]) => [px / maxR, py / maxR] as [number, number]);
  return { vertices3D, vertices2D };
}

function buildEdgesAndSolveReduction(
  kind: PolyhedronKind,
  nameVi: string,
  rawVerts: Array<[number, number, number]>,
  rawFaces: number[][],
): PolyhedronModel {
  const { vertices3D, vertices2D } = orientAndProject(rawVerts, rawFaces);

  const faces: PolyhedronFaceDef[] = rawFaces.map((verts, id) => ({
    id,
    vertices: verts,
    isPunctured: id === 0,
  }));

  // Build edge map keyed by sorted vertex pair
  const edgeMap = new Map<string, { u: number; v: number; faces: number[] }>();
  for (let fId = 0; fId < faces.length; fId++) {
    const vs = faces[fId].vertices;
    for (let i = 0; i < vs.length; i++) {
      const a = vs[i];
      const b = vs[(i + 1) % vs.length];
      const u = Math.min(a, b);
      const v = Math.max(a, b);
      const key = `${u}_${v}`;
      const existing = edgeMap.get(key);
      if (existing) {
        existing.faces.push(fId);
      } else {
        edgeMap.set(key, { u, v, faces: [fId] });
      }
    }
  }

  const edges: PolyhedronEdgeDef[] = [];
  let eIdx = 0;
  for (const entry of edgeMap.values()) {
    edges.push({
      id: eIdx++,
      u: entry.u,
      v: entry.v,
      faceA: entry.faces[0],
      faceB: entry.faces[1],
    });
  }

  // Deterministic topological reduction using ONLY Operations A and B:
  // - Op B: Remove any degree-1 vertex + its single incident edge (ΔV=-1, ΔE=-1, ΔF=0)
  // - Op A: Remove an edge separating face 0 (infinite outer face) from a bounded face (ΔV=0, ΔE=-1, ΔF=-1)
  const activeV = new Set<number>(vertices3D.map((_, i) => i));
  const activeE = new Set<number>(edges.map((e) => e.id));
  const activeF = new Set<number>(faces.map((f) => f.id));
  const dynEdgeFaces = edges.map((e) => [e.faceA, e.faceB] as [number, number]);

  const steps: ReductionStep[] = [];
  let stepNum = 1;

  while (activeV.size > 1 || activeE.size > 0) {
    const vBefore = activeV.size;
    const eBefore = activeE.size;
    const fBefore = activeF.size;

    // 1. Check for a degree-1 vertex (prefer outer/higher-index vertices first for clean inward peeling)
    let leafVertex: number | null = null;
    let leafEdgeId: number | null = null;
    for (const vId of Array.from(activeV).sort((a, b) => b - a)) {
      const incident: number[] = [];
      for (const eid of activeE) {
        const ed = edges[eid];
        if (ed.u === vId || ed.v === vId) incident.push(eid);
      }
      if (incident.length === 1) {
        leafVertex = vId;
        leafEdgeId = incident[0];
        break;
      }
    }

    if (leafVertex !== null && leafEdgeId !== null) {
      activeV.delete(leafVertex);
      activeE.delete(leafEdgeId);

      const vAfter = activeV.size;
      const eAfter = activeE.size;
      const fAfter = activeF.size;

      steps.push({
        stepNumber: stepNum++,
        op: 'B',
        edgeId: leafEdgeId,
        vertexId: leafVertex,
        openedFaceId: null,
        vBefore,
        eBefore,
        fBefore,
        vAfter,
        eAfter,
        fAfter,
        chiAfter: vAfter - eAfter + fAfter,
        description: `Thao tác B: Xóa đỉnh bậc 1 (#${leafVertex}) & cạnh nối → ΔV=−1, ΔE=−1, ΔF=0`,
      });
      continue;
    }

    // 2. Otherwise find an edge separating two distinct active faces (prefer one touching outer face 0)
    let targetEdgeId: number | null = null;
    let keepFace = 0;
    let dropFace = 0;

    for (const eid of activeE) {
      const [fa, fb] = dynEdgeFaces[eid];
      if (fa !== fb) {
        if (fa === 0 || fb === 0) {
          targetEdgeId = eid;
          keepFace = 0;
          dropFace = fa === 0 ? fb : fa;
          break;
        } else if (targetEdgeId === null) {
          targetEdgeId = eid;
          keepFace = Math.min(fa, fb);
          dropFace = Math.max(fa, fb);
        }
      }
    }

    if (targetEdgeId === null) {
      break;
    }

    activeE.delete(targetEdgeId);
    activeF.delete(dropFace);
    for (const eid of activeE) {
      if (dynEdgeFaces[eid][0] === dropFace) dynEdgeFaces[eid][0] = keepFace;
      if (dynEdgeFaces[eid][1] === dropFace) dynEdgeFaces[eid][1] = keepFace;
    }

    const vAfter = activeV.size;
    const eAfter = activeE.size;
    const fAfter = activeF.size;

    steps.push({
      stepNumber: stepNum++,
      op: 'A',
      edgeId: targetEdgeId,
      vertexId: null,
      openedFaceId: dropFace,
      vBefore,
      eBefore,
      fBefore,
      vAfter,
      eAfter,
      fAfter,
      chiAfter: vAfter - eAfter + fAfter,
      description: `Thao tác A: Xóa cạnh ngăn mặt #${dropFace} với mặt ngoài → ΔV=0, ΔE=−1, ΔF=−1`,
    });
  }

  return {
    kind,
    nameVi,
    v0: vertices3D.length,
    e0: edges.length,
    f0: faces.length,
    vertices3D,
    vertices2D,
    edges,
    faces,
    steps,
  };
}

function buildCubeModel(): PolyhedronModel {
  const rawVerts: Array<[number, number, number]> = [
    [-1, -1, -1], // 0
    [1, -1, -1],  // 1
    [1, 1, -1],   // 2
    [-1, 1, -1],  // 3
    [-1, -1, 1],  // 4
    [1, -1, 1],   // 5
    [1, 1, 1],    // 6
    [-1, 1, 1],   // 7
  ];
  const rawFaces = [
    [4, 5, 6, 7], // Face 0 (+Z, punctured)
    [7, 6, 2, 3], // Face 1 (+Y)
    [6, 5, 1, 2], // Face 2 (+X)
    [5, 4, 0, 1], // Face 3 (-Y)
    [4, 7, 3, 0], // Face 4 (-X)
    [3, 2, 1, 0], // Face 5 (-Z)
  ];
  return buildEdgesAndSolveReduction('cube', 'Hình lập phương (Cube)', rawVerts, rawFaces);
}

function buildOctahedronModel(): PolyhedronModel {
  const rawVerts: Array<[number, number, number]> = [
    [1, 0, 0],  // 0
    [-1, 0, 0], // 1
    [0, 1, 0],  // 2
    [0, -1, 0], // 3
    [0, 0, 1],  // 4
    [0, 0, -1], // 5
  ];
  const rawFaces = [
    [0, 2, 4], // Face 0 (punctured)
    [2, 1, 4],
    [1, 3, 4],
    [3, 0, 4],
    [2, 0, 5],
    [1, 2, 5],
    [3, 1, 5],
    [0, 3, 5],
  ];
  return buildEdgesAndSolveReduction(
    'octahedron',
    'Khối 8 mặt đều (Octahedron)',
    rawVerts,
    rawFaces,
  );
}

function buildDodecahedronModel(): PolyhedronModel {
  const phi = (1 + Math.sqrt(5)) / 2;
  const invPhi = 1 / phi;
  const rawVerts: Array<[number, number, number]> = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        rawVerts.push([sx, sy, sz]);
      }
    }
  }
  for (const s1 of [-1, 1]) {
    for (const s2 of [-1, 1]) {
      rawVerts.push([0, s1 * phi, s2 * invPhi]);
      rawVerts.push([s2 * invPhi, 0, s1 * phi]);
      rawVerts.push([s1 * phi, s2 * invPhi, 0]);
    }
  }

  // Face normals of dodecahedron = 12 icosahedron vertices
  const normalsRaw: Array<[number, number, number]> = [];
  for (const s1 of [-1, 1]) {
    for (const s2 of [-1, 1]) {
      normalsRaw.push([0, s1, s2 * phi]);
      normalsRaw.push([s1, s2 * phi, 0]);
      normalsRaw.push([s2 * phi, 0, s1]);
    }
  }
  // Put [0, 1, phi] first as face 0
  normalsRaw.sort((a, b) => b[2] + b[1] * 0.1 - (a[2] + a[1] * 0.1));

  const rawFaces: number[][] = normalsRaw.map((nRaw) => {
    const n = normalize3(nRaw);
    const scored = rawVerts.map((v, idx) => ({
      idx,
      d: dot3(normalize3(v), n),
    }));
    scored.sort((a, b) => b.d - a.d);
    const five = scored.slice(0, 5).map((s) => s.idx);

    // Order CCW around outward normal n
    const ref: [number, number, number] = Math.abs(n[0]) < 0.85 ? [1, 0, 0] : [0, 1, 0];
    const bx = normalize3(cross3(ref, n));
    const by = normalize3(cross3(n, bx));
    five.sort((ia, ib) => {
      const va = sub3(rawVerts[ia], n);
      const vb = sub3(rawVerts[ib], n);
      const angA = Math.atan2(dot3(va, by), dot3(va, bx));
      const angB = Math.atan2(dot3(vb, by), dot3(vb, bx));
      return angA - angB;
    });
    return five;
  });

  return buildEdgesAndSolveReduction(
    'dodecahedron',
    'Khối 12 mặt đều (Dodecahedron)',
    rawVerts,
    rawFaces,
  );
}

const MODEL_CACHE: Record<PolyhedronKind, PolyhedronModel> = {
  cube: buildCubeModel(),
  octahedron: buildOctahedronModel(),
  dodecahedron: buildDodecahedronModel(),
};

export function getPolyhedronModel(kind: PolyhedronKind): PolyhedronModel {
  return MODEL_CACHE[kind];
}

/**
 * Progress timeline [0, 1]:
 * - [0.00, 0.14]: Stage 1 — 3D rotating polyhedron (V, E, F counted)
 * - [0.14, 0.24]: Stage 2a — Puncture Face F0 (becomes infinite outer face)
 * - [0.24, 0.36]: Stage 2b — Stereographic flattening 3D -> 2D planar graph
 * - [0.36, 0.88]: Stage 3 — Step-by-step Op A & Op B topological reduction (highlight, fade, pause)
 * - [0.88, 1.00]: Stage 4 — Minimal final state (V=1, E=0, F=1 => V - E + F = 2)
 */
export function computePolyhedronEulerState(
  kind: PolyhedronKind,
  rawProgress: number,
): PolyhedronFrameState {
  const model = getPolyhedronModel(kind);
  const progress = Math.max(0, Math.min(1, rawProgress));
  const totalSteps = model.steps.length;

  const vertexAlpha = new Array<number>(model.v0).fill(1);
  const edgeAlpha = new Array<number>(model.e0).fill(1);
  const faceAlpha = new Array<number>(model.f0).fill(1);

  let stage: PolyhedronStage = 'intro-3d';
  let stageIndex: 1 | 2 | 3 | 4 = 1;
  let stageLabel = '';
  let flattenT = 0;
  let punctureAlpha = 1;
  let spinAngleY = 0;
  let spinAngleX = 0;
  let completedSteps = 0;
  let activeStepIndex = -1;
  let activeStepLocalT = 0;
  let highlightEdgeId: number | null = null;
  let highlightVertexId: number | null = null;
  let activeOp: 'A' | 'B' | null = null;
  let activeOpDeltaText = '';
  let currentV = model.v0;
  let currentE = model.e0;
  let currentF = model.f0;
  let conclusionAlpha = 0;

  if (progress < 0.14) {
    const u = progress / 0.14;
    stage = 'intro-3d';
    stageIndex = 1;
    // Rotate smoothly and settle back to 0 before projection
    const settle = u < 0.72 ? Math.sin((u / 0.72) * Math.PI) : 0;
    spinAngleY = u < 0.72 ? u * Math.PI * 1.1 : easeInOutCubic(1 - (u - 0.72) / 0.28) * 0.45;
    spinAngleX = 0.34 * (1 - Math.max(0, (u - 0.72) / 0.28)) + 0.12 * settle;
    stageLabel = `Bước 1: Khối đa diện 3D — ${model.nameVi} (V=${model.v0}, E=${model.e0}, F=${model.f0})`;
  } else if (progress < 0.24) {
    const u = (progress - 0.14) / 0.1;
    stage = 'puncture';
    stageIndex = 2;
    punctureAlpha = 1 - easeInOutCubic(u);
    faceAlpha[0] = punctureAlpha;
    stageLabel = `Bước 2a: Khoét bỏ mặt đầu tiên F₀ — trở thành miền vô hạn bao ngoài (F = ${model.f0} bảo toàn)`;
  } else if (progress < 0.36) {
    const u = (progress - 0.24) / 0.12;
    stage = 'flatten';
    stageIndex = 2;
    punctureAlpha = 0;
    faceAlpha[0] = 0;
    flattenT = easeInOutCubic(u);
    stageLabel =
      'Bước 2b: Phép chiếu lập thể trải phẳng khung 3D thành đồ thị phẳng (không cắt nhau)';
  } else if (progress < 0.88) {
    const u = (progress - 0.36) / 0.52;
    stage = 'reduce';
    stageIndex = 3;
    punctureAlpha = 0;
    faceAlpha[0] = 0;
    flattenT = 1;

    const scaled = u * totalSteps;
    activeStepIndex = Math.min(totalSteps - 1, Math.floor(scaled));
    activeStepLocalT = scaled - activeStepIndex;
    completedSteps = activeStepIndex;

    // Apply all already-completed steps
    for (let i = 0; i < completedSteps; i++) {
      const st = model.steps[i];
      edgeAlpha[st.edgeId] = 0;
      if (st.vertexId !== null) vertexAlpha[st.vertexId] = 0;
      if (st.openedFaceId !== null) faceAlpha[st.openedFaceId] = 0;
    }

    const curStep = model.steps[activeStepIndex];
    activeOp = curStep.op;

    if (activeStepLocalT < 0.42) {
      // Highlight target edge/vertex in red before removing
      highlightEdgeId = curStep.edgeId;
      highlightVertexId = curStep.vertexId;
      currentV = curStep.vBefore;
      currentE = curStep.eBefore;
      currentF = curStep.fBefore;
      activeOpDeltaText =
        curStep.op === 'A'
          ? 'Chuẩn bị xóa cạnh ngăn 2 mặt (ΔE=−1, ΔF=−1)'
          : 'Chuẩn bị xóa đỉnh bậc 1 & cạnh (ΔV=−1, ΔE=−1)';
    } else if (activeStepLocalT < 0.78) {
      // Smoothly remove target edge/vertex/face
      const fade = 1 - easeInOutCubic((activeStepLocalT - 0.42) / 0.36);
      highlightEdgeId = curStep.edgeId;
      highlightVertexId = curStep.vertexId;
      edgeAlpha[curStep.edgeId] = fade;
      if (curStep.vertexId !== null) vertexAlpha[curStep.vertexId] = fade;
      if (curStep.openedFaceId !== null) faceAlpha[curStep.openedFaceId] = fade;
      currentV = fade < 0.35 ? curStep.vAfter : curStep.vBefore;
      currentE = fade < 0.35 ? curStep.eAfter : curStep.eBefore;
      currentF = fade < 0.35 ? curStep.fAfter : curStep.fBefore;
      activeOpDeltaText =
        curStep.op === 'A'
          ? 'Thao tác A: ΔV=0, ΔE=−1, ΔF=−1 ⇒ Δ(V−E+F)=0'
          : 'Thao tác B: ΔV=−1, ΔE=−1, ΔF=0 ⇒ Δ(V−E+F)=0';
    } else {
      // Pause after step so viewer observes updated V, E, F with V-E+F = 2
      completedSteps = activeStepIndex + 1;
      edgeAlpha[curStep.edgeId] = 0;
      if (curStep.vertexId !== null) vertexAlpha[curStep.vertexId] = 0;
      if (curStep.openedFaceId !== null) faceAlpha[curStep.openedFaceId] = 0;
      currentV = curStep.vAfter;
      currentE = curStep.eAfter;
      currentF = curStep.fAfter;
      activeOpDeltaText =
        curStep.op === 'A'
          ? 'Thao tác A hoàn tất: Δ(V−E+F) = 0 − (−1) + (−1) = 0'
          : 'Thao tác B hoàn tất: Δ(V−E+F) = (−1) − (−1) + 0 = 0';
    }

    stageLabel = `Bước 3 (${activeStepIndex + 1}/${totalSteps}): ${curStep.description}`;
  } else {
    const u = (progress - 0.88) / 0.12;
    stage = 'minimal';
    stageIndex = 4;
    punctureAlpha = 0;
    faceAlpha[0] = 0;
    flattenT = 1;
    completedSteps = totalSteps;

    for (const st of model.steps) {
      edgeAlpha[st.edgeId] = 0;
      if (st.vertexId !== null) vertexAlpha[st.vertexId] = 0;
      if (st.openedFaceId !== null) faceAlpha[st.openedFaceId] = 0;
    }

    currentV = 1;
    currentE = 0;
    currentF = 1;
    conclusionAlpha = easeInOutCubic(Math.min(1, u * 2.2));
    activeOpDeltaText = 'Trạng thái tối giản: V = 1, E = 0, F = 1 (mặt vô hạn)';
    stageLabel = 'Bước 4: Còn duy nhất 1 đỉnh, 0 cạnh, 1 mặt ⇒ χ = V − E + F = 1 − 0 + 1 = 2!';
  }

  return {
    kind,
    model,
    progress,
    stage,
    stageIndex,
    stageLabel,
    flattenT,
    punctureAlpha,
    spinAngleY,
    spinAngleX,
    completedSteps,
    activeStepIndex,
    activeStepLocalT,
    highlightEdgeId,
    highlightVertexId,
    activeOp,
    activeOpDeltaText,
    currentV,
    currentE,
    currentF,
    currentChi: currentV - currentE + currentF,
    vertexAlpha,
    edgeAlpha,
    faceAlpha,
    conclusionAlpha,
  };
}
