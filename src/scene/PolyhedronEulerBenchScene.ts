import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  getPolyhedronModel,
  PolyhedronFrameState,
  PolyhedronKind,
  PolyhedronModel,
} from '../physics/polyhedronEulerProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type PolyhedronCameraPreset = 'front' | 'angled' | 'poly3d';

export interface PolyhedronProjectedLabel {
  id: 'f0Lbl' | 'minLbl' | 'barV' | 'barE' | 'barF' | 'barChi' | 'chiLine';
  x: number;
  y: number;
  visible: boolean;
  opacity: number;
}

const _vec3 = new THREE.Vector3();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

// Layout coordinates
const L_CENTER_X = -5.2;
const BOARD_Y = 4.4;
const BOARD_Z = 0;
const L_SIZE = 7.2;
const POLY_3D_Z = 1.85;
const POLY_3D_SCALE = 1.95;
const POLY_2D_SCALE = 2.65;

const R_CENTER_X = 5.1;
const R_WIDTH = 8.8;
const R_HEIGHT = 6.8;

// Right panel chart sub-regions (in world coords relative to right board)
const BAR_ZONE_X0 = R_CENTER_X - R_WIDTH * 0.44;
const BAR_ZONE_W = R_WIDTH * 0.24;
const CHART_X0 = R_CENTER_X - R_WIDTH * 0.12;
const CHART_X1 = R_CENTER_X + R_WIDTH * 0.45;
const PLOT_Y0 = BOARD_Y - R_HEIGHT * 0.36;
const PLOT_Y1 = BOARD_Y + R_HEIGHT * 0.38;

const FACE_HEX_COLORS = [
  0xef4444, // F0 (punctured)
  0x38bdf8,
  0x34d399,
  0xfbbf24,
  0xa78bfa,
  0xf472b6,
  0x2dd4bf,
  0xfb923c,
  0x60a5fa,
  0x4ade80,
  0xc084fc,
  0xfacc15,
];

function createLeftBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    for (let i = 1; i < 8; i++) {
      const p = (i / 8) * size;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    // Subtle circular reference ring for stereographic projection boundary
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, size * (POLY_2D_SCALE / L_SIZE), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Khối 3D → Đồ thị phẳng (Planar Graph)', 34, 46);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createRightChartTexture(
  model: PolyhedronModel,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 790;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, w, h);

    const maxY = Math.max(model.e0, model.v0) + 2;
    const yBottom = h * 0.86;
    const yTop = h * 0.12;
    const xChart0 = w * 0.38;
    const xChart1 = w * 0.95;

    // Grid lines
    const yStep = maxY > 20 ? 5 : 2;
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    for (let yv = 0; yv <= maxY; yv += yStep) {
      const py = yBottom - (yv / maxY) * (yBottom - yTop);
      ctx.strokeStyle = yv === 2 ? 'rgba(239,68,68,0.38)' : yv === 0 ? '#475569' : '#1e293b';
      ctx.lineWidth = yv === 2 ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(w * 0.05, py);
      ctx.lineTo(xChart1, py);
      ctx.stroke();

      ctx.fillStyle = yv === 2 ? '#fca5a5' : '#94a3b8';
      ctx.textAlign = 'right';
      ctx.fillText(String(yv), xChart0 - 10, py + 6);
    }

    // Divider between Bar zone and Trajectory chart
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.32, yTop);
    ctx.lineTo(w * 0.32, yBottom);
    ctx.stroke();

    // Labels under bar slots
    ctx.textAlign = 'center';
    ctx.font = '700 20px "IBM Plex Mono", monospace';
    const barLabels: Array<[number, string, string]> = [
      [0.09, 'V', '#38bdf8'],
      [0.155, 'E', '#fb923c'],
      [0.22, 'F', '#34d399'],
      [0.285, 'χ', '#ef4444'],
    ];
    for (const [xf, lbl, col] of barLabels) {
      ctx.fillStyle = col;
      ctx.fillText(lbl, w * xf, yBottom + 32);
    }

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Số lượng hiện tại', w * 0.05, 44);
    ctx.fillText(`Diễn biến rút gọn (${model.steps.length} bước) — V − E + F = 2`, xChart0, 44);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Bước 0', xChart0, yBottom + 32);
    ctx.fillText(`Bước ${Math.round(model.steps.length / 2)}`, (xChart0 + xChart1) * 0.5, yBottom + 32);
    ctx.fillText(`Bước ${model.steps.length}`, xChart1 - 24, yBottom + 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export class PolyhedronEulerBenchScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private readonly container: HTMLElement;
  private readonly envTexture: THREE.Texture;
  private readonly maxAniso: number;
  private readonly staticDisposables: Array<{ dispose: () => void }> = [];
  private modelDisposables: Array<{ dispose: () => void }> = [];

  private activeKind: PolyhedronKind | null = null;
  private readonly polyGroup: THREE.Group;

  private vertexMeshes: THREE.Mesh[] = [];
  private vertexMats: THREE.MeshStandardMaterial[] = [];
  private edgeMeshes: THREE.Mesh[] = [];
  private edgeMats: THREE.MeshStandardMaterial[] = [];
  private faceMeshes: THREE.Mesh[] = [];
  private faceMats: THREE.MeshStandardMaterial[] = [];
  private faceGeos: THREE.BufferGeometry[] = [];

  private readonly worldVerts: THREE.Vector3[] = [];

  // Right chart meshes & textures
  private readonly rightBoardMat: THREE.MeshStandardMaterial;
  private rightBoardTex: THREE.CanvasTexture | null = null;
  private readonly barV: THREE.Mesh;
  private readonly barE: THREE.Mesh;
  private readonly barF: THREE.Mesh;
  private readonly barChi: THREE.Mesh;

  private readonly lineVGeo: THREE.BufferGeometry;
  private readonly lineV: THREE.Line;
  private readonly lineEGeo: THREE.BufferGeometry;
  private readonly lineE: THREE.Line;
  private readonly lineFGeo: THREE.BufferGeometry;
  private readonly lineF: THREE.Line;
  private readonly lineChiGeo: THREE.BufferGeometry;
  private readonly lineChi: THREE.Line;

  private activeCameraGoal: {
    position: [number, number, number];
    target: [number, number, number];
  } | null = null;
  private onContextLostCb?: () => void;
  private onContextRestoredCb?: () => void;

  constructor(
    container: HTMLElement,
    callbacks?: { onContextLost?: () => void; onContextRestored?: () => void },
  ) {
    this.container = container;
    this.onContextLostCb = callbacks?.onContextLost;
    this.onContextRestoredCb = callbacks?.onContextRestored;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b14);
    this.scene.fog = new THREE.FogExp2(0x070b14, 0.009);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 180);
    this.camera.position.set(0.0, 4.6, 22.4);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.0, 4.2, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 6.5;
    this.controls.maxDistance = 42;
    this.controls.maxPolarAngle = Math.PI * 0.5;
    this.controls.addEventListener('start', () => {
      this.activeCameraGoal = null;
    });

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x070b14, 0.9);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.05);
    keyLight.position.set(10, 20, 16);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 55;
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 14;
    keyLight.shadow.camera.bottom = -14;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.0);
    rimLight.position.set(-14, 12, -14);
    this.scene.add(rimLight);

    const floorGeo = new THREE.PlaneGeometry(180, 180);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x080d17,
      metalness: 0.14,
      roughness: 0.88,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.staticDisposables.push(floorGeo, floorMat);

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const brushedMap = createBrushedMetalRoughnessTexture();
    const shadowTex = createContactShadowTexture();
    const leftTex = createLeftBoardTexture(this.maxAniso);
    this.staticDisposables.push(brushedMap, shadowTex, leftTex);

    const shadowGeo = new THREE.PlaneGeometry(24, 7.5);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.position.y = 0.01;
    this.scene.add(shadowPlane);
    this.staticDisposables.push(shadowGeo, shadowMat);

    const plinthGeo = new THREE.BoxGeometry(21.4, 0.44, 2.4);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x161f30,
      metalness: 0.72,
      roughness: 0.5,
      roughnessMap: brushedMap,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(0, 0.22, BOARD_Z);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.scene.add(plinth);
    this.staticDisposables.push(plinthGeo, plinthMat);

    // Left Board
    const lFrameGeo = new THREE.BoxGeometry(L_SIZE + 0.5, L_SIZE + 0.5, 0.22);
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1b2538,
      metalness: 0.78,
      roughness: 0.36,
    });
    const lFrame = new THREE.Mesh(lFrameGeo, frameMat);
    lFrame.position.set(L_CENTER_X, BOARD_Y, BOARD_Z - 0.14);
    lFrame.castShadow = true;
    lFrame.receiveShadow = true;

    const lPlaneGeo = new THREE.PlaneGeometry(L_SIZE, L_SIZE);
    const lPlaneMat = new THREE.MeshStandardMaterial({
      map: leftTex,
      roughness: 0.55,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const lPlane = new THREE.Mesh(lPlaneGeo, lPlaneMat);
    lPlane.position.set(L_CENTER_X, BOARD_Y, BOARD_Z - 0.02);
    this.scene.add(lFrame, lPlane);
    this.staticDisposables.push(lFrameGeo, frameMat, lPlaneGeo, lPlaneMat);

    // Right Board
    const rFrameGeo = new THREE.BoxGeometry(R_WIDTH + 0.5, R_HEIGHT + 0.5, 0.22);
    const rFrame = new THREE.Mesh(rFrameGeo, frameMat);
    rFrame.position.set(R_CENTER_X, BOARD_Y, BOARD_Z - 0.14);
    rFrame.castShadow = true;
    rFrame.receiveShadow = true;

    const rPlaneGeo = new THREE.PlaneGeometry(R_WIDTH, R_HEIGHT);
    this.rightBoardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.55,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const rPlane = new THREE.Mesh(rPlaneGeo, this.rightBoardMat);
    rPlane.position.set(R_CENTER_X, BOARD_Y, BOARD_Z - 0.02);
    this.scene.add(rFrame, rPlane);
    this.staticDisposables.push(rFrameGeo, rPlaneGeo, this.rightBoardMat);

    // Polyhedron / Planar graph group
    this.polyGroup = new THREE.Group();
    this.scene.add(this.polyGroup);

    // 4 Live 3D Bars on Right Panel
    const barGeo = new THREE.BoxGeometry(0.36, 1, 0.16);
    barGeo.translate(0, 0.5, 0);
    const mkBar = (color: number, emissive: number) => {
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.25,
      });
      this.staticDisposables.push(mat);
      const mesh = new THREE.Mesh(barGeo, mat);
      this.scene.add(mesh);
      return mesh;
    };
    this.staticDisposables.push(barGeo);
    this.barV = mkBar(0x38bdf8, 0x0284c7);
    this.barE = mkBar(0xfb923c, 0xc2410c);
    this.barF = mkBar(0x34d399, 0x047857);
    this.barChi = mkBar(0xef4444, 0xb91c1c);

    // 4 Live Line Traces on Right Panel (max 40 steps)
    const maxPts = 48;
    const mkTrace = (color: number) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxPts * 3), 3));
      geo.setDrawRange(0, 0);
      const mat = new THREE.LineBasicMaterial({ color });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      this.scene.add(line);
      this.staticDisposables.push(geo, mat);
      return { geo, line };
    };
    const tV = mkTrace(0x38bdf8);
    const tE = mkTrace(0xfb923c);
    const tF = mkTrace(0x34d399);
    const tChi = mkTrace(0xef4444);
    this.lineVGeo = tV.geo;
    this.lineV = tV.line;
    this.lineEGeo = tE.geo;
    this.lineE = tE.line;
    this.lineFGeo = tF.geo;
    this.lineF = tF.line;
    this.lineChiGeo = tChi.geo;
    this.lineChi = tChi.line;

    this.rebuildModelMeshes('cube');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private rebuildModelMeshes(kind: PolyhedronKind): void {
    if (this.activeKind === kind) return;
    this.activeKind = kind;

    while (this.polyGroup.children.length > 0) {
      this.polyGroup.remove(this.polyGroup.children[0]);
    }
    this.modelDisposables.forEach((d) => d.dispose());
    this.modelDisposables = [];
    this.vertexMeshes = [];
    this.vertexMats = [];
    this.edgeMeshes = [];
    this.edgeMats = [];
    this.faceMeshes = [];
    this.faceMats = [];
    this.faceGeos = [];
    this.worldVerts.length = 0;

    const model = getPolyhedronModel(kind);
    for (let i = 0; i < model.v0; i++) {
      this.worldVerts.push(new THREE.Vector3());
    }

    // Update right board texture for this polyhedron's step/value range
    if (this.rightBoardTex) this.rightBoardTex.dispose();
    this.rightBoardTex = createRightChartTexture(model, this.maxAniso);
    this.rightBoardMat.map = this.rightBoardTex;
    this.rightBoardMat.needsUpdate = true;

    // Faces (triangle fans with dynamic position buffers)
    for (let fIdx = 0; fIdx < model.faces.length; fIdx++) {
      const f = model.faces[fIdx];
      const triCount = Math.max(1, f.vertices.length - 2);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array(triCount * 9), 3),
      );
      const mat = new THREE.MeshStandardMaterial({
        color: FACE_HEX_COLORS[fIdx % FACE_HEX_COLORS.length],
        emissive: FACE_HEX_COLORS[fIdx % FACE_HEX_COLORS.length],
        emissiveIntensity: fIdx === 0 ? 0.35 : 0.16,
        roughness: 0.4,
        metalness: 0.1,
        transparent: true,
        opacity: fIdx === 0 ? 0.42 : 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = fIdx === 0 ? 2 : 1;
      this.polyGroup.add(mesh);
      this.faceGeos.push(geo);
      this.faceMats.push(mat);
      this.faceMeshes.push(mesh);
      this.modelDisposables.push(geo, mat);
    }

    // Edges
    const edgeGeo = new THREE.CylinderGeometry(0.036, 0.036, 1, 10);
    this.modelDisposables.push(edgeGeo);
    for (let eIdx = 0; eIdx < model.edges.length; eIdx++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        emissive: 0x334155,
        emissiveIntensity: 0.35,
        metalness: 0.65,
        roughness: 0.28,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(edgeGeo, mat);
      this.polyGroup.add(mesh);
      this.edgeMeshes.push(mesh);
      this.edgeMats.push(mat);
      this.modelDisposables.push(mat);
    }

    // Vertices
    const vertGeo = new THREE.SphereGeometry(0.115, 18, 18);
    this.modelDisposables.push(vertGeo);
    for (let vIdx = 0; vIdx < model.v0; vIdx++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xb45309,
        emissiveIntensity: 0.6,
        metalness: 0.45,
        roughness: 0.25,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(vertGeo, mat);
      this.polyGroup.add(mesh);
      this.vertexMeshes.push(mesh);
      this.vertexMats.push(mat);
      this.modelDisposables.push(mat);
    }
  }

  public setCameraPreset(preset: PolyhedronCameraPreset): void {
    if (preset === 'front') {
      this.activeCameraGoal = {
        position: [0.0, 4.6, 22.4],
        target: [0.0, 4.2, 0],
      };
    } else if (preset === 'angled') {
      this.activeCameraGoal = {
        position: [-8.2, 8.2, 18.8],
        target: [0.0, 4.1, 0.3],
      };
    } else {
      this.activeCameraGoal = {
        position: [-4.6, 5.4, 10.6],
        target: [L_CENTER_X, BOARD_Y, BOARD_Z + 1.2],
      };
    }
  }

  public update(state: PolyhedronFrameState, dt: number): PolyhedronProjectedLabel[] {
    if (this.activeKind !== state.kind) {
      this.rebuildModelMeshes(state.kind);
    }
    const model = state.model;

    // 1. Compute morphed vertex world positions (3D polyhedron -> 2D planar graph)
    const cosY = Math.cos(state.spinAngleY);
    const sinY = Math.sin(state.spinAngleY);
    const cosX = Math.cos(state.spinAngleX);
    const sinX = Math.sin(state.spinAngleX);

    for (let i = 0; i < model.v0; i++) {
      const [vx, vy, vz] = model.vertices3D[i];
      // Rotate around Y then X
      const rx1 = vx * cosY + vz * sinY;
      const rz1 = -vx * sinY + vz * cosY;
      const ry2 = vy * cosX - rz1 * sinX;
      const rz2 = vy * sinX + rz1 * cosX;

      const x3 = L_CENTER_X + rx1 * POLY_3D_SCALE;
      const y3 = BOARD_Y + ry2 * POLY_3D_SCALE;
      const z3 = BOARD_Z + POLY_3D_Z + rz2 * POLY_3D_SCALE;

      const x2 = L_CENTER_X + model.vertices2D[i][0] * POLY_2D_SCALE;
      const y2 = BOARD_Y + model.vertices2D[i][1] * POLY_2D_SCALE;
      const z2 = BOARD_Z + 0.1;

      this.worldVerts[i].set(
        THREE.MathUtils.lerp(x3, x2, state.flattenT),
        THREE.MathUtils.lerp(y3, y2, state.flattenT),
        THREE.MathUtils.lerp(z3, z2, state.flattenT),
      );
    }

    // 2. Update vertices
    for (let i = 0; i < model.v0; i++) {
      const alpha = state.vertexAlpha[i];
      const mesh = this.vertexMeshes[i];
      const mat = this.vertexMats[i];
      mesh.visible = alpha > 0.02;
      if (!mesh.visible) continue;

      mesh.position.copy(this.worldVerts[i]);
      const isHL = i === state.highlightVertexId;
      const isFinalLone = state.stage === 'minimal' && alpha > 0.5;
      const sc = isHL ? 1.55 * alpha : isFinalLone ? 1.65 : alpha;
      mesh.scale.setScalar(Math.max(0.01, sc));

      mat.opacity = alpha;
      if (isHL) {
        mat.color.setHex(0xef4444);
        mat.emissive.setHex(0xdc2626);
        mat.emissiveIntensity = 1.25;
      } else {
        mat.color.setHex(0xfbbf24);
        mat.emissive.setHex(0xb45309);
        mat.emissiveIntensity = isFinalLone ? 1.15 : 0.6;
      }
    }

    // 3. Update edges
    for (let eIdx = 0; eIdx < model.edges.length; eIdx++) {
      const alpha = state.edgeAlpha[eIdx];
      const mesh = this.edgeMeshes[eIdx];
      const mat = this.edgeMats[eIdx];
      mesh.visible = alpha > 0.02;
      if (!mesh.visible) continue;

      const ed = model.edges[eIdx];
      _vA.copy(this.worldVerts[ed.u]);
      _vB.copy(this.worldVerts[ed.v]);
      _mid.addVectors(_vA, _vB).multiplyScalar(0.5);
      _dir.subVectors(_vB, _vA);
      const len = Math.max(0.001, _dir.length());
      _dir.divideScalar(len);

      mesh.position.copy(_mid);
      mesh.quaternion.setFromUnitVectors(_up, _dir);
      const isHL = eIdx === state.highlightEdgeId;
      const thick = (isHL ? 1.85 : 1.0) * (0.4 + 0.6 * alpha);
      mesh.scale.set(thick, len, thick);

      mat.opacity = alpha;
      if (isHL) {
        mat.color.setHex(0xef4444);
        mat.emissive.setHex(0xdc2626);
        mat.emissiveIntensity = 1.3;
      } else {
        mat.color.setHex(0xe2e8f0);
        mat.emissive.setHex(0x334155);
        mat.emissiveIntensity = 0.35;
      }
    }

    // 4. Update polygonal faces
    for (let fIdx = 0; fIdx < model.faces.length; fIdx++) {
      const alpha = state.faceAlpha[fIdx];
      const mesh = this.faceMeshes[fIdx];
      const mat = this.faceMats[fIdx];
      mesh.visible = alpha > 0.01;
      if (!mesh.visible) continue;

      const vs = model.faces[fIdx].vertices;
      const geo = this.faceGeos[fIdx];
      const posAttr = geo.attributes.position as THREE.BufferAttribute;
      const p0 = this.worldVerts[vs[0]];
      let writeIdx = 0;
      for (let t = 1; t < vs.length - 1; t++) {
        const p1 = this.worldVerts[vs[t]];
        const p2 = this.worldVerts[vs[t + 1]];
        posAttr.setXYZ(writeIdx++, p0.x, p0.y, p0.z);
        posAttr.setXYZ(writeIdx++, p1.x, p1.y, p1.z);
        posAttr.setXYZ(writeIdx++, p2.x, p2.y, p2.z);
      }
      posAttr.needsUpdate = true;
      geo.computeVertexNormals();

      const baseOpacity = fIdx === 0 ? 0.42 : 0.28;
      mat.opacity = baseOpacity * alpha;
    }

    // 5. Update Right Panel 3D Bars & Invariant Trajectory Chart
    const maxY = Math.max(model.e0, model.v0) + 2;
    const plotH = PLOT_Y1 - PLOT_Y0;
    const valToY = (v: number) => PLOT_Y0 + (v / maxY) * plotH;

    const placeBar = (mesh: THREE.Mesh, slotFrac: number, val: number) => {
      const bx = BAR_ZONE_X0 + slotFrac * BAR_ZONE_W;
      const h = Math.max(0.05, (val / maxY) * plotH);
      mesh.position.set(bx, PLOT_Y0, BOARD_Z + 0.09);
      mesh.scale.set(1, h, 1);
    };
    placeBar(this.barV, 0.08, state.currentV);
    placeBar(this.barE, 0.36, state.currentE);
    placeBar(this.barF, 0.64, state.currentF);
    placeBar(this.barChi, 0.92, state.currentChi);

    const nSteps = model.steps.length;
    const shownCount = Math.min(nSteps, state.completedSteps) + 1;
    const stepToX = (k: number) =>
      CHART_X0 + (k / Math.max(1, nSteps)) * (CHART_X1 - CHART_X0);

    const vAttr = this.lineVGeo.attributes.position as THREE.BufferAttribute;
    const eAttr = this.lineEGeo.attributes.position as THREE.BufferAttribute;
    const fAttr = this.lineFGeo.attributes.position as THREE.BufferAttribute;
    const cAttr = this.lineChiGeo.attributes.position as THREE.BufferAttribute;

    for (let k = 0; k < shownCount; k++) {
      const vVal = k === 0 ? model.v0 : model.steps[k - 1].vAfter;
      const eVal = k === 0 ? model.e0 : model.steps[k - 1].eAfter;
      const fVal = k === 0 ? model.f0 : model.steps[k - 1].fAfter;
      const chiVal = vVal - eVal + fVal;
      const wx = stepToX(k);
      vAttr.setXYZ(k, wx, valToY(vVal), BOARD_Z + 0.09);
      eAttr.setXYZ(k, wx, valToY(eVal), BOARD_Z + 0.1);
      fAttr.setXYZ(k, wx, valToY(fVal), BOARD_Z + 0.11);
      cAttr.setXYZ(k, wx, valToY(chiVal), BOARD_Z + 0.13);
    }
    vAttr.needsUpdate = true;
    eAttr.needsUpdate = true;
    fAttr.needsUpdate = true;
    cAttr.needsUpdate = true;
    this.lineVGeo.setDrawRange(0, shownCount);
    this.lineEGeo.setDrawRange(0, shownCount);
    this.lineFGeo.setDrawRange(0, shownCount);
    this.lineChiGeo.setDrawRange(0, shownCount);

    // 6. Smooth Camera Damping
    if (this.activeCameraGoal) {
      const lambda = 6.5;
      const gPos = this.activeCameraGoal.position;
      const gTgt = this.activeCameraGoal.target;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, gPos[0], lambda, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, gPos[1], lambda, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, gPos[2], lambda, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, gTgt[0], lambda, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, gTgt[1], lambda, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, gTgt[2], lambda, dt);
      const dist =
        Math.abs(this.camera.position.x - gPos[0]) +
        Math.abs(this.camera.position.y - gPos[1]) +
        Math.abs(this.camera.position.z - gPos[2]);
      if (dist < 0.04) this.activeCameraGoal = null;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    // 7. Project 3D Labels
    const width = this.container.clientWidth || 1;
    const height = this.container.clientHeight || 1;
    const projectPt = (
      id: PolyhedronProjectedLabel['id'],
      wx: number,
      wy: number,
      wz: number,
      opacity: number,
    ): PolyhedronProjectedLabel => {
      _vec3.set(wx, wy, wz);
      _vec3.project(this.camera);
      return {
        id,
        x: ((_vec3.x + 1) * 0.5) * width,
        y: ((-_vec3.y + 1) * 0.5) * height,
        visible: opacity > 0.05 && _vec3.z < 1,
        opacity,
      };
    };

    // F0 centroid
    const f0Verts = model.faces[0].vertices;
    let f0x = 0;
    let f0y = 0;
    let f0z = 0;
    for (const vi of f0Verts) {
      f0x += this.worldVerts[vi].x;
      f0y += this.worldVerts[vi].y;
      f0z += this.worldVerts[vi].z;
    }
    f0x /= f0Verts.length;
    f0y /= f0Verts.length;
    f0z /= f0Verts.length;

    // Lone remaining vertex for Stage 4
    let lonePos = this.worldVerts[0];
    for (let i = 0; i < model.v0; i++) {
      if (state.vertexAlpha[i] > 0.5) {
        lonePos = this.worldVerts[i];
        break;
      }
    }

    const lastStepX = stepToX(Math.min(nSteps, state.completedSteps));

    return [
      projectPt('f0Lbl', f0x, f0y + 0.2, f0z + 0.2, state.stage === 'intro-3d' || state.stage === 'puncture' ? Math.max(0.25, state.punctureAlpha) : 0),
      projectPt('minLbl', lonePos.x, lonePos.y + 0.55, lonePos.z + 0.2, state.stage === 'minimal' ? state.conclusionAlpha : 0),
      projectPt('barV', BAR_ZONE_X0 + 0.08 * BAR_ZONE_W, valToY(state.currentV) + 0.32, BOARD_Z + 0.14, 1),
      projectPt('barE', BAR_ZONE_X0 + 0.36 * BAR_ZONE_W, valToY(state.currentE) + 0.32, BOARD_Z + 0.14, 1),
      projectPt('barF', BAR_ZONE_X0 + 0.64 * BAR_ZONE_W, valToY(state.currentF) + 0.32, BOARD_Z + 0.14, 1),
      projectPt('barChi', BAR_ZONE_X0 + 0.92 * BAR_ZONE_W, valToY(state.currentChi) + 0.32, BOARD_Z + 0.14, 1),
      projectPt('chiLine', Math.min(CHART_X1 - 0.5, lastStepX + 0.15), valToY(2) + 0.32, BOARD_Z + 0.15, 1),
    ];
  }

  public resize(): void {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private handleContextLost = (event: Event) => {
    event.preventDefault();
    this.onContextLostCb?.();
  };

  private handleContextRestored = () => {
    this.onContextRestoredCb?.();
  };

  public dispose(): void {
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.controls.dispose();
    this.modelDisposables.forEach((d) => d.dispose());
    this.staticDisposables.forEach((d) => d.dispose());
    if (this.rightBoardTex) this.rightBoardTex.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
