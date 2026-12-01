import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { WAVE_LENGTH, WaveFrameState } from '../physics/waveProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type WaveCameraPreset = 'front' | 'angled' | 'string';

export interface WaveProjectedLabel {
  id: 'xLeft' | 'xRight' | 'uTotal' | 'uRight' | 'uLeft' | 'timeAxis';
  x: number;
  y: number;
  visible: boolean;
  opacity: number;
}

const _vec3 = new THREE.Vector3();
const _dummy = new THREE.Object3D();

const BOARD_W = 13.6;
const TOP_H = 3.35;
const TOP_Y = 5.95;
const BOT_H = 3.0;
const BOT_Y = 2.35;
const BOARD_Z = 0;

const PLOT_W = 12.2;
const PLOT_X0 = -PLOT_W * 0.5;
const PLOT_X1 = PLOT_W * 0.5;

const WAVE_AMP_SCALE = 1.18;
const HEAT_H = 2.25;
const HEAT_Y0 = BOT_Y - HEAT_H * 0.5 - 0.12;
const HEAT_Y1 = HEAT_Y0 + HEAT_H;

const HEAT_NY = 140;
const NX = 201;

function createTopBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1360;
  const h = 335;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.2;
    for (let i = 1; i < 10; i++) {
      const px = w * 0.051 + (i / 10) * (w * 0.898);
      ctx.beginPath();
      ctx.moveTo(px, 38);
      ctx.lineTo(px, h - 24);
      ctx.stroke();
    }
    for (let j = 1; j <= 4; j++) {
      const py = 42 + (j / 5) * (h - 68);
      ctx.beginPath();
      ctx.moveTo(w * 0.051, py);
      ctx.lineTo(w * 0.949, py);
      ctx.stroke();
    }

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      'Khung trên: Tách sóng d’Alembert u(x,t) = ½f(x−ct) + ½f(x+ct) & Phản xạ lật pha 180°',
      28,
      30,
    );
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createBottomBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1360;
  const h = 300;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      'Khung dưới: Biểu đồ Không - Thời gian u(x,t) & Đường đặc trưng chữ X (x ± ct = const)',
      28,
      30,
    );

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 17px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    for (let k = 0; k <= 10; k += 2) {
      const px = w * 0.051 + (k / 10) * (w * 0.898);
      ctx.fillText(`x=${k}`, px, h - 10);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createArrowMesh(colorHex: number): THREE.Group {
  const grp = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.55,
    roughness: 0.3,
    metalness: 0.4,
  });
  const shaftGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.42, 10);
  shaftGeo.rotateZ(-Math.PI * 0.5);
  const shaft = new THREE.Mesh(shaftGeo, mat);
  shaft.position.x = -0.21;

  const headGeo = new THREE.ConeGeometry(0.072, 0.2, 12);
  headGeo.rotateZ(-Math.PI * 0.5);
  const head = new THREE.Mesh(headGeo, mat);
  head.position.x = 0.08;

  grp.add(shaft, head);
  return grp;
}

function sampleDivergingColor(u: number): [number, number, number] {
  const v = Math.max(-1, Math.min(1, u));
  if (v >= 0) {
    // Deep slate (#0b1120) -> Cyan (#06b6d4) -> Sky White (#e0f2fe)
    if (v < 0.55) {
      const s = v / 0.55;
      return [
        Math.round(11 + (6 - 11) * s),
        Math.round(17 + (182 - 17) * s),
        Math.round(32 + (212 - 32) * s),
      ];
    }
    const s = (v - 0.55) / 0.45;
    return [
      Math.round(6 + (224 - 6) * s),
      Math.round(182 + (242 - 182) * s),
      Math.round(212 + (254 - 212) * s),
    ];
  }
  // Negative: Deep slate (#0b1120) -> Rose (#e11d48) -> Light Coral (#fecdd3)
  const av = -v;
  if (av < 0.55) {
    const s = av / 0.55;
    return [
      Math.round(11 + (225 - 11) * s),
      Math.round(17 + (29 - 17) * s),
      Math.round(32 + (72 - 32) * s),
    ];
  }
  const s = (av - 0.55) / 0.45;
  return [
    Math.round(225 + (254 - 225) * s),
    Math.round(29 + (205 - 29) * s),
    Math.round(72 + (211 - 72) * s),
  ];
}

export class WaveBenchScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private readonly container: HTMLElement;
  private readonly envTexture: THREE.Texture;
  private readonly staticDisposables: Array<{ dispose: () => void }> = [];

  private readonly totalLineGeo: THREE.BufferGeometry;
  private readonly ribbonGeo: THREE.BufferGeometry;
  private readonly rightLineGeo: THREE.BufferGeometry;
  private readonly leftLineGeo: THREE.BufferGeometry;
  private readonly rightLine: THREE.Line;
  private readonly leftLine: THREE.Line;
  private readonly rightArrow: THREE.Group;
  private readonly leftArrow: THREE.Group;
  private readonly beadMesh: THREE.InstancedMesh;

  private readonly heatPixels: Uint8Array;
  private readonly heatTexture: THREE.DataTexture;
  private readonly cursorLineGeo: THREE.BufferGeometry;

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
    this.camera.position.set(0.0, 4.3, 17.6);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.0, 4.1, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 38;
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
    keyLight.position.set(8, 18, 16);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 50;
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.0);
    rimLight.position.set(-12, 11, -12);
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
    const topTex = createTopBoardTexture(maxAniso);
    const botTex = createBottomBoardTexture(maxAniso);
    this.staticDisposables.push(brushedMap, shadowTex, topTex, botTex);

    const shadowGeo = new THREE.PlaneGeometry(16.5, 5.8);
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

    const plinthGeo = new THREE.BoxGeometry(15.2, 0.42, 2.2);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x161f30,
      metalness: 0.72,
      roughness: 0.5,
      roughnessMap: brushedMap,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(0, 0.21, BOARD_Z);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.scene.add(plinth);
    this.staticDisposables.push(plinthGeo, plinthMat);

    const buildPanel = (cy: number, w: number, h: number, tex: THREE.CanvasTexture) => {
      const fGeo = new THREE.BoxGeometry(w + 0.45, h + 0.42, 0.22);
      const fMat = new THREE.MeshStandardMaterial({
        color: 0x1b2538,
        metalness: 0.78,
        roughness: 0.36,
      });
      const frame = new THREE.Mesh(fGeo, fMat);
      frame.position.set(0, cy, BOARD_Z - 0.14);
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
      face.position.set(0, cy, BOARD_Z - 0.02);
      this.scene.add(frame, face);
      this.staticDisposables.push(fGeo, fMat, pGeo, pMat);
    };

    buildPanel(TOP_Y, BOARD_W, TOP_H, topTex);
    buildPanel(BOT_Y, BOARD_W, BOT_H, botTex);

    // Composite 3-part Fixed Boundary Clamps at x = 0 and x = L
    const clampBaseGeo = new THREE.BoxGeometry(0.28, 2.6, 0.34);
    const clampBaseMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.78,
      roughness: 0.35,
    });
    const clampCollarGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.28, 16);
    clampCollarGeo.rotateX(Math.PI * 0.5);
    const clampCollarMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.88,
      roughness: 0.22,
    });
    const clampCapGeo = new THREE.SphereGeometry(0.085, 16, 16);
    const clampCapMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.4,
      metalness: 0.4,
      roughness: 0.25,
    });
    this.staticDisposables.push(
      clampBaseGeo,
      clampBaseMat,
      clampCollarGeo,
      clampCollarMat,
      clampCapGeo,
      clampCapMat,
    );

    for (const wx of [PLOT_X0, PLOT_X1]) {
      const clampGrp = new THREE.Group();
      const post = new THREE.Mesh(clampBaseGeo, clampBaseMat);
      post.position.set(0, 0, 0.08);
      const collar = new THREE.Mesh(clampCollarGeo, clampCollarMat);
      collar.position.set(0, 0, 0.14);
      const cap = new THREE.Mesh(clampCapGeo, clampCapMat);
      cap.position.set(0, 0, 0.28);
      clampGrp.add(post, collar, cap);
      clampGrp.position.set(wx, TOP_Y - 0.12, BOARD_Z);
      this.scene.add(clampGrp);
    }

    // Equilibrium string line (y = TOP_Y - 0.12)
    const eqGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(PLOT_X0, TOP_Y - 0.12, BOARD_Z + 0.04),
      new THREE.Vector3(PLOT_X1, TOP_Y - 0.12, BOARD_Z + 0.04),
    ]);
    const eqMat = new THREE.LineBasicMaterial({ color: 0x475569 });
    this.scene.add(new THREE.Line(eqGeo, eqMat));
    this.staticDisposables.push(eqGeo, eqMat);

    // Translucent ribbon under total wave
    this.ribbonGeo = new THREE.BufferGeometry();
    this.ribbonGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(NX * 2 * 3), 3),
    );
    const ribbonIndices: number[] = [];
    for (let i = 0; i < NX - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      ribbonIndices.push(a, b, c, b, d, c);
    }
    this.ribbonGeo.setIndex(ribbonIndices);
    const ribbonMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ribbonMesh = new THREE.Mesh(this.ribbonGeo, ribbonMat);
    ribbonMesh.frustumCulled = false;
    this.scene.add(ribbonMesh);
    this.staticDisposables.push(this.ribbonGeo, ribbonMat);

    // Total Wave Line (bright cyan-white)
    this.totalLineGeo = new THREE.BufferGeometry();
    this.totalLineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NX * 3), 3));
    const totalMat = new THREE.LineBasicMaterial({ color: 0x67e8f9 });
    const totalLine = new THREE.Line(this.totalLineGeo, totalMat);
    totalLine.frustumCulled = false;
    this.scene.add(totalLine);
    this.staticDisposables.push(this.totalLineGeo, totalMat);

    // String particle beads along u(x,t) showing purely vertical oscillation
    const beadGeo = new THREE.SphereGeometry(0.036, 10, 10);
    const beadMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.35,
    });
    this.beadMesh = new THREE.InstancedMesh(beadGeo, beadMat, 51);
    this.beadMesh.frustumCulled = false;
    this.scene.add(this.beadMesh);
    this.staticDisposables.push(beadGeo, beadMat);

    // Right-traveling d'Alembert component (orange)
    this.rightLineGeo = new THREE.BufferGeometry();
    this.rightLineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NX * 3), 3));
    const rightMat = new THREE.LineBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.92 });
    this.rightLine = new THREE.Line(this.rightLineGeo, rightMat);
    this.rightLine.frustumCulled = false;
    this.scene.add(this.rightLine);
    this.staticDisposables.push(this.rightLineGeo, rightMat);

    // Left-traveling d'Alembert component (pink)
    this.leftLineGeo = new THREE.BufferGeometry();
    this.leftLineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NX * 3), 3));
    const leftMat = new THREE.LineBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.92 });
    this.leftLine = new THREE.Line(this.leftLineGeo, leftMat);
    this.leftLine.frustumCulled = false;
    this.scene.add(this.leftLine);
    this.staticDisposables.push(this.leftLineGeo, leftMat);

    this.rightArrow = createArrowMesh(0xfb923c);
    this.leftArrow = createArrowMesh(0xf472b6);
    this.scene.add(this.rightArrow, this.leftArrow);
    this.rightArrow.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        this.staticDisposables.push(obj.geometry, obj.material as THREE.Material);
      }
    });
    this.leftArrow.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        this.staticDisposables.push(obj.geometry, obj.material as THREE.Material);
      }
    });

    // Bottom Panel: Real-time Space-Time Heatmap DataTexture
    this.heatPixels = new Uint8Array(NX * HEAT_NY * 4);
    for (let i = 0; i < NX * HEAT_NY; i++) {
      this.heatPixels[i * 4] = 11;
      this.heatPixels[i * 4 + 1] = 17;
      this.heatPixels[i * 4 + 2] = 32;
      this.heatPixels[i * 4 + 3] = 255;
    }
    this.heatTexture = new THREE.DataTexture(this.heatPixels, NX, HEAT_NY, THREE.RGBAFormat);
    this.heatTexture.magFilter = THREE.LinearFilter;
    this.heatTexture.minFilter = THREE.LinearFilter;
    this.heatTexture.colorSpace = THREE.SRGBColorSpace;
    this.heatTexture.needsUpdate = true;
    this.staticDisposables.push(this.heatTexture);

    const heatGeo = new THREE.PlaneGeometry(PLOT_W, HEAT_H);
    const heatMat = new THREE.MeshBasicMaterial({ map: this.heatTexture });
    const heatMesh = new THREE.Mesh(heatGeo, heatMat);
    heatMesh.position.set(0, HEAT_Y0 + HEAT_H * 0.5, BOARD_Z + 0.03);
    this.scene.add(heatMesh);
    this.staticDisposables.push(heatGeo, heatMat);

    // Characteristic X & reflection guide lines on Space-Time diagram
    const charMat = new THREE.LineBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.35,
    });
    for (const sign of [1, -1]) {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 120; k++) {
        const tau = k / 120; // 0..1 across T_max = 2L/c
        // Reflected triangle wave of x_char(t) = fold(0.5L + sign * 2L * tau)
        const raw = 0.5 * WAVE_LENGTH + sign * 2.0 * WAVE_LENGTH * tau;
        const period = 2 * WAVE_LENGTH;
        let mod = raw % period;
        if (mod < 0) mod += period;
        const xVal = mod <= WAVE_LENGTH ? mod : period - mod;
        const wx = PLOT_X0 + (xVal / WAVE_LENGTH) * PLOT_W;
        const wy = HEAT_Y0 + tau * HEAT_H;
        pts.push(new THREE.Vector3(wx, wy, BOARD_Z + 0.06));
      }
      const cGeo = new THREE.BufferGeometry().setFromPoints(pts);
      this.scene.add(new THREE.Line(cGeo, charMat));
      this.staticDisposables.push(cGeo);
    }
    this.staticDisposables.push(charMat);

    // Active time cursor on heatmap
    this.cursorLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(PLOT_X0, HEAT_Y0, BOARD_Z + 0.08),
      new THREE.Vector3(PLOT_X1, HEAT_Y0, BOARD_Z + 0.08),
    ]);
    const cursorMat = new THREE.LineBasicMaterial({ color: 0xfde047 });
    this.scene.add(new THREE.Line(this.cursorLineGeo, cursorMat));
    this.staticDisposables.push(this.cursorLineGeo, cursorMat);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setCameraPreset(preset: WaveCameraPreset): void {
    if (preset === 'front') {
      this.activeCameraGoal = {
        position: [0.0, 4.3, 17.6],
        target: [0.0, 4.1, 0],
      };
    } else if (preset === 'angled') {
      this.activeCameraGoal = {
        position: [-6.8, 6.9, 15.2],
        target: [0.0, 4.0, 0.2],
      };
    } else {
      this.activeCameraGoal = {
        position: [0.0, 5.9, 10.6],
        target: [0.0, TOP_Y - 0.1, 0.1],
      };
    }
  }

  public update(state: WaveFrameState, dt: number): WaveProjectedLabel[] {
    const baseWaveY = TOP_Y - 0.12;
    const L = state.simData.L;
    const xToW = (x: number) => PLOT_X0 + (x / L) * PLOT_W;

    const totalAttr = this.totalLineGeo.attributes.position as THREE.BufferAttribute;
    const ribbonAttr = this.ribbonGeo.attributes.position as THREE.BufferAttribute;
    const rightAttr = this.rightLineGeo.attributes.position as THREE.BufferAttribute;
    const leftAttr = this.leftLineGeo.attributes.position as THREE.BufferAttribute;

    let maxRAbs = -1;
    let maxRIdx = Math.floor(NX / 2);
    let maxLAbs = -1;
    let maxLIdx = Math.floor(NX / 2);

    for (let i = 0; i < NX; i++) {
      const wx = xToW(state.xs[i]);
      const wyTotal = baseWaveY + state.uFdm[i] * WAVE_AMP_SCALE;
      const wyR = baseWaveY + state.uRight[i] * WAVE_AMP_SCALE;
      const wyL = baseWaveY + state.uLeft[i] * WAVE_AMP_SCALE;

      totalAttr.setXYZ(i, wx, wyTotal, BOARD_Z + 0.14);
      ribbonAttr.setXYZ(i * 2, wx, baseWaveY, BOARD_Z + 0.05);
      ribbonAttr.setXYZ(i * 2 + 1, wx, wyTotal, BOARD_Z + 0.05);
      rightAttr.setXYZ(i, wx, wyR, BOARD_Z + 0.1);
      leftAttr.setXYZ(i, wx, wyL, BOARD_Z + 0.11);

      if (Math.abs(state.uRight[i]) > maxRAbs) {
        maxRAbs = Math.abs(state.uRight[i]);
        maxRIdx = i;
      }
      if (Math.abs(state.uLeft[i]) > maxLAbs) {
        maxLAbs = Math.abs(state.uLeft[i]);
        maxLIdx = i;
      }
    }
    totalAttr.needsUpdate = true;
    ribbonAttr.needsUpdate = true;
    rightAttr.needsUpdate = true;
    leftAttr.needsUpdate = true;

    // Update 51 beaded nodes along u(x,t)
    for (let b = 0; b < 51; b++) {
      const i = b * 4;
      const wx = xToW(state.xs[i]);
      const wy = baseWaveY + state.uFdm[i] * WAVE_AMP_SCALE;
      _dummy.position.set(wx, wy, BOARD_Z + 0.15);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      this.beadMesh.setMatrixAt(b, _dummy.matrix);
    }
    this.beadMesh.instanceMatrix.needsUpdate = true;

    // Show/hide and position d'Alembert component lines & directional arrows
    const showComp = state.showComponents;
    this.rightLine.visible = showComp;
    this.leftLine.visible = showComp;
    this.rightArrow.visible = showComp && state.time > 0.08;
    this.leftArrow.visible = showComp && state.time > 0.08;

    const rSign = Math.floor((state.c * state.time) / L) % 2 === 0 ? 1 : -1;
    const lSign = Math.floor((state.c * state.time) / L) % 2 === 0 ? -1 : 1;

    const rPeakY = baseWaveY + state.uRight[maxRIdx] * WAVE_AMP_SCALE;
    const lPeakY = baseWaveY + state.uLeft[maxLIdx] * WAVE_AMP_SCALE;
    const rOff = state.uRight[maxRIdx] >= 0 ? 0.22 : -0.22;
    const lOff = state.uLeft[maxLIdx] >= 0 ? 0.22 : -0.22;

    this.rightArrow.position.set(xToW(state.xs[maxRIdx]), rPeakY + rOff, BOARD_Z + 0.16);
    this.rightArrow.rotation.z = rSign > 0 ? 0 : Math.PI;

    this.leftArrow.position.set(xToW(state.xs[maxLIdx]), lPeakY + lOff, BOARD_Z + 0.16);
    this.leftArrow.rotation.z = lSign > 0 ? 0 : Math.PI;

    // Update Space-Time Heatmap texture up to current t / tMax
    const tFrac = Math.min(1, state.time / state.tMax);
    const activeRows = Math.max(1, Math.min(HEAT_NY, Math.round(tFrac * HEAT_NY)));
    const sim = state.simData;

    for (let row = 0; row < HEAT_NY; row++) {
      const rowOffset = row * NX * 4;
      if (row < activeRows) {
        const simTIdx = Math.min(sim.nt - 1, Math.round((row / Math.max(1, HEAT_NY - 1)) * (sim.nt - 1)));
        const simBase = simTIdx * NX;
        for (let col = 0; col < NX; col++) {
          const [r, g, b] = sampleDivergingColor(sim.uFdmHistory[simBase + col]);
          const pIdx = rowOffset + col * 4;
          this.heatPixels[pIdx] = r;
          this.heatPixels[pIdx + 1] = g;
          this.heatPixels[pIdx + 2] = b;
          this.heatPixels[pIdx + 3] = 255;
        }
      } else {
        for (let col = 0; col < NX; col++) {
          const pIdx = rowOffset + col * 4;
          this.heatPixels[pIdx] = 11;
          this.heatPixels[pIdx + 1] = 17;
          this.heatPixels[pIdx + 2] = 32;
          this.heatPixels[pIdx + 3] = 255;
        }
      }
    }
    this.heatTexture.needsUpdate = true;

    // Update horizontal yellow time cursor
    const cursorAttr = this.cursorLineGeo.attributes.position as THREE.BufferAttribute;
    const cy = HEAT_Y0 + tFrac * HEAT_H;
    cursorAttr.setXYZ(0, PLOT_X0, cy, BOARD_Z + 0.08);
    cursorAttr.setXYZ(1, PLOT_X1, cy, BOARD_Z + 0.08);
    cursorAttr.needsUpdate = true;

    // Damped Camera Transitions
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

    const width = this.container.clientWidth || 1;
    const height = this.container.clientHeight || 1;
    const projectPt = (
      id: WaveProjectedLabel['id'],
      wx: number,
      wy: number,
      wz: number,
      opacity: number,
    ): WaveProjectedLabel => {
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

    return [
      projectPt('xLeft', PLOT_X0, baseWaveY - 1.38, BOARD_Z + 0.16, 1),
      projectPt('xRight', PLOT_X1, baseWaveY - 1.38, BOARD_Z + 0.16, 1),
      projectPt('uTotal', 0, baseWaveY + state.uFdm[Math.floor(NX / 2)] * WAVE_AMP_SCALE + 0.32, BOARD_Z + 0.18, 1),
      projectPt(
        'uRight',
        xToW(state.xs[maxRIdx]),
        rPeakY + (rOff > 0 ? 0.44 : -0.44),
        BOARD_Z + 0.18,
        showComp && state.time > 0.25 ? 1 : 0,
      ),
      projectPt(
        'uLeft',
        xToW(state.xs[maxLIdx]),
        lPeakY + (lOff > 0 ? 0.44 : -0.44),
        BOARD_Z + 0.18,
        showComp && state.time > 0.25 ? 1 : 0,
      ),
      projectPt('timeAxis', PLOT_X0 - 0.45, HEAT_Y0 + HEAT_H * 0.5, BOARD_Z + 0.15, 1),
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
    this.staticDisposables.forEach((d) => d.dispose());
    this.envTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
