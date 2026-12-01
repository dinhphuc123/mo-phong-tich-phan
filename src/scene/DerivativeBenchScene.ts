import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DerivativeFrameState } from '../physics/derivativeProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type DerivativeCameraPreset = 'front' | 'angled';

export interface DerivProjectedLabel {
  id: 'P' | 'Q' | 'dx' | 'dy' | 'mDot' | 'fPrime';
  x: number;
  y: number;
  visible: boolean;
  opacity: number;
}

const _vec3 = new THREE.Vector3();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

// Left Board: f(x) = x^2 for x in [-0.3, 4.0], y in [0, 14]
const L_CENTER_X = -5.6;
const L_WIDTH = 9.2;
const L_HEIGHT = 7.2;
const BOARD_Y0 = 0.85;
const BOARD_Z = 0;

// Right Board: m(dx) for dx in [2.6 -> 0], m in [0.4, 9.0]
const R_CENTER_X = 5.6;
const R_WIDTH = 9.2;
const R_HEIGHT = 7.2;

function leftXToWorld(x: number): number {
  const t = (x - -0.3) / (4.0 - -0.3);
  return L_CENTER_X - L_WIDTH * 0.5 + t * L_WIDTH;
}

function leftYToWorld(y: number): number {
  const t = y / 14.0;
  return BOARD_Y0 + t * L_HEIGHT;
}

function rightDxToWorld(dx: number): number {
  // Inverted axis: dx = 2.6 on left -> dx = 0 on right
  const t = (2.6 - dx) / 2.6;
  return R_CENTER_X - R_WIDTH * 0.5 + t * R_WIDTH;
}

function rightSlopeToWorld(m: number): number {
  const t = (m - 0.0) / 8.0;
  return BOARD_Y0 + t * R_HEIGHT;
}

function createLeftGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 1024;
  const height = 768;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#0c1322';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= 4; x++) {
      const px = ((x + 0.3) / 4.3) * width;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
      ctx.stroke();
    }
    for (let y = 0; y <= 14; y += 2) {
      const py = height - (y / 14) * height;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
      ctx.stroke();
    }

    // X=0 and Y=0 axes
    const x0Px = (0.3 / 4.3) * width;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x0Px, 0);
    ctx.lineTo(x0Px, height);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 20px "IBM Plex Mono", monospace';
    for (let x = 0; x <= 4; x++) {
      const px = ((x + 0.3) / 4.3) * width;
      ctx.fillText(String(x), px - 6, height - 14);
    }
    for (let y = 2; y <= 12; y += 2) {
      const py = height - (y / 14) * height;
      ctx.fillText(String(y), x0Px + 8, py + 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createRightGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 1024;
  const height = 768;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#0c1322';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    for (let dx = 0; dx <= 2.5; dx += 0.5) {
      const px = ((2.6 - dx) / 2.6) * width;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
      ctx.stroke();
    }
    for (let m = 0; m <= 8; m += 1) {
      const py = height - (m / 8) * height;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
      ctx.stroke();
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 20px "IBM Plex Mono", monospace';
    for (let dx = 0; dx <= 2.5; dx += 0.5) {
      const px = Math.min(width - 42, Math.max(12, ((2.6 - dx) / 2.6) * width - 16));
      ctx.fillText(dx.toFixed(1), px, height - 14);
    }
    for (let m = 1; m <= 7; m += 1) {
      const py = height - (m / 8) * height;
      ctx.fillText(String(m), 12, py + 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export class DerivativeBenchScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private readonly container: HTMLElement;
  private readonly envTexture: THREE.Texture;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  // Dynamic meshes on Left Board
  private readonly pSphere: THREE.Mesh;
  private readonly qSphere: THREE.Mesh;
  private readonly dxBar: THREE.Mesh;
  private readonly dyBar: THREE.Mesh;
  private readonly secantRod: THREE.Mesh;
  private readonly secantMat: THREE.MeshStandardMaterial;

  // Dynamic meshes on Right Board
  private readonly mLineGeo: THREE.BufferGeometry;
  private readonly mLine: THREE.Line;
  private readonly targetRing: THREE.Mesh;
  private readonly mDot: THREE.Mesh;
  private readonly mTrailGeo: THREE.BufferGeometry;
  private readonly mTrailLine: THREE.Line;

  private activeCameraGoal: { position: [number, number, number]; target: [number, number, number] } | null = null;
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
    this.scene.background = new THREE.Color(0x080c14);
    this.scene.fog = new THREE.FogExp2(0x080c14, 0.01);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 180);
    this.camera.position.set(0, 4.8, 22.8);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 4.2, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 42;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.addEventListener('start', () => {
      this.activeCameraGoal = null;
    });

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();

    // 3-Point Studio Lighting
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0b101b, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.0);
    keyLight.position.set(10, 20, 15);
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

    // Floor & contact shadow
    const floorGeo = new THREE.PlaneGeometry(180, 180);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x090e18,
      metalness: 0.12,
      roughness: 0.88,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.disposables.push(floorGeo, floorMat);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const brushedMap = createBrushedMetalRoughnessTexture();
    const shadowTex = createContactShadowTexture();
    const leftTex = createLeftGridTexture(maxAniso);
    const rightTex = createRightGridTexture(maxAniso);
    this.disposables.push(brushedMap, shadowTex, leftTex, rightTex);

    const shadowGeo = new THREE.PlaneGeometry(24, 7);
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
    this.disposables.push(shadowGeo, shadowMat);

    // Shared Base Plinth supporting both panels
    const plinthGeo = new THREE.BoxGeometry(21.4, 0.45, 2.2);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x161f30,
      metalness: 0.72,
      roughness: 0.5,
      roughnessMap: brushedMap,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(0, 0.225, BOARD_Z);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.scene.add(plinth);
    this.disposables.push(plinthGeo, plinthMat);

    // Helper to build a machined slate display panel
    const buildPanel = (centerX: number, tex: THREE.CanvasTexture) => {
      const frameGeo = new THREE.BoxGeometry(L_WIDTH + 0.6, L_HEIGHT + 0.6, 0.22);
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x1b2538,
        metalness: 0.78,
        roughness: 0.36,
      });
      const frame = new THREE.Mesh(frameGeo, frameMat);
      frame.position.set(centerX, BOARD_Y0 + L_HEIGHT * 0.5, BOARD_Z - 0.14);
      frame.castShadow = true;
      frame.receiveShadow = true;

      const faceGeo = new THREE.PlaneGeometry(L_WIDTH, L_HEIGHT);
      const faceMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.55,
        metalness: 0.1,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      const face = new THREE.Mesh(faceGeo, faceMat);
      face.position.set(centerX, BOARD_Y0 + L_HEIGHT * 0.5, BOARD_Z - 0.02);

      this.scene.add(frame, face);
      this.disposables.push(frameGeo, frameMat, faceGeo, faceMat);
    };

    buildPanel(L_CENTER_X, leftTex);
    buildPanel(R_CENTER_X, rightTex);

    // 3D Parabola f(x) = x^2 TubeGeometry on Left Board
    const curvePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 80; i++) {
      const x = -0.3 + (i / 80) * 4.0;
      const y = x * x;
      if (y <= 14.0) {
        curvePts.push(new THREE.Vector3(leftXToWorld(x), leftYToWorld(y), BOARD_Z + 0.08));
      }
    }
    const spline = new THREE.CatmullRomCurve3(curvePts);
    const tubeGeo = new THREE.TubeGeometry(spline, 80, 0.055, 10, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.3,
      roughness: 0.25,
      metalness: 0.5,
    });
    const curveMesh = new THREE.Mesh(tubeGeo, tubeMat);
    this.scene.add(curveMesh);
    this.disposables.push(tubeGeo, tubeMat);

    // P & Q spheres + Δx/Δy bars
    const sphereGeo = new THREE.SphereGeometry(0.16, 20, 20);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: 0.9,
    });
    const qMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.9,
    });
    this.pSphere = new THREE.Mesh(sphereGeo, pMat);
    this.qSphere = new THREE.Mesh(sphereGeo, qMat);
    this.scene.add(this.pSphere, this.qSphere);
    this.disposables.push(sphereGeo, pMat, qMat);

    const barGeo = new THREE.BoxGeometry(1, 0.06, 0.08);
    const dyMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.8,
    });
    this.dxBar = new THREE.Mesh(barGeo, qMat);
    this.dyBar = new THREE.Mesh(barGeo, dyMat);
    this.scene.add(this.dxBar, this.dyBar);
    this.disposables.push(barGeo, dyMat);

    // Secant / Tangent 3D cylindrical rod
    const rodGeo = new THREE.CylinderGeometry(0.05, 0.05, 1, 12);
    this.secantMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    this.secantRod = new THREE.Mesh(rodGeo, this.secantMat);
    this.scene.add(this.secantRod);
    this.disposables.push(rodGeo, this.secantMat);

    // Right Board: m(dx) = 2x0 + dx reference line, red target ring, moving amber sphere
    this.mLineGeo = new THREE.BufferGeometry();
    this.mLineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const mLineMat = new THREE.LineBasicMaterial({ color: 0x64748b });
    this.mLine = new THREE.Line(this.mLineGeo, mLineMat);
    this.scene.add(this.mLine);
    this.disposables.push(this.mLineGeo, mLineMat);

    this.mTrailGeo = new THREE.BufferGeometry();
    this.mTrailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const mTrailMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    this.mTrailLine = new THREE.Line(this.mTrailGeo, mTrailMat);
    this.scene.add(this.mTrailLine);
    this.disposables.push(this.mTrailGeo, mTrailMat);

    const ringGeo = new THREE.TorusGeometry(0.22, 0.04, 12, 28);
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.0,
    });
    this.targetRing = new THREE.Mesh(ringGeo, redMat);
    this.scene.add(this.targetRing);
    this.disposables.push(ringGeo, redMat);

    const mDotGeo = new THREE.SphereGeometry(0.17, 20, 20);
    this.mDot = new THREE.Mesh(mDotGeo, dyMat);
    this.scene.add(this.mDot);
    this.disposables.push(mDotGeo);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setCameraPreset(preset: DerivativeCameraPreset): void {
    if (preset === 'front') {
      this.activeCameraGoal = {
        position: [0, 4.6, 22.8],
        target: [0, 4.2, 0],
      };
    } else {
      this.activeCameraGoal = {
        position: [-7.5, 8.8, 19.5],
        target: [0, 3.8, 0],
      };
    }
  }

  public update(state: DerivativeFrameState, dt: number): DerivProjectedLabel[] {
    // 1. Update P, Q, and Δx / Δy bars
    const px = leftXToWorld(state.x0);
    const py = leftYToWorld(state.y0);
    const qx = leftXToWorld(state.qx);
    const qy = leftYToWorld(Math.min(14.0, state.qy));

    this.pSphere.position.set(px, py, BOARD_Z + 0.12);
    this.qSphere.position.set(qx, qy, BOARD_Z + 0.12);

    const showTriangle = state.dx > 0.12;
    this.dxBar.visible = showTriangle;
    this.dyBar.visible = showTriangle;
    if (showTriangle) {
      const dxW = Math.max(0.04, qx - px);
      const dyH = Math.max(0.04, qy - py);
      this.dxBar.scale.set(dxW, 1, 1);
      this.dxBar.position.set((px + qx) * 0.5, py, BOARD_Z + 0.08);
      this.dyBar.scale.set(1, dyH / 0.06, 1);
      this.dyBar.position.set(qx, (py + qy) * 0.5, BOARD_Z + 0.08);
    }

    // 2. Clip Secant/Tangent line inside Left Board [x in (-0.3, 3.7), y in (0, 14)]
    const clipXMin = -0.25;
    const clipXMax = 3.65;
    const lineY = (x: number) => state.y0 + state.slope * (x - state.x0);

    let x1 = clipXMin;
    let y1 = lineY(x1);
    if (y1 < 0) {
      x1 = state.x0 + (0 - state.y0) / state.slope;
      y1 = 0;
    }
    let x2 = clipXMax;
    let y2 = lineY(x2);
    if (y2 > 13.8) {
      x2 = state.x0 + (13.8 - state.y0) / state.slope;
      y2 = 13.8;
    }

    _vecA.set(leftXToWorld(x1), leftYToWorld(y1), BOARD_Z + 0.10);
    _vecB.set(leftXToWorld(x2), leftYToWorld(y2), BOARD_Z + 0.10);
    const rodLen = _vecA.distanceTo(_vecB);
    this.secantRod.position.copy(_vecA).add(_vecB).multiplyScalar(0.5);
    this.secantRod.scale.set(1, Math.max(0.1, rodLen), 1);
    _dir.copy(_vecB).sub(_vecA).normalize();
    this.secantRod.quaternion.setFromUnitVectors(_up, _dir);

    if (state.isTangent) {
      this.secantMat.color.setHex(0xef4444);
      this.secantMat.emissive.setHex(0xdc2626);
    } else {
      this.secantMat.color.setHex(0x38bdf8);
      this.secantMat.emissive.setHex(0x0284c7);
    }

    // 3. Right Board: Convergence Line & Target Ring
    const mAttr = this.mLineGeo.attributes.position as THREE.BufferAttribute;
    mAttr.setXYZ(0, rightDxToWorld(2.5), rightSlopeToWorld(state.exactDerivative + 2.5), BOARD_Z + 0.08);
    mAttr.setXYZ(1, rightDxToWorld(0), rightSlopeToWorld(state.exactDerivative), BOARD_Z + 0.08);
    mAttr.needsUpdate = true;

    const trailAttr = this.mTrailGeo.attributes.position as THREE.BufferAttribute;
    trailAttr.setXYZ(0, rightDxToWorld(2.5), rightSlopeToWorld(state.exactDerivative + 2.5), BOARD_Z + 0.10);
    trailAttr.setXYZ(1, rightDxToWorld(state.dx), rightSlopeToWorld(state.slope), BOARD_Z + 0.10);
    trailAttr.needsUpdate = true;

    this.targetRing.position.set(rightDxToWorld(0), rightSlopeToWorld(state.exactDerivative), BOARD_Z + 0.10);
    this.mDot.position.set(rightDxToWorld(state.dx), rightSlopeToWorld(state.slope), BOARD_Z + 0.12);

    // Damped camera transitions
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
      id: DerivProjectedLabel['id'],
      wx: number,
      wy: number,
      wz: number,
      opacity: number,
    ): DerivProjectedLabel => {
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

    const qOpacity = state.dx > 0.22 ? 1 : 0;

    return [
      projectPt('P', px - 0.45, py + 0.38, BOARD_Z + 0.14, 1),
      projectPt('Q', qx + 0.35, qy + 0.32, BOARD_Z + 0.14, qOpacity),
      projectPt('dx', (px + qx) * 0.5, py - 0.34, BOARD_Z + 0.14, qOpacity),
      projectPt('dy', qx + 0.52, (py + qy) * 0.5, BOARD_Z + 0.14, qOpacity),
      projectPt('mDot', rightDxToWorld(state.dx) - 0.65, rightSlopeToWorld(state.slope) + 0.38, BOARD_Z + 0.14, 1),
      projectPt('fPrime', rightDxToWorld(0) - 0.55, rightSlopeToWorld(state.exactDerivative) - 0.42, BOARD_Z + 0.14, 1),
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
    this.disposables.forEach((d) => d.dispose());
    this.envTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
