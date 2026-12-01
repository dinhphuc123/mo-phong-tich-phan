import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  GaltonDataset,
  GaussianFrameState,
  normalPdf,
} from '../physics/gaussianProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type GaussianCameraPreset = 'front' | 'angled' | 'galton';

export interface GaussianProjectedLabel {
  id: 'galtonMu' | 'galtonFit' | 'sig1' | 'sig2' | 'sig3';
  x: number;
  y: number;
  visible: boolean;
  opacity: number;
}

const _vec3 = new THREE.Vector3();
const _dummy = new THREE.Object3D();

const L_CENTER_X = -5.3;
const L_WIDTH = 7.8;
const L_HEIGHT = 7.2;
const BOARD_Y = 4.4;
const BOARD_Z = 0;

const R_CENTER_X = 5.2;
const R_WIDTH = 8.8;
const R_HEIGHT = 7.0;

// Galton vertical layout in world Y
const GALTON_Y_BOTTOM = BOARD_Y - L_HEIGHT * 0.44; // ~1.23
const GALTON_Y_BIN_TOP = BOARD_Y - L_HEIGHT * 0.01; // ~4.33
const GALTON_Y_PEGS_BOT = BOARD_Y + L_HEIGHT * 0.05; // ~4.76
const GALTON_Y_PEGS_TOP = BOARD_Y + L_HEIGHT * 0.42; // ~7.42
const COLS_PER_BIN = 5;
const BALL_DY = 0.054;

// Right CLT plot bounds in world coords
const CLT_X0 = R_CENTER_X - R_WIDTH * 0.44;
const CLT_X1 = R_CENTER_X + R_WIDTH * 0.44;
const CLT_Y0 = BOARD_Y - R_HEIGHT * 0.36;
const CLT_Y1 = BOARD_Y + R_HEIGHT * 0.38;
const CLT_MAX_DENSITY = 0.56;

function createGaltonBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 945;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.4;
    for (let i = 1; i < 10; i++) {
      const py = (i / 10) * h;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
    }

    // Subtle center axis line
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 50);
    ctx.lineTo(w * 0.5, h - 25);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Bảng Galton: Phân phối Nhị thức → Đường cong Gauss', 30, 42);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createCltBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 815;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, w, h);

    const x0 = w * 0.06;
    const x1 = w * 0.94;
    const yBottom = h * 0.86;
    const yTop = h * 0.12;

    const zToPx = (z: number) => x0 + ((z + 3.6) / 7.2) * (x1 - x0);
    const dToPy = (d: number) => yBottom - (d / CLT_MAX_DENSITY) * (yBottom - yTop);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.4;
    for (let d = 0; d <= 0.5; d += 0.1) {
      const py = dToPy(d);
      ctx.beginPath();
      ctx.moveTo(x0, py);
      ctx.lineTo(x1, py);
      ctx.stroke();
    }

    ctx.font = '600 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    const ticks: Array<[number, string]> = [
      [-3, '−3σ'],
      [-2, '−2σ'],
      [-1, '−1σ'],
      [0, 'μ'],
      [1, '+1σ'],
      [2, '+2σ'],
      [3, '+3σ'],
    ];
    for (const [zv, lbl] of ticks) {
      const px = zToPx(zv);
      ctx.strokeStyle = zv === 0 ? '#475569' : '#1e293b';
      ctx.lineWidth = zv === 0 ? 2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(px, yTop);
      ctx.lineTo(px, yBottom);
      ctx.stroke();

      ctx.fillStyle = zv === 0 ? '#fde68a' : '#94a3b8';
      ctx.fillText(lbl, px, yBottom + 28);
    }

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Định lý Giới hạn Trung tâm (CLT) & Quy tắc 68–95–99.7%', 46, 44);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function buildNormalBandGeometry(
  zMin: number,
  zMax: number,
  zToX: (z: number) => number,
  dToY: (d: number) => number,
  zOffset: number,
): THREE.BufferGeometry {
  const segs = 64;
  const verts: number[] = [];
  const yBase = dToY(0);
  for (let i = 0; i < segs; i++) {
    const za = zMin + (i / segs) * (zMax - zMin);
    const zb = zMin + ((i + 1) / segs) * (zMax - zMin);
    const xa = zToX(za);
    const xb = zToX(zb);
    const ya = dToY(normalPdf(za, 0, 1));
    const yb = dToY(normalPdf(zb, 0, 1));

    verts.push(xa, yBase, zOffset, xb, yBase, zOffset, xb, yb, zOffset);
    verts.push(xa, yBase, zOffset, xb, yb, zOffset, xa, ya, zOffset);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  return geo;
}

const GAUSS_LINE_PTS = 160;

export class GaussianBenchScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private readonly container: HTMLElement;
  private readonly envTexture: THREE.Texture;
  private readonly staticDisposables: Array<{ dispose: () => void }> = [];
  private gridDisposables: Array<{ dispose: () => void }> = [];

  private builtRows = -1;
  private readonly pegGroup: THREE.Group;
  private readonly ballMesh: THREE.InstancedMesh;
  private readonly gaussFitGeo: THREE.BufferGeometry;
  private readonly gaussFitLine: THREE.Line;

  // Right CLT meshes
  private readonly cltBarsMesh: THREE.InstancedMesh;
  private readonly band1Mat: THREE.MeshBasicMaterial;
  private readonly band2Mat: THREE.MeshBasicMaterial;
  private readonly band3Mat: THREE.MeshBasicMaterial;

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
    this.camera.position.set(0.0, 4.6, 22.8);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.0, 4.2, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 7;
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

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.0);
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

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const brushedMap = createBrushedMetalRoughnessTexture();
    const shadowTex = createContactShadowTexture();
    const galtonTex = createGaltonBoardTexture(maxAniso);
    const cltTex = createCltBoardTexture(maxAniso);
    this.staticDisposables.push(brushedMap, shadowTex, galtonTex, cltTex);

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

    const plinthGeo = new THREE.BoxGeometry(22.0, 0.44, 2.3);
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

    const buildBoard = (cx: number, w: number, h: number, tex: THREE.CanvasTexture) => {
      const fGeo = new THREE.BoxGeometry(w + 0.5, h + 0.5, 0.22);
      const fMat = new THREE.MeshStandardMaterial({
        color: 0x1b2538,
        metalness: 0.78,
        roughness: 0.36,
      });
      const frame = new THREE.Mesh(fGeo, fMat);
      frame.position.set(cx, BOARD_Y, BOARD_Z - 0.14);
      frame.castShadow = true;
      frame.receiveShadow = true;

      const pGeo = new THREE.PlaneGeometry(w, h);
      const pMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.55,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      const face = new THREE.Mesh(pGeo, pMat);
      face.position.set(cx, BOARD_Y, BOARD_Z - 0.02);
      this.scene.add(frame, face);
      this.staticDisposables.push(fGeo, fMat, pGeo, pMat);
    };

    buildBoard(L_CENTER_X, L_WIDTH, L_HEIGHT, galtonTex);
    buildBoard(R_CENTER_X, R_WIDTH, R_HEIGHT, cltTex);

    // Galton Pegs & Bin Dividers Group
    this.pegGroup = new THREE.Group();
    this.scene.add(this.pegGroup);

    // 1,200 Falling & Stacking Spheres via InstancedMesh
    const ballGeo = new THREE.SphereGeometry(0.036, 10, 10);
    const ballMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xea580c,
      emissiveIntensity: 0.65,
      metalness: 0.5,
      roughness: 0.25,
    });
    this.ballMesh = new THREE.InstancedMesh(ballGeo, ballMat, 1200);
    this.ballMesh.frustumCulled = false;
    this.ballMesh.count = 0;
    this.scene.add(this.ballMesh);
    this.staticDisposables.push(ballGeo, ballMat);

    // Galton Theoretical Gaussian Curve Overlay
    this.gaussFitGeo = new THREE.BufferGeometry();
    this.gaussFitGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(GAUSS_LINE_PTS * 3), 3),
    );
    const gaussFitMat = new THREE.LineBasicMaterial({ color: 0x22d3ee });
    this.gaussFitLine = new THREE.Line(this.gaussFitGeo, gaussFitMat);
    this.gaussFitLine.frustumCulled = false;
    this.scene.add(this.gaussFitLine);
    this.staticDisposables.push(this.gaussFitGeo, gaussFitMat);

    // Right Panel: 3 Empirical Rule Shaded Bands + Standard Normal Line + 36 CLT Bars
    const zToX = (z: number) => CLT_X0 + ((z + 3.6) / 7.2) * (CLT_X1 - CLT_X0);
    const dToY = (d: number) => CLT_Y0 + (d / CLT_MAX_DENSITY) * (CLT_Y1 - CLT_Y0);

    this.band3Mat = new THREE.MeshBasicMaterial({
      color: 0x6366f1,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.band2Mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.band1Mat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const b3Geo = buildNormalBandGeometry(-3, 3, zToX, dToY, BOARD_Z + 0.04);
    const b2Geo = buildNormalBandGeometry(-2, 2, zToX, dToY, BOARD_Z + 0.05);
    const b1Geo = buildNormalBandGeometry(-1, 1, zToX, dToY, BOARD_Z + 0.06);
    const b3Mesh = new THREE.Mesh(b3Geo, this.band3Mat);
    const b2Mesh = new THREE.Mesh(b2Geo, this.band2Mat);
    const b1Mesh = new THREE.Mesh(b1Geo, this.band1Mat);
    this.scene.add(b3Mesh, b2Mesh, b1Mesh);
    this.staticDisposables.push(b3Geo, b2Geo, b1Geo, this.band3Mat, this.band2Mat, this.band1Mat);

    // Standard Normal N(0,1) Red Curve
    const normPts: number[] = [];
    for (let i = 0; i <= 140; i++) {
      const z = -3.6 + (i / 140) * 7.2;
      normPts.push(zToX(z), dToY(normalPdf(z, 0, 1)), BOARD_Z + 0.13);
    }
    const normGeo = new THREE.BufferGeometry();
    normGeo.setAttribute('position', new THREE.Float32BufferAttribute(normPts, 3));
    const normMat = new THREE.LineBasicMaterial({ color: 0xef4444 });
    const normLine = new THREE.Line(normGeo, normMat);
    this.scene.add(normLine);
    this.staticDisposables.push(normGeo, normMat);

    // 36 CLT Histogram Bars
    const barW = ((CLT_X1 - CLT_X0) / 36) * 0.84;
    const barGeo = new THREE.BoxGeometry(barW, 1, 0.08);
    barGeo.translate(0, 0.5, 0);
    const barMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xc2410c,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.78,
      roughness: 0.35,
      metalness: 0.2,
    });
    this.cltBarsMesh = new THREE.InstancedMesh(barGeo, barMat, 36);
    this.cltBarsMesh.frustumCulled = false;
    this.scene.add(this.cltBarsMesh);
    this.staticDisposables.push(barGeo, barMat);

    this.rebuildPegGrid(12);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private getBinPitch(rows: number): number {
    return (L_WIDTH * 0.86) / (rows + 1);
  }

  private rebuildPegGrid(rows: number): void {
    if (this.builtRows === rows) return;
    this.builtRows = rows;

    while (this.pegGroup.children.length > 0) {
      this.pegGroup.remove(this.pegGroup.children[0]);
    }
    this.gridDisposables.forEach((d) => d.dispose());
    this.gridDisposables = [];

    const pitch = this.getBinPitch(rows);
    const totalPegs = (rows * (rows + 1)) / 2;

    // Triangular prism pegs (3-sided cylinder rotated so triangle points forward)
    const pegGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.16, 3);
    pegGeo.rotateX(Math.PI * 0.5);
    pegGeo.rotateZ(Math.PI); // apex pointing up
    const pegMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.75,
      roughness: 0.28,
    });
    const pegInst = new THREE.InstancedMesh(pegGeo, pegMat, totalPegs);
    pegInst.frustumCulled = false;

    let idx = 0;
    for (let r = 0; r < rows; r++) {
      const py =
        GALTON_Y_PEGS_TOP - (r / Math.max(1, rows - 1)) * (GALTON_Y_PEGS_TOP - GALTON_Y_PEGS_BOT);
      for (let j = 0; j <= r; j++) {
        const px = L_CENTER_X + (j - r * 0.5) * pitch;
        _dummy.position.set(px, py, BOARD_Z + 0.08);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        pegInst.setMatrixAt(idx++, _dummy.matrix);
      }
    }
    pegInst.instanceMatrix.needsUpdate = true;
    pegInst.computeBoundingSphere();
    this.pegGroup.add(pegInst);
    this.gridDisposables.push(pegGeo, pegMat);

    // Vertical bin dividers in lower half
    const divH = GALTON_Y_BIN_TOP - GALTON_Y_BOTTOM;
    const divGeo = new THREE.BoxGeometry(0.025, divH, 0.14);
    const divMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.65,
      roughness: 0.35,
    });
    const divInst = new THREE.InstancedMesh(divGeo, divMat, rows + 2);
    divInst.frustumCulled = false;

    for (let k = 0; k <= rows + 1; k++) {
      const vx = L_CENTER_X + (k - rows * 0.5 - 0.5) * pitch;
      _dummy.position.set(vx, GALTON_Y_BOTTOM + divH * 0.5, BOARD_Z + 0.07);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      divInst.setMatrixAt(k, _dummy.matrix);
    }
    divInst.instanceMatrix.needsUpdate = true;
    divInst.computeBoundingSphere();
    this.pegGroup.add(divInst);
    this.gridDisposables.push(divGeo, divMat);
  }

  public setCameraPreset(preset: GaussianCameraPreset): void {
    if (preset === 'front') {
      this.activeCameraGoal = {
        position: [0.0, 4.6, 22.8],
        target: [0.0, 4.2, 0],
      };
    } else if (preset === 'angled') {
      this.activeCameraGoal = {
        position: [-8.5, 8.2, 19.2],
        target: [0.0, 4.1, 0.2],
      };
    } else {
      this.activeCameraGoal = {
        position: [L_CENTER_X + 0.8, 4.7, 11.4],
        target: [L_CENTER_X, BOARD_Y, BOARD_Z + 0.1],
      };
    }
  }

  public update(state: GaussianFrameState, dt: number): GaussianProjectedLabel[] {
    const ds: GaltonDataset = state.dataset;
    if (this.builtRows !== ds.rows) {
      this.rebuildPegGrid(ds.rows);
    }

    const pitch = this.getBinPitch(ds.rows);
    const subColSpacing = (pitch * 0.72) / Math.max(1, COLS_PER_BIN - 1);
    const p = state.progress;

    // 1. Update all released balls in InstancedMesh (balls are sorted by releaseT)
    let visibleCount = 0;
    for (let i = 0; i < ds.balls.length; i++) {
      const b = ds.balls[i];
      if (p < b.releaseT) break;

      const subCol = b.slotInBin % COLS_PER_BIN;
      const subRow = Math.floor(b.slotInBin / COLS_PER_BIN);
      const binCenter = b.binIndex - ds.rows * 0.5;
      const stackX =
        L_CENTER_X + binCenter * pitch + (subCol - (COLS_PER_BIN - 1) * 0.5) * subColSpacing;
      const stackY = GALTON_Y_BOTTOM + 0.04 + subRow * BALL_DY;

      let wx = stackX;
      let wy = stackY;

      if (p < b.landT) {
        const uFall = (p - b.releaseT) / (b.landT - b.releaseT);
        if (uFall <= 0.72) {
          const pegPhase = uFall / 0.72;
          const rowFloat = pegPhase * ds.rows;
          const rIdx = Math.min(ds.rows - 1, Math.floor(rowFloat));
          const rFrac = rowFloat - rIdx;
          const x0 = b.pathX[rIdx];
          const x1 = b.pathX[rIdx + 1];
          wx = L_CENTER_X + (x0 + (x1 - x0) * rFrac) * pitch;
          wy =
            GALTON_Y_PEGS_TOP -
            pegPhase * (GALTON_Y_PEGS_TOP - GALTON_Y_PEGS_BOT) +
            0.09 * Math.sin(rFrac * Math.PI);
        } else {
          const binFrac = (uFall - 0.72) / 0.28;
          const startX = L_CENTER_X + b.pathX[ds.rows] * pitch;
          wx = startX + (stackX - startX) * binFrac;
          wy = GALTON_Y_PEGS_BOT + (stackY - GALTON_Y_PEGS_BOT) * (binFrac * binFrac);
        }
      }

      _dummy.position.set(wx, wy, BOARD_Z + 0.09);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      this.ballMesh.setMatrixAt(visibleCount++, _dummy.matrix);
    }
    this.ballMesh.count = visibleCount;
    this.ballMesh.instanceMatrix.needsUpdate = true;

    // 2. Update Galton Theoretical Gaussian Curve matching stack envelope
    const fitAttr = this.gaussFitGeo.attributes.position as THREE.BufferAttribute;
    const sigma = state.theoreticalStd;
    const effectiveM = Math.max(18, state.landedCount);
    const xSpan = (ds.rows + 1) * 0.5;
    for (let i = 0; i < GAUSS_LINE_PTS; i++) {
      const xOffset = -xSpan + (i / (GAUSS_LINE_PTS - 1)) * (2 * xSpan);
      const pdf = normalPdf(xOffset, 0, sigma);
      const wy = GALTON_Y_BOTTOM + 0.06 + effectiveM * pdf * (BALL_DY / COLS_PER_BIN);
      fitAttr.setXYZ(i, L_CENTER_X + xOffset * pitch, wy, BOARD_Z + 0.14);
    }
    fitAttr.needsUpdate = true;

    // 3. Update Right CLT Histogram Bars & Empirical Rule Band opacities
    const zToX = (z: number) => CLT_X0 + ((z + 3.6) / 7.2) * (CLT_X1 - CLT_X0);
    const dToY = (d: number) => CLT_Y0 + (d / CLT_MAX_DENSITY) * (CLT_Y1 - CLT_Y0);
    const binW = (ds.cltZMax - ds.cltZMin) / ds.cltBins;

    for (let b = 0; b < ds.cltBins; b++) {
      const zCenter = ds.cltZMin + (b + 0.5) * binW;
      const density = Math.min(CLT_MAX_DENSITY * 0.96, state.cltDensities[b]);
      const h = Math.max(0.01, (density / CLT_MAX_DENSITY) * (CLT_Y1 - CLT_Y0));
      _dummy.position.set(zToX(zCenter), CLT_Y0, BOARD_Z + 0.09);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, h, 1);
      _dummy.updateMatrix();
      this.cltBarsMesh.setMatrixAt(b, _dummy.matrix);
    }
    this.cltBarsMesh.instanceMatrix.needsUpdate = true;

    this.band1Mat.opacity = 0.28 * state.sigmaBandsAlpha;
    this.band2Mat.opacity = 0.21 * state.sigmaBandsAlpha;
    this.band3Mat.opacity = 0.15 * state.sigmaBandsAlpha;

    // 4. Damped Camera Transitions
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

    // 5. Project 3D Labels
    const width = this.container.clientWidth || 1;
    const height = this.container.clientHeight || 1;
    const projectPt = (
      id: GaussianProjectedLabel['id'],
      wx: number,
      wy: number,
      wz: number,
      opacity: number,
    ): GaussianProjectedLabel => {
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

    const peakH = GALTON_Y_BOTTOM + 0.06 + effectiveM * normalPdf(0, 0, sigma) * (BALL_DY / COLS_PER_BIN);

    return [
      projectPt('galtonMu', L_CENTER_X, GALTON_Y_BOTTOM - 0.28, BOARD_Z + 0.14, 1),
      projectPt('galtonFit', L_CENTER_X + 1.55, Math.min(GALTON_Y_BIN_TOP, peakH + 0.25), BOARD_Z + 0.15, state.landedCount > 40 ? 1 : 0.35),
      projectPt('sig1', zToX(0), dToY(0.16), BOARD_Z + 0.15, state.sigmaBandsAlpha),
      projectPt('sig2', zToX(1.52), dToY(0.24), BOARD_Z + 0.15, state.sigmaBandsAlpha),
      projectPt('sig3', zToX(2.65), dToY(0.11), BOARD_Z + 0.15, state.sigmaBandsAlpha),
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
    this.gridDisposables.forEach((d) => d.dispose());
    this.staticDisposables.forEach((d) => d.dispose());
    this.envTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
