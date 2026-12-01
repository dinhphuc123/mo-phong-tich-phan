import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LogarithmFrameState } from '../physics/logarithmProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type LogarithmCameraPreset = 'front' | 'angled';

export interface LogProjectedLabel {
  id: 'vecX' | 'vecY' | 'prodRule' | 'u1' | 'u2' | 'curveProd';
  x: number;
  y: number;
  visible: boolean;
  opacity: number;
}

const _vec3 = new THREE.Vector3();

const LOG10_MAX = Math.log10(16); // ~1.20412
const RULE_SPAN = 14.4; // World X length for [1..16]
const RULE_X0 = -9.2; // World X where tick "1" sits on fixed Scale A
const RULE_Y = 0.72;
const RULE_Z = 1.65;

const CURVE_X0 = -7.2;
const CURVE_WIDTH = 14.4; // Maps u in [0, 4] -> 3.6 world units per u
const CURVE_Y0 = 2.45;
const CURVE_HEIGHT = 6.2; // Maps 2^u in [0, 16]
const CURVE_Z = -1.6;

function logToRuleX(val: number): number {
  return (Math.log10(val) / LOG10_MAX) * RULE_SPAN;
}

function uToWorldX(u: number): number {
  return CURVE_X0 + (u / 4.0) * CURVE_WIDTH;
}

function valToWorldY(v: number): number {
  return CURVE_Y0 + (v / 16.0) * CURVE_HEIGHT;
}

function createLogScaleTexture(
  maxAnisotropy: number,
  isTopScale: boolean,
): THREE.CanvasTexture {
  const width = 2048;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = isTopScale ? '#1a2438' : '#0f1726';
    ctx.fillRect(0, 0, width, height);

    // Subtle metallic trim line
    ctx.fillStyle = isTopScale ? '#38bdf8' : '#475569';
    ctx.fillRect(0, isTopScale ? height - 8 : 0, width, 8);

    const marginPx = 48;
    const spanPx = width - marginPx * 2;
    const toPx = (v: number) => marginPx + (Math.log10(v) / LOG10_MAX) * spanPx;

    // Minor ticks
    const minors: number[] = [];
    for (let v = 1.0; v < 3.0; v += 0.1) minors.push(Number(v.toFixed(1)));
    for (let v = 3.0; v < 6.0; v += 0.2) minors.push(Number(v.toFixed(1)));
    for (let v = 6.0; v <= 16.0; v += 0.5) minors.push(Number(v.toFixed(1)));

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
    ctx.lineWidth = 2;
    for (const v of minors) {
      const px = toPx(v);
      ctx.beginPath();
      if (isTopScale) {
        ctx.moveTo(px, height - 8);
        ctx.lineTo(px, height - 42);
      } else {
        ctx.moveTo(px, 8);
        ctx.lineTo(px, 42);
      }
      ctx.stroke();
    }

    // Major labeled ticks
    const majors = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 32px "IBM Plex Mono", monospace';

    for (const v of majors) {
      const px = toPx(v);
      ctx.strokeStyle = v === 1 ? '#fbbf24' : isTopScale ? '#7dd3fc' : '#e2e8f0';
      ctx.lineWidth = v === 1 ? 5 : 3;
      ctx.beginPath();
      if (isTopScale) {
        ctx.moveTo(px, height - 8);
        ctx.lineTo(px, height - 76);
      } else {
        ctx.moveTo(px, 8);
        ctx.lineTo(px, 76);
      }
      ctx.stroke();

      ctx.fillStyle = v === 1 ? '#fde68a' : isTopScale ? '#e0f2fe' : '#f1f5f9';
      ctx.fillText(String(v), px, isTopScale ? height - 135 : 138);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createCurveBackdropTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#0c1322';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    for (let u = 0; u <= 4; u++) {
      const px = (u / 4) * width;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
      ctx.stroke();
    }
    for (let y = 0; y <= 16; y += 2) {
      const py = height - (y / 16) * height;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
      ctx.stroke();
    }

    ctx.fillStyle = '#64748b';
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    for (let u = 0; u <= 4; u++) {
      const px = Math.min(width - 24, Math.max(16, (u / 4) * width));
      ctx.fillText(`u=${u}`, px, height - 14);
    }
    for (const y of [2, 4, 8, 12, 16]) {
      const py = Math.max(18, height - (y / 16) * height);
      ctx.fillText(String(y), 12, py);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export class LogarithmBenchScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private readonly container: HTMLElement;
  private readonly envTexture: THREE.Texture;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  // Moving parts
  private readonly scaleBGroup: THREE.Group;
  private readonly cursorGroup: THREE.Group;
  private readonly vecRuleXBar: THREE.Mesh;
  private readonly vecRuleYBar: THREE.Mesh;

  // Curve dynamic parts
  private readonly u1Bar: THREE.Mesh;
  private readonly u2Bar: THREE.Mesh;
  private readonly xDot: THREE.Mesh;
  private readonly yDot: THREE.Mesh;
  private readonly prodDot: THREE.Mesh;
  private readonly projLineGeo: THREE.BufferGeometry;
  private readonly projLine: THREE.LineSegments;
  private readonly cursorDropGeo: THREE.BufferGeometry;
  private readonly cursorDropLine: THREE.Line;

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
    this.scene.fog = new THREE.FogExp2(0x080c14, 0.011);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 180);
    this.camera.position.set(0, 6.4, 21.5);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 3.8, -0.2);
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

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
    keyLight.position.set(10, 20, 14);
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

    // Studio floor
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
    const texA = createLogScaleTexture(maxAniso, false);
    const texB = createLogScaleTexture(maxAniso, true);
    const curveBgTex = createCurveBackdropTexture(maxAniso);
    this.disposables.push(brushedMap, shadowTex, texA, texB, curveBgTex);

    // Contact shadow under bench
    const shadowGeo = new THREE.PlaneGeometry(24, 9);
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

    // ==========================================
    // 1. NAPIER SLIDE RULE APPARATUS (FRONT BENCH)
    // ==========================================
    const statorLen = RULE_SPAN + 1.4;
    const statorShape = new THREE.Shape();
    statorShape.moveTo(-1.3, 0);
    statorShape.lineTo(1.3, 0);
    statorShape.lineTo(1.3, 0.52);
    statorShape.lineTo(-1.3, 0.52);
    statorShape.closePath();

    const statorGeo = new THREE.ExtrudeGeometry(statorShape, {
      steps: 1,
      depth: statorLen,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    statorGeo.rotateY(Math.PI / 2);
    const statorMat = new THREE.MeshStandardMaterial({
      color: 0x161f30,
      metalness: 0.72,
      roughness: 0.5,
      roughnessMap: brushedMap,
    });
    const statorMesh = new THREE.Mesh(statorGeo, statorMat);
    statorMesh.position.set(RULE_X0 - 0.7, 0.04, RULE_Z);
    statorMesh.castShadow = true;
    statorMesh.receiveShadow = true;
    this.scene.add(statorMesh);
    this.disposables.push(statorGeo, statorMat);

    // Scale A printed face
    const faceWidth = RULE_SPAN + 0.9;
    const faceAGeo = new THREE.PlaneGeometry(faceWidth, 0.85);
    faceAGeo.rotateX(-Math.PI / 4);
    const faceAMat = new THREE.MeshStandardMaterial({
      map: texA,
      roughness: 0.45,
      metalness: 0.15,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const faceAMesh = new THREE.Mesh(faceAGeo, faceAMat);
    faceAMesh.position.set(RULE_X0 + RULE_SPAN * 0.5, RULE_Y - 0.15, RULE_Z + 0.72);
    this.scene.add(faceAMesh);
    this.disposables.push(faceAGeo, faceAMat);

    // Sliding Scale B Group
    this.scaleBGroup = new THREE.Group();
    const barBGeo = new THREE.BoxGeometry(statorLen, 0.36, 0.86);
    const barBMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.78,
      roughness: 0.32,
      roughnessMap: brushedMap,
    });
    const barBMesh = new THREE.Mesh(barBGeo, barBMat);
    barBMesh.position.set(RULE_X0 + RULE_SPAN * 0.5, RULE_Y + 0.16, RULE_Z - 0.08);
    barBMesh.castShadow = true;
    this.scaleBGroup.add(barBMesh);

    const faceBGeo = new THREE.PlaneGeometry(faceWidth, 0.85);
    faceBGeo.rotateX(-Math.PI / 4);
    const faceBMat = new THREE.MeshStandardMaterial({
      map: texB,
      roughness: 0.38,
      metalness: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const faceBMesh = new THREE.Mesh(faceBGeo, faceBMat);
    faceBMesh.position.set(RULE_X0 + RULE_SPAN * 0.5, RULE_Y + 0.25, RULE_Z + 0.25);
    this.scaleBGroup.add(faceBMesh);
    this.scene.add(this.scaleBGroup);
    this.disposables.push(barBGeo, barBMat, faceBGeo, faceBMat);

    // Brass & Sapphire Reading Cursor Window
    this.cursorGroup = new THREE.Group();
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a45c,
      metalness: 0.9,
      roughness: 0.24,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xfffbeb,
      transmission: this.isSoftwareGl ? 0 : 0.85,
      transparent: true,
      opacity: this.isSoftwareGl ? 0.32 : 1,
      roughness: 0.08,
      ior: 1.54,
      thickness: 0.15,
      depthWrite: false,
    });
    const needleMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
    });

    const cursorGlassGeo = new THREE.BoxGeometry(0.95, 0.78, 1.55);
    const cursorGlass = new THREE.Mesh(cursorGlassGeo, glassMat);
    cursorGlass.position.set(0, RULE_Y + 0.28, RULE_Z + 0.25);
    cursorGlass.renderOrder = 5;

    const cursorTrimGeo = new THREE.BoxGeometry(1.02, 0.10, 1.62);
    const cursorTopTrim = new THREE.Mesh(cursorTrimGeo, brassMat);
    cursorTopTrim.position.set(0, RULE_Y + 0.70, RULE_Z + 0.25);
    const cursorBotTrim = new THREE.Mesh(cursorTrimGeo, brassMat);
    cursorBotTrim.position.set(0, RULE_Y - 0.12, RULE_Z + 0.25);

    const needleGeo = new THREE.BoxGeometry(0.035, 0.82, 1.58);
    const needleMesh = new THREE.Mesh(needleGeo, needleMat);
    needleMesh.position.set(0, RULE_Y + 0.28, RULE_Z + 0.25);

    this.cursorGroup.add(cursorGlass, cursorTopTrim, cursorBotTrim, needleMesh);
    this.scene.add(this.cursorGroup);
    this.disposables.push(
      brassMat,
      glassMat,
      needleMat,
      cursorGlassGeo,
      cursorTrimGeo,
      needleGeo,
    );

    // Color-coded vector bars log(x) and log(y) above slide rule
    const vecGeo = new THREE.BoxGeometry(1, 0.08, 0.12);
    const vecXMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.8,
    });
    const vecYMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: 0.8,
    });
    this.vecRuleXBar = new THREE.Mesh(vecGeo, vecXMat);
    this.vecRuleYBar = new THREE.Mesh(vecGeo, vecYMat);
    this.vecRuleXBar.position.set(RULE_X0, RULE_Y + 0.86, RULE_Z + 0.25);
    this.vecRuleYBar.position.set(RULE_X0, RULE_Y + 0.86, RULE_Z + 0.25);
    this.scene.add(this.vecRuleXBar, this.vecRuleYBar);
    this.disposables.push(vecGeo, vecXMat, vecYMat);

    // ==========================================
    // 2. EXPONENTIAL CURVE f(u) = 2^u ARCH (REAR)
    // ==========================================
    const boardGeo = new THREE.BoxGeometry(CURVE_WIDTH + 1.2, CURVE_HEIGHT + 0.9, 0.18);
    const boardMat = new THREE.MeshStandardMaterial({
      color: 0x0d1422,
      metalness: 0.45,
      roughness: 0.65,
    });
    const boardMesh = new THREE.Mesh(boardGeo, boardMat);
    boardMesh.position.set(CURVE_X0 + CURVE_WIDTH * 0.5, CURVE_Y0 + CURVE_HEIGHT * 0.5, CURVE_Z - 0.12);
    boardMesh.castShadow = true;
    boardMesh.receiveShadow = true;
    this.scene.add(boardMesh);

    const gridPlaneGeo = new THREE.PlaneGeometry(CURVE_WIDTH, CURVE_HEIGHT);
    const gridPlaneMat = new THREE.MeshStandardMaterial({
      map: curveBgTex,
      roughness: 0.55,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const gridPlane = new THREE.Mesh(gridPlaneGeo, gridPlaneMat);
    gridPlane.position.set(CURVE_X0 + CURVE_WIDTH * 0.5, CURVE_Y0 + CURVE_HEIGHT * 0.5, CURVE_Z - 0.02);
    this.scene.add(gridPlane);

    // Glowing 3D TubeGeometry for f(u) = 2^u
    const curvePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 80; i++) {
      const u = (i / 80) * 4.0;
      curvePts.push(new THREE.Vector3(uToWorldX(u), valToWorldY(Math.pow(2, u)), CURVE_Z + 0.08));
    }
    const spline = new THREE.CatmullRomCurve3(curvePts);
    const tubeGeo = new THREE.TubeGeometry(spline, 80, 0.055, 10, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.5,
    });
    const curveMesh = new THREE.Mesh(tubeGeo, tubeMat);
    this.scene.add(curveMesh);
    this.disposables.push(boardGeo, boardMat, gridPlaneGeo, gridPlaneMat, tubeGeo, tubeMat);

    // u1 and u2 vector prisms on the u-axis
    const uBarGeo = new THREE.BoxGeometry(1, 0.11, 0.14);
    this.u1Bar = new THREE.Mesh(uBarGeo, vecXMat);
    this.u2Bar = new THREE.Mesh(uBarGeo, vecYMat);
    this.scene.add(this.u1Bar, this.u2Bar);
    this.disposables.push(uBarGeo);

    // Dots for x, y, and x*y on the curve
    const dotGeo = new THREE.SphereGeometry(0.14, 20, 20);
    const prodDotMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.1,
    });
    this.xDot = new THREE.Mesh(dotGeo, vecXMat);
    this.yDot = new THREE.Mesh(dotGeo, vecYMat);
    this.prodDot = new THREE.Mesh(dotGeo, prodDotMat);
    this.scene.add(this.xDot, this.yDot, this.prodDot);
    this.disposables.push(dotGeo, prodDotMat);

    // Dynamic projection lines on curve
    this.projLineGeo = new THREE.BufferGeometry();
    this.projLineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    const projLineMat = new THREE.LineBasicMaterial({ color: 0xfbbf24 });
    this.projLine = new THREE.LineSegments(this.projLineGeo, projLineMat);
    this.scene.add(this.projLine);
    this.disposables.push(this.projLineGeo, projLineMat);

    // Drop line connecting cursor to u1+u2 projection
    this.cursorDropGeo = new THREE.BufferGeometry();
    this.cursorDropGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const dropMat = new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.65,
    });
    this.cursorDropLine = new THREE.Line(this.cursorDropGeo, dropMat);
    this.scene.add(this.cursorDropLine);
    this.disposables.push(this.cursorDropGeo, dropMat);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setCameraPreset(preset: LogarithmCameraPreset): void {
    if (preset === 'front') {
      this.activeCameraGoal = {
        position: [-0.8, 5.4, 20.5],
        target: [-0.8, 4.2, -0.2],
      };
    } else {
      this.activeCameraGoal = {
        position: [-8.5, 9.2, 17.5],
        target: [-0.5, 3.6, 0.2],
      };
    }
  }

  public update(state: LogarithmFrameState, dt: number): LogProjectedLabel[] {
    // 1. Slide Scale B smoothly along +X by log10(x) * slideFactor
    const shiftX = logToRuleX(state.x) * state.slideFactor;
    this.scaleBGroup.position.x = shiftX;

    // 2. Vector bars on Slide Rule
    const lenX = Math.max(0.05, logToRuleX(state.x));
    const lenY = Math.max(0.05, logToRuleX(state.y));
    this.vecRuleXBar.visible = state.slideFactor > 0.03;
    this.vecRuleXBar.scale.x = lenX;
    this.vecRuleXBar.position.x = RULE_X0 + lenX * 0.5;

    this.vecRuleYBar.visible = state.projectFactor > 0.03;
    this.vecRuleYBar.scale.x = lenY;
    this.vecRuleYBar.position.x = RULE_X0 + lenX + lenY * 0.5;

    // 3. Reading Cursor Window moves from "1" to "x*y"
    const prodRuleX = RULE_X0 + logToRuleX(state.product) * state.projectFactor;
    this.cursorGroup.position.x = prodRuleX;
    this.cursorGroup.visible = state.projectFactor > 0.02;

    // 4. Exponential Curve u1 & sliding u2 vector prisms
    const u1X0 = uToWorldX(0);
    const u1X1 = uToWorldX(state.u1);
    const u1W = Math.max(0.05, u1X1 - u1X0);
    this.u1Bar.scale.x = u1W;
    this.u1Bar.position.set((u1X0 + u1X1) * 0.5, CURVE_Y0 + 0.14, CURVE_Z + 0.1);

    const u2Start = state.u1 * state.slideFactor;
    const u2X0 = uToWorldX(u2Start);
    const u2X1 = uToWorldX(u2Start + state.u2);
    const u2W = Math.max(0.05, u2X1 - u2X0);
    this.u2Bar.scale.x = u2W;
    this.u2Bar.position.set(
      (u2X0 + u2X1) * 0.5,
      CURVE_Y0 + 0.14 + 0.24 * (1 - state.slideFactor * 0.1),
      CURVE_Z + 0.1,
    );

    this.xDot.position.set(uToWorldX(state.u1), valToWorldY(state.x), CURVE_Z + 0.08);
    this.yDot.position.set(uToWorldX(state.u2), valToWorldY(state.y), CURVE_Z + 0.08);

    const sumX = uToWorldX(state.uSum);
    const prodY = valToWorldY(state.product);
    this.prodDot.visible = state.projectFactor > 0.65;
    this.prodDot.position.set(sumX, prodY, CURVE_Z + 0.1);

    const projAttr = this.projLineGeo.attributes.position as THREE.BufferAttribute;
    if (state.projectFactor > 0.04) {
      this.projLine.visible = true;
      const curTopY = CURVE_Y0 + (prodY - CURVE_Y0) * state.projectFactor;
      projAttr.setXYZ(0, sumX, CURVE_Y0, CURVE_Z + 0.08);
      projAttr.setXYZ(1, sumX, curTopY, CURVE_Z + 0.08);
      const hReach = state.projectFactor > 0.6 ? (state.projectFactor - 0.6) / 0.4 : 0;
      projAttr.setXYZ(2, sumX, prodY, CURVE_Z + 0.08);
      projAttr.setXYZ(3, THREE.MathUtils.lerp(sumX, CURVE_X0, hReach), prodY, CURVE_Z + 0.08);
      projAttr.needsUpdate = true;
    } else {
      this.projLine.visible = false;
    }

    // Drop connector from curve axis to slide rule cursor
    this.cursorDropLine.visible = state.projectFactor > 0.4;
    if (this.cursorDropLine.visible) {
      const dropAttr = this.cursorDropGeo.attributes.position as THREE.BufferAttribute;
      dropAttr.setXYZ(0, prodRuleX, RULE_Y + 0.72, RULE_Z + 0.25);
      dropAttr.setXYZ(1, sumX, CURVE_Y0, CURVE_Z + 0.08);
      dropAttr.needsUpdate = true;
    }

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
      id: LogProjectedLabel['id'],
      wx: number,
      wy: number,
      wz: number,
      opacity: number,
    ): LogProjectedLabel => {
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
      projectPt('vecX', RULE_X0 + lenX * 0.5, RULE_Y + 1.15, RULE_Z + 0.25, Math.min(1, state.slideFactor * 2.5)),
      projectPt('vecY', RULE_X0 + lenX + lenY * 0.5, RULE_Y + 1.15, RULE_Z + 0.25, state.projectFactor),
      projectPt('prodRule', prodRuleX, RULE_Y - 0.42, RULE_Z + 0.9, state.projectFactor),
      projectPt('u1', (u1X0 + u1X1) * 0.5, CURVE_Y0 + 0.48, CURVE_Z + 0.12, 1),
      projectPt('u2', (u2X0 + u2X1) * 0.5, CURVE_Y0 + 0.80, CURVE_Z + 0.12, 1),
      projectPt('curveProd', sumX + 0.65, prodY + 0.45, CURVE_Z + 0.12, state.projectFactor > 0.65 ? 1 : 0),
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
