import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CFD_CX,
  CFD_CY,
  CFD_NX,
  CFD_NY,
  CFD_RADIUS,
  CFD_U0,
  NavierStokesSolver,
  NUM_TRACERS,
  ObstacleKind,
} from '../physics/navierStokesProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type NavierStokesCameraPreset = 'front' | 'angled' | 'wake';

export interface NavierStokesProjectedLabel {
  id: 'vortBoard' | 'velBoard' | 'stagnation' | 'topFlank' | 'wakeVortex';
  x: number;
  y: number;
  visible: boolean;
  opacity: number;
  text?: string;
}

const _vec3 = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

const BOARD_W = 12.6;
const BOARD_H = BOARD_W * (CFD_NY / CFD_NX); // Exact 1:1 grid aspect ratio (~4.4625)
const TOP_Y = 7.75;
const BOT_Y = 2.85;
const BOARD_Z = 0.0;

const CELL_TO_WORLD = BOARD_W / CFD_NX;

function gridToWorldX(gx: number): number {
  return (gx / (CFD_NX - 1) - 0.5) * BOARD_W;
}

function gridToWorldY(gy: number, boardCenterY: number): number {
  return boardCenterY + (gy / (CFD_NY - 1) - 0.5) * BOARD_H;
}

// Precompute 256-entry RGB LUTs for RdBu_r (Vorticity) and Inferno (Speed)
const RDBU_LUT = new Uint8Array(256 * 3);
const INFERNO_LUT = new Uint8Array(256 * 3);

function initColormaps() {
  const rdbuStops: Array<[number, number, number, number]> = [
    [0.0, 5, 48, 97],
    [0.24, 33, 102, 172],
    [0.42, 146, 197, 222],
    [0.5, 241, 245, 249],
    [0.58, 244, 165, 130],
    [0.76, 214, 96, 77],
    [1.0, 153, 0, 26],
  ];

  const infernoStops: Array<[number, number, number, number]> = [
    [0.0, 4, 4, 18],
    [0.22, 66, 10, 104],
    [0.48, 147, 38, 103],
    [0.72, 221, 81, 58],
    [0.88, 251, 159, 58],
    [1.0, 252, 255, 164],
  ];

  const sampleStops = (
    stops: Array<[number, number, number, number]>,
    t: number,
    out: Uint8Array,
    offset: number,
  ) => {
    for (let s = 0; s < stops.length - 1; s++) {
      const a = stops[s];
      const b = stops[s + 1];
      if (t >= a[0] && t <= b[0]) {
        const u = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
        out[offset] = Math.round(a[1] + (b[1] - a[1]) * u);
        out[offset + 1] = Math.round(a[2] + (b[2] - a[2]) * u);
        out[offset + 2] = Math.round(a[3] + (b[3] - a[3]) * u);
        return;
      }
    }
    const last = stops[stops.length - 1];
    out[offset] = last[1];
    out[offset + 1] = last[2];
    out[offset + 2] = last[3];
  };

  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    sampleStops(rdbuStops, t, RDBU_LUT, i * 3);
    sampleStops(infernoStops, t, INFERNO_LUT, i * 3);
  }
}
initColormaps();

function createArrowGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.0, -0.014);
  shape.lineTo(0.16, -0.014);
  shape.lineTo(0.16, -0.042);
  shape.lineTo(0.27, 0.0);
  shape.lineTo(0.16, 0.042);
  shape.lineTo(0.16, 0.014);
  shape.lineTo(0.0, 0.014);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.018,
    bevelEnabled: false,
  });
  geo.translate(-0.08, 0, -0.009);
  return geo;
}

function createAirfoilGeometry(chordWorld: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const nPts = 36;
  const tRatio = 0.17;
  for (let i = 0; i <= nPts; i++) {
    const s = i / nPts;
    const yt =
      5 *
      tRatio *
      chordWorld *
      (0.2969 * Math.sqrt(s) -
        0.126 * s -
        0.3516 * s * s +
        0.2843 * s * s * s -
        0.1015 * s * s * s * s);
    if (i === 0) shape.moveTo(0, 0);
    else shape.lineTo(s * chordWorld, yt);
  }
  for (let i = nPts - 1; i >= 0; i--) {
    const s = i / nPts;
    const yt =
      5 *
      tRatio *
      chordWorld *
      (0.2969 * Math.sqrt(s) -
        0.126 * s -
        0.3516 * s * s +
        0.2843 * s * s * s -
        0.1015 * s * s * s * s);
    shape.lineTo(s * chordWorld, -yt);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  return geo;
}

function createHeaderStripTexture(title: string, accent: string, maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 72;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, h - 4, w, 4);
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 22, h * 0.48);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export class NavierStokesBenchScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private readonly container: HTMLElement;
  private readonly envTexture: THREE.Texture;
  private readonly staticDisposables: Array<{ dispose: () => void }> = [];

  private readonly vortRgba = new Uint8Array(CFD_NX * CFD_NY * 4);
  private readonly velRgba = new Uint8Array(CFD_NX * CFD_NY * 4);
  private readonly vortTex: THREE.DataTexture;
  private readonly velTex: THREE.DataTexture;

  private readonly cylinderGroups: THREE.Group[] = [];
  private readonly airfoilGroups: THREE.Group[] = [];
  private readonly quiverMesh: THREE.InstancedMesh;
  private readonly tracerMesh: THREE.InstancedMesh;
  private readonly qCols = 22;
  private readonly qRows = 8;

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
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b14);
    this.scene.fog = new THREE.FogExp2(0x070b14, 0.0085);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 180);
    this.camera.position.set(0.0, 5.2, 17.8);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.0, 5.15, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 5;
    this.controls.maxDistance = 38;
    this.controls.maxPolarAngle = Math.PI * 0.5;
    this.controls.addEventListener('start', () => {
      this.activeCameraGoal = null;
    });

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x070b14, 0.88);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.9);
    keyLight.position.set(8, 18, 15);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 55;
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 14;
    keyLight.shadow.camera.bottom = -14;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-12, 10, -12);
    this.scene.add(rimLight);

    const floorGeo = new THREE.PlaneGeometry(160, 160);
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
    const topStripTex = createHeaderStripTexture(
      '1. Trường Độ xoáy ω = ∂v/∂x − ∂u/∂y (Con đường xoáy Kármán)',
      '#38bdf8',
      maxAniso,
    );
    const botStripTex = createHeaderStripTexture(
      '2. Độ lớn Vận tốc |u| = √(u² + v²) & Vector dòng chảy (Áp suất ↔ Tốc độ)',
      '#f59e0b',
      maxAniso,
    );
    this.staticDisposables.push(brushedMap, shadowTex, topStripTex, botStripTex);

    // Contact shadow + Studio Plinth
    const shadowGeo = new THREE.PlaneGeometry(16.5, 5.2);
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

    const plinthGeo = new THREE.BoxGeometry(13.8, 0.38, 2.1);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x161f30,
      metalness: 0.75,
      roughness: 0.45,
      roughnessMap: brushedMap,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(0, 0.19, BOARD_Z);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.scene.add(plinth);
    this.staticDisposables.push(plinthGeo, plinthMat);

    // Vertical wind-tunnel gantry pillars
    const pillarGeo = new THREE.BoxGeometry(0.32, 10.35, 0.52);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x1f2b3f,
      metalness: 0.82,
      roughness: 0.34,
    });
    for (const px of [-BOARD_W * 0.5 - 0.34, BOARD_W * 0.5 + 0.34]) {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(px, 5.36, BOARD_Z - 0.16);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      this.scene.add(pillar);
    }
    this.staticDisposables.push(pillarGeo, pillarMat);

    // DataTextures for Vorticity & Velocity Magnitude
    this.vortTex = new THREE.DataTexture(this.vortRgba, CFD_NX, CFD_NY, THREE.RGBAFormat);
    this.vortTex.colorSpace = THREE.SRGBColorSpace;
    this.vortTex.magFilter = THREE.LinearFilter;
    this.vortTex.minFilter = THREE.LinearFilter;
    this.vortTex.generateMipmaps = false;

    this.velTex = new THREE.DataTexture(this.velRgba, CFD_NX, CFD_NY, THREE.RGBAFormat);
    this.velTex.colorSpace = THREE.SRGBColorSpace;
    this.velTex.magFilter = THREE.LinearFilter;
    this.velTex.minFilter = THREE.LinearFilter;
    this.velTex.generateMipmaps = false;

    this.staticDisposables.push(this.vortTex, this.velTex);

    const buildChannelPlate = (
      centerY: number,
      dataTex: THREE.DataTexture,
      headerTex: THREE.CanvasTexture,
    ) => {
      const frameGeo = new THREE.BoxGeometry(BOARD_W + 0.34, BOARD_H + 0.62, 0.22);
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x1a2436,
        metalness: 0.78,
        roughness: 0.38,
      });
      const frame = new THREE.Mesh(frameGeo, frameMat);
      frame.position.set(0, centerY + 0.16, BOARD_Z - 0.14);
      frame.castShadow = true;
      frame.receiveShadow = true;

      const planeGeo = new THREE.PlaneGeometry(BOARD_W, BOARD_H);
      const planeMat = new THREE.MeshBasicMaterial({
        map: dataTex,
        toneMapped: false,
      });
      const plane = new THREE.Mesh(planeGeo, planeMat);
      plane.position.set(0, centerY, BOARD_Z - 0.01);

      const stripGeo = new THREE.PlaneGeometry(BOARD_W, 0.38);
      const stripMat = new THREE.MeshBasicMaterial({
        map: headerTex,
        toneMapped: false,
      });
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.set(0, centerY + BOARD_H * 0.5 + 0.22, BOARD_Z - 0.01);

      this.scene.add(frame, plane, strip);
      this.staticDisposables.push(frameGeo, frameMat, planeGeo, planeMat, stripGeo, stripMat);
    };

    buildChannelPlate(TOP_Y, this.vortTex, topStripTex);
    buildChannelPlate(BOT_Y, this.velTex, botStripTex);

    // Composite 3-part 3D Cylinder & Airfoil Obstacles on both plates
    const rWorld = CFD_RADIUS * CELL_TO_WORLD;
    const cylBodyGeo = new THREE.CylinderGeometry(rWorld, rWorld, 0.28, 40);
    cylBodyGeo.rotateX(Math.PI / 2);
    const cylCapGeo = new THREE.CylinderGeometry(rWorld * 0.76, rWorld * 0.76, 0.31, 32);
    cylCapGeo.rotateX(Math.PI / 2);
    const cylRimGeo = new THREE.TorusGeometry(rWorld, 0.032, 12, 48);

    const obsMetalMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.88,
      roughness: 0.24,
      roughnessMap: brushedMap,
    });
    const obsCoreMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.55,
      roughness: 0.55,
    });
    const obsRimMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      metalness: 0.7,
      roughness: 0.22,
    });

    const chordWorld = 26 * CELL_TO_WORLD;
    const airfoilGeo = createAirfoilGeometry(chordWorld);
    this.staticDisposables.push(
      cylBodyGeo,
      cylCapGeo,
      cylRimGeo,
      obsMetalMat,
      obsCoreMat,
      obsRimMat,
      airfoilGeo,
    );

    const obsX = gridToWorldX(CFD_CX);
    const leX = gridToWorldX(CFD_CX - 8);

    for (const boardY of [TOP_Y, BOT_Y]) {
      const cylGroup = new THREE.Group();
      const body = new THREE.Mesh(cylBodyGeo, obsMetalMat);
      const cap = new THREE.Mesh(cylCapGeo, obsCoreMat);
      const rim = new THREE.Mesh(cylRimGeo, obsRimMat);
      rim.position.z = 0.14;
      cylGroup.add(body, cap, rim);
      cylGroup.position.set(obsX, gridToWorldY(CFD_CY, boardY), BOARD_Z + 0.08);
      this.scene.add(cylGroup);
      this.cylinderGroups.push(cylGroup);

      const wingGroup = new THREE.Group();
      const wingBody = new THREE.Mesh(airfoilGeo, obsMetalMat);
      wingGroup.add(wingBody);
      wingGroup.position.set(leX, gridToWorldY(CFD_CY + 2.5, boardY), BOARD_Z + 0.02);
      wingGroup.rotation.z = -(13 * Math.PI) / 180;
      wingGroup.visible = false;
      this.scene.add(wingGroup);
      this.airfoilGroups.push(wingGroup);
    }

    // InstancedMesh Quiver Arrows on Bottom Board
    const arrowGeo = createArrowGeometry();
    const arrowMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.86,
    });
    this.quiverMesh = new THREE.InstancedMesh(arrowGeo, arrowMat, this.qCols * this.qRows);
    this.quiverMesh.frustumCulled = false;
    this.quiverMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(this.qCols * this.qRows * 3),
      3,
    );
    this.scene.add(this.quiverMesh);
    this.staticDisposables.push(arrowGeo, arrowMat);

    // InstancedMesh Smoke Tracer Dots on Top Board
    const tracerGeo = new THREE.SphereGeometry(0.052, 10, 10);
    const tracerMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    this.tracerMesh = new THREE.InstancedMesh(tracerGeo, tracerMat, NUM_TRACERS);
    this.tracerMesh.frustumCulled = false;
    this.scene.add(this.tracerMesh);
    this.staticDisposables.push(tracerGeo, tracerMat);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setCameraPreset(preset: NavierStokesCameraPreset): void {
    if (preset === 'front') {
      this.activeCameraGoal = {
        position: [0.0, 5.2, 17.8],
        target: [0.0, 5.15, 0],
      };
    } else if (preset === 'angled') {
      this.activeCameraGoal = {
        position: [-7.2, 7.6, 15.6],
        target: [-0.8, 5.0, 0.2],
      };
    } else {
      this.activeCameraGoal = {
        position: [-1.4, 5.3, 9.2],
        target: [-1.6, 5.15, 0.1],
      };
    }
  }

  public update(
    solver: NavierStokesSolver,
    obstacle: ObstacleKind,
    showVectors: boolean,
    showTracers: boolean,
    dt: number,
  ): NavierStokesProjectedLabel[] {
    const isCyl = obstacle === 'cylinder';
    for (let i = 0; i < this.cylinderGroups.length; i++) {
      this.cylinderGroups[i].visible = isCyl;
      this.airfoilGroups[i].visible = !isCyl;
    }

    // 1. Update Vorticity & Velocity DataTextures
    const { nx, ny, solid, vorticity, speed, ux, uy, tracerX, tracerY } = solver;
    const maxVort = 0.026;
    const maxSpd = CFD_U0 * 1.55;

    for (let i = 0; i < nx * ny; i++) {
      const p4 = i * 4;
      if (solid[i] === 1) {
        this.vortRgba[p4] = 24;
        this.vortRgba[p4 + 1] = 34;
        this.vortRgba[p4 + 2] = 52;
        this.vortRgba[p4 + 3] = 255;

        this.velRgba[p4] = 20;
        this.velRgba[p4 + 1] = 28;
        this.velRgba[p4 + 2] = 44;
        this.velRgba[p4 + 3] = 255;
        continue;
      }

      // Vorticity RdBu_r
      const vn = Math.max(0, Math.min(1, 0.5 + (vorticity[i] / maxVort) * 0.5));
      const vIdx = Math.round(vn * 255) * 3;
      this.vortRgba[p4] = RDBU_LUT[vIdx];
      this.vortRgba[p4 + 1] = RDBU_LUT[vIdx + 1];
      this.vortRgba[p4 + 2] = RDBU_LUT[vIdx + 2];
      this.vortRgba[p4 + 3] = 255;

      // Speed Inferno
      const sn = Math.max(0, Math.min(1, speed[i] / maxSpd));
      const sIdx = Math.round(sn * 255) * 3;
      this.velRgba[p4] = INFERNO_LUT[sIdx];
      this.velRgba[p4 + 1] = INFERNO_LUT[sIdx + 1];
      this.velRgba[p4 + 2] = INFERNO_LUT[sIdx + 2];
      this.velRgba[p4 + 3] = 255;
    }

    this.vortTex.needsUpdate = true;
    this.velTex.needsUpdate = true;

    // 2. Update Quiver Arrows on Bottom Board
    this.quiverMesh.visible = showVectors;
    if (showVectors) {
      let qCount = 0;
      for (let r = 0; r < this.qRows; r++) {
        const gy = Math.round(5 + (r / (this.qRows - 1)) * (ny - 10));
        for (let c = 0; c < this.qCols; c++) {
          const gx = Math.round(7 + (c / (this.qCols - 1)) * (nx - 14));
          const idx = gy * nx + gx;
          if (solid[idx] === 1) continue;

          const vx = ux[idx];
          const vy = uy[idx];
          const spd = Math.hypot(vx, vy);
          const ratio = Math.min(1.65, spd / CFD_U0);

          _dummy.position.set(gridToWorldX(gx), gridToWorldY(gy, BOT_Y), BOARD_Z + 0.04);
          _dummy.rotation.set(0, 0, Math.atan2(vy, vx));
          const sc = 0.55 + ratio * 0.95;
          _dummy.scale.set(sc, 0.85, 1);
          _dummy.updateMatrix();
          this.quiverMesh.setMatrixAt(qCount, _dummy.matrix);

          if (ratio < 0.55) _color.setHex(0x38bdf8);
          else if (ratio > 1.15) _color.setHex(0xfef08a);
          else _color.setHex(0xf8fafc);
          this.quiverMesh.setColorAt(qCount, _color);
          qCount++;
        }
      }
      this.quiverMesh.count = qCount;
      this.quiverMesh.instanceMatrix.needsUpdate = true;
      if (this.quiverMesh.instanceColor) this.quiverMesh.instanceColor.needsUpdate = true;
    }

    // 3. Update Smoke Tracers on Top Board
    this.tracerMesh.visible = showTracers;
    if (showTracers) {
      for (let i = 0; i < NUM_TRACERS; i++) {
        _dummy.position.set(
          gridToWorldX(tracerX[i]),
          gridToWorldY(tracerY[i], TOP_Y),
          BOARD_Z + 0.06,
        );
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        this.tracerMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.tracerMesh.instanceMatrix.needsUpdate = true;
    }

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

    const width = this.container.clientWidth || 1;
    const height = this.container.clientHeight || 1;
    const projectPt = (
      id: NavierStokesProjectedLabel['id'],
      wx: number,
      wy: number,
      wz: number,
      opacity: number,
      text?: string,
    ): NavierStokesProjectedLabel => {
      _vec3.set(wx, wy, wz);
      _vec3.project(this.camera);
      return {
        id,
        x: ((_vec3.x + 1) * 0.5) * width,
        y: ((-_vec3.y + 1) * 0.5) * height,
        visible: opacity > 0.05 && _vec3.z < 1,
        opacity,
        text,
      };
    };

    const re = solver.params.reynolds;
    return [
      projectPt(
        'stagnation',
        gridToWorldX(CFD_CX - CFD_RADIUS - 7),
        gridToWorldY(CFD_CY, BOT_Y),
        BOARD_Z + 0.16,
        1,
        'Vùng hãm (p cao, |u|≈0)',
      ),
      projectPt(
        'topFlank',
        gridToWorldX(CFD_CX + 2),
        gridToWorldY(CFD_CY + CFD_RADIUS + 7, BOT_Y),
        BOARD_Z + 0.16,
        1,
        'Tăng tốc hai sườn (p thấp)',
      ),
      projectPt(
        'wakeVortex',
        gridToWorldX(CFD_CX + 62),
        gridToWorldY(CFD_CY + 14, TOP_Y),
        BOARD_Z + 0.16,
        re >= 47 ? 1 : 0.65,
        re >= 47 ? 'Con đường xoáy Kármán (+ω / −ω)' : 'Cặp xoáy tầng đối xứng',
      ),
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
