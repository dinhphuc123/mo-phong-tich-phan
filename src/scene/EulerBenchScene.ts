import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EulerFrameState } from '../physics/eulerProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type EulerCameraPreset = 'front' | 'angled';

export interface EulerProjectedLabel {
  id: 'c1' | 'ci' | 'cm1' | 'cmi' | 'zTip' | 'cosLbl' | 'sinLbl' | 'waveSin' | 'waveCos';
  x: number;
  y: number;
  visible: boolean;
  opacity: number;
}

const _vec3 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

// Left Argand Complex Plane (1:1 square aspect)
const L_CENTER_X = -5.4;
const BOARD_Y = 4.4;
const BOARD_Z = 0;
const L_SIZE = 7.2;
const UNIT_R = 2.25; // radius = 1 in complex plane -> 2.25 world units (max axis = 1.6 -> 3.6)

// Right Harmonic Wave Panel: theta in [0, 4*pi], amp in [-1.45, 1.45]
const R_CENTER_X = 5.2;
const R_WIDTH = 8.8;
const R_HEIGHT = 6.8;

function argToWorldX(re: number): number {
  return L_CENTER_X + re * UNIT_R;
}

function argToWorldY(im: number): number {
  return BOARD_Y + im * UNIT_R;
}

function waveThetaToWorldX(theta: number): number {
  const t = Math.max(0, Math.min(1, theta / (4 * Math.PI)));
  return R_CENTER_X - R_WIDTH * 0.5 + t * R_WIDTH;
}

function waveAmpToWorldY(val: number): number {
  const t = (val + 1.45) / 2.9;
  return BOARD_Y - R_HEIGHT * 0.5 + t * R_HEIGHT;
}

function createArgandTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, size, size);

    const toPx = (v: number) => size * 0.5 + v * (size / 3.2);
    const toPy = (v: number) => size * 0.5 - v * (size / 3.2);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    for (let k = -1.5; k <= 1.5; k += 0.5) {
      const px = toPx(k);
      const py = toPy(k);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(size, py);
      ctx.stroke();
    }

    // Re & Im axes
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.5);
    ctx.lineTo(size, size * 0.5);
    ctx.moveTo(size * 0.5, 0);
    ctx.lineTo(size * 0.5, size);
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 22px "IBM Plex Mono", monospace';
    ctx.fillText('Re', size - 48, size * 0.5 - 14);
    ctx.fillStyle = '#fb923c';
    ctx.fillText('Im', size * 0.5 + 14, 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createWaveBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 790;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 8; i++) {
      const px = (i / 8) * w;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.stroke();
    }
    for (const a of [-1, -0.5, 0, 0.5, 1]) {
      const py = h - ((a + 1.45) / 2.9) * h;
      ctx.strokeStyle = a === 0 ? '#475569' : '#1e293b';
      ctx.lineWidth = a === 0 ? 2.6 : 1.5;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 21px "IBM Plex Mono", monospace';
    const labels: Array<[number, string]> = [
      [0, '0'],
      [0.25, 'π'],
      [0.5, '2π'],
      [0.75, '3π'],
      [1, '4π'],
    ];
    for (const [t, txt] of labels) {
      const px = Math.min(w - 36, Math.max(12, t * w - 10));
      ctx.fillText(txt, px, h - 14);
    }
    ctx.fillText('+1', 12, h - ((1 + 1.45) / 2.9) * h - 8);
    ctx.fillText('−1', 12, h - ((-1 + 1.45) / 2.9) * h + 22);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

const MAX_WAVE_PTS = 360;
const MAX_ARC_PTS = 96;

export class EulerBenchScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private readonly container: HTMLElement;
  private readonly envTexture: THREE.Texture;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private readonly cardinalMeshes: THREE.Mesh[] = [];
  private readonly cardinalMats: THREE.MeshStandardMaterial[] = [];

  private readonly vecGroup: THREE.Group;
  private readonly vecShaft: THREE.Mesh;
  private readonly vecCone: THREE.Mesh;
  private readonly tipSphere: THREE.Mesh;

  private readonly arcGeo: THREE.BufferGeometry;
  private readonly arcLine: THREE.Line;

  private readonly projReGeo: THREE.BufferGeometry;
  private readonly projReLine: THREE.Line;
  private readonly projImGeo: THREE.BufferGeometry;
  private readonly projImLine: THREE.Line;
  private readonly cosBar: THREE.Mesh;
  private readonly sinBar: THREE.Mesh;

  private readonly sinWaveGeo: THREE.BufferGeometry;
  private readonly sinWaveLine: THREE.Line;
  private readonly cosWaveGeo: THREE.BufferGeometry;
  private readonly cosWaveLine: THREE.Line;
  private readonly sinDot: THREE.Mesh;
  private readonly cosDot: THREE.Mesh;

  private readonly bridgeGeo: THREE.BufferGeometry;
  private readonly bridgeLine: THREE.Line;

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
    this.camera.position.set(0.1, 4.5, 22.0);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.1, 4.2, 0);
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

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x070b14, 0.85);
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
    this.disposables.push(floorGeo, floorMat);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const brushedMap = createBrushedMetalRoughnessTexture();
    const shadowTex = createContactShadowTexture();
    const argTex = createArgandTexture(maxAniso);
    const waveTex = createWaveBoardTexture(maxAniso);
    this.disposables.push(brushedMap, shadowTex, argTex, waveTex);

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

    // Base plinth
    const plinthGeo = new THREE.BoxGeometry(21.2, 0.44, 2.1);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x161f30,
      metalness: 0.72,
      roughness: 0.5,
      roughnessMap: brushedMap,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(0.1, 0.22, BOARD_Z);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.scene.add(plinth);
    this.disposables.push(plinthGeo, plinthMat);

    // Left Square Argand Board & Right Wave Board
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
      this.disposables.push(fGeo, fMat, pGeo, pMat);
    };

    buildBoard(L_CENTER_X, L_SIZE, L_SIZE, argTex);
    buildBoard(R_CENTER_X, R_WIDTH, R_HEIGHT, waveTex);

    // 3D Unit Circle Torus
    const circleGeo = new THREE.TorusGeometry(UNIT_R, 0.035, 14, 96);
    const circleMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      emissive: 0x334155,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.6,
    });
    const unitCircle = new THREE.Mesh(circleGeo, circleMat);
    unitCircle.position.set(L_CENTER_X, BOARD_Y, BOARD_Z + 0.05);
    this.scene.add(unitCircle);
    this.disposables.push(circleGeo, circleMat);

    // 4 Cardinal Spheres: 1, i, -1, -i
    const cardCoords: Array<[number, number]> = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ];
    const cardGeo = new THREE.SphereGeometry(0.14, 18, 18);
    this.disposables.push(cardGeo);
    for (const [re, im] of cardCoords) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x475569,
        emissive: 0x1e293b,
        emissiveIntensity: 0.4,
      });
      const mesh = new THREE.Mesh(cardGeo, mat);
      mesh.position.set(argToWorldX(re), argToWorldY(im), BOARD_Z + 0.09);
      this.scene.add(mesh);
      this.cardinalMeshes.push(mesh);
      this.cardinalMats.push(mat);
      this.disposables.push(mat);
    }

    // 3D Rotating Complex Phasor Vector
    this.vecGroup = new THREE.Group();
    const vecMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0x94a3b8,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.4,
    });
    const shaftGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 12);
    shaftGeo.translate(0, 0.5, 0);
    this.vecShaft = new THREE.Mesh(shaftGeo, vecMat);
    const coneGeo = new THREE.ConeGeometry(0.12, 0.3, 14);
    coneGeo.translate(0, 0.15, 0);
    this.vecCone = new THREE.Mesh(coneGeo, vecMat);
    this.vecGroup.add(this.vecShaft, this.vecCone);
    this.vecGroup.position.set(L_CENTER_X, BOARD_Y, BOARD_Z + 0.11);
    this.scene.add(this.vecGroup);
    this.disposables.push(shaftGeo, coneGeo, vecMat);

    const tipGeo = new THREE.SphereGeometry(0.16, 20, 20);
    const tipMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.95,
    });
    this.tipSphere = new THREE.Mesh(tipGeo, tipMat);
    this.scene.add(this.tipSphere);
    this.disposables.push(tipGeo, tipMat);

    // Swept angle arc
    this.arcGeo = new THREE.BufferGeometry();
    this.arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_ARC_PTS * 3), 3));
    this.arcGeo.setDrawRange(0, 0);
    const arcMat = new THREE.LineBasicMaterial({ color: 0xfbbf24 });
    this.arcLine = new THREE.Line(this.arcGeo, arcMat);
    this.scene.add(this.arcLine);
    this.disposables.push(this.arcGeo, arcMat);

    // Perpendicular projection lines & cos/sin axis bars
    this.projReGeo = new THREE.BufferGeometry();
    this.projReGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const projReMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    this.projReLine = new THREE.Line(this.projReGeo, projReMat);

    this.projImGeo = new THREE.BufferGeometry();
    this.projImGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const projImMat = new THREE.LineBasicMaterial({ color: 0xfb923c });
    this.projImLine = new THREE.Line(this.projImGeo, projImMat);
    this.scene.add(this.projReLine, this.projImLine);
    this.disposables.push(this.projReGeo, projReMat, this.projImGeo, projImMat);

    const barGeo = new THREE.BoxGeometry(1, 0.08, 0.08);
    const cosMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
    });
    const sinMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xea580c,
      emissiveIntensity: 0.85,
    });
    this.cosBar = new THREE.Mesh(barGeo, cosMat);
    this.sinBar = new THREE.Mesh(barGeo, sinMat);
    this.scene.add(this.cosBar, this.sinBar);
    this.disposables.push(barGeo, cosMat, sinMat);

    // Right Panel: sin & cos waves + moving dots + bridge connector
    this.sinWaveGeo = new THREE.BufferGeometry();
    this.sinWaveGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_WAVE_PTS * 3), 3));
    this.sinWaveGeo.setDrawRange(0, 0);
    const sinWaveMat = new THREE.LineBasicMaterial({ color: 0xfb923c });
    this.sinWaveLine = new THREE.Line(this.sinWaveGeo, sinWaveMat);
    this.sinWaveLine.frustumCulled = false;

    this.cosWaveGeo = new THREE.BufferGeometry();
    this.cosWaveGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_WAVE_PTS * 3), 3));
    this.cosWaveGeo.setDrawRange(0, 0);
    const cosWaveMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    this.cosWaveLine = new THREE.Line(this.cosWaveGeo, cosWaveMat);
    this.cosWaveLine.frustumCulled = false;

    const dotGeo = new THREE.SphereGeometry(0.15, 18, 18);
    this.sinDot = new THREE.Mesh(dotGeo, sinMat);
    this.cosDot = new THREE.Mesh(dotGeo, cosMat);

    this.bridgeGeo = new THREE.BufferGeometry();
    this.bridgeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const bridgeMat = new THREE.LineBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.75,
    });
    this.bridgeLine = new THREE.Line(this.bridgeGeo, bridgeMat);

    this.scene.add(this.sinWaveLine, this.cosWaveLine, this.sinDot, this.cosDot, this.bridgeLine);
    this.disposables.push(
      this.sinWaveGeo,
      sinWaveMat,
      this.cosWaveGeo,
      cosWaveMat,
      dotGeo,
      this.bridgeGeo,
      bridgeMat,
    );

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setCameraPreset(preset: EulerCameraPreset): void {
    if (preset === 'front') {
      this.activeCameraGoal = {
        position: [0.1, 4.5, 22.0],
        target: [0.1, 4.2, 0],
      };
    } else {
      this.activeCameraGoal = {
        position: [-7.5, 8.8, 19.2],
        target: [0.1, 3.8, 0],
      };
    }
  }

  public update(state: EulerFrameState, dt: number): EulerProjectedLabel[] {
    const tipX = argToWorldX(state.cosVal);
    const tipY = argToWorldY(state.sinVal);

    // 1. Update rotating phasor arrow
    const shaftLen = Math.max(0.1, UNIT_R - 0.3);
    this.vecShaft.scale.set(1, shaftLen, 1);
    this.vecCone.position.set(0, shaftLen, 0);
    _dir.set(state.cosVal, state.sinVal, 0).normalize();
    this.vecGroup.quaternion.setFromUnitVectors(_up, _dir);
    this.tipSphere.position.set(tipX, tipY, BOARD_Z + 0.13);

    // 2. Highlight cardinal poles reached in Stage 1
    for (let i = 0; i < 4; i++) {
      const lit = state.phase === 'euler-wave' || state.powerStep >= i;
      this.cardinalMats[i].color.setHex(lit ? 0xfbbf24 : 0x475569);
      this.cardinalMats[i].emissive.setHex(lit ? 0xd97706 : 0x1e293b);
      this.cardinalMats[i].emissiveIntensity = lit ? 0.9 : 0.35;
    }

    // 3. Swept Angle Arc
    const arcTheta = state.phase === 'i-powers' ? state.theta : state.theta % (2 * Math.PI);
    const arcAttr = this.arcGeo.attributes.position as THREE.BufferAttribute;
    const arcCount = Math.max(2, Math.min(MAX_ARC_PTS, Math.floor((arcTheta / (2 * Math.PI)) * MAX_ARC_PTS) + 2));
    const arcR = 0.65;
    for (let i = 0; i < arcCount; i++) {
      const a = (i / (arcCount - 1)) * arcTheta;
      arcAttr.setXYZ(i, argToWorldX(Math.cos(a) * (arcR / UNIT_R)), argToWorldY(Math.sin(a) * (arcR / UNIT_R)), BOARD_Z + 0.08);
    }
    arcAttr.needsUpdate = true;
    this.arcGeo.setDrawRange(0, arcTheta > 0.04 ? arcCount : 0);

    // 4. Stage 2 Projections & Harmonic Waves
    const isWave = state.phase === 'euler-wave';
    this.projReLine.visible = isWave;
    this.projImLine.visible = isWave;
    this.cosBar.visible = isWave && Math.abs(state.cosVal) > 0.03;
    this.sinBar.visible = isWave && Math.abs(state.sinVal) > 0.03;
    this.sinWaveLine.visible = isWave;
    this.cosWaveLine.visible = isWave;
    this.sinDot.visible = isWave;
    this.cosDot.visible = isWave;
    this.bridgeLine.visible = isWave;

    if (isWave) {
      const reAttr = this.projReGeo.attributes.position as THREE.BufferAttribute;
      reAttr.setXYZ(0, tipX, BOARD_Y, BOARD_Z + 0.09);
      reAttr.setXYZ(1, tipX, tipY, BOARD_Z + 0.09);
      reAttr.needsUpdate = true;

      const imAttr = this.projImGeo.attributes.position as THREE.BufferAttribute;
      imAttr.setXYZ(0, L_CENTER_X, tipY, BOARD_Z + 0.09);
      imAttr.setXYZ(1, tipX, tipY, BOARD_Z + 0.09);
      imAttr.needsUpdate = true;

      const cosW = Math.max(0.04, Math.abs(state.cosVal) * UNIT_R);
      this.cosBar.scale.set(cosW, 1, 1);
      this.cosBar.position.set((L_CENTER_X + tipX) * 0.5, BOARD_Y, BOARD_Z + 0.08);

      const sinH = Math.max(0.04, Math.abs(state.sinVal) * UNIT_R);
      this.sinBar.scale.set(0.08, sinH / 0.08, 1);
      this.sinBar.position.set(L_CENTER_X, (BOARD_Y + tipY) * 0.5, BOARD_Z + 0.08);

      // Fill sin & cos waves up to waveThetaMax
      const waveSpan = Math.max(0.02, state.waveThetaMax);
      const ptsCount = Math.max(2, Math.min(MAX_WAVE_PTS, Math.floor((waveSpan / (4 * Math.PI)) * MAX_WAVE_PTS) + 2));
      const sinAttr = this.sinWaveGeo.attributes.position as THREE.BufferAttribute;
      const cosAttr = this.cosWaveGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < ptsCount; i++) {
        const thPlot = (i / (ptsCount - 1)) * waveSpan;
        const thVal = thPlot * state.omega;
        const wx = waveThetaToWorldX(thPlot);
        sinAttr.setXYZ(i, wx, waveAmpToWorldY(Math.sin(thVal)), BOARD_Z + 0.08);
        cosAttr.setXYZ(i, wx, waveAmpToWorldY(Math.cos(thVal)), BOARD_Z + 0.06);
      }
      sinAttr.needsUpdate = true;
      cosAttr.needsUpdate = true;
      this.sinWaveGeo.setDrawRange(0, ptsCount);
      this.cosWaveGeo.setDrawRange(0, ptsCount);

      const curPlotTheta = state.stage === 'conclusion' ? Math.PI / state.omega : state.waveThetaMax;
      const dotX = waveThetaToWorldX(curPlotTheta);
      const dotSinY = waveAmpToWorldY(state.sinVal);
      const dotCosY = waveAmpToWorldY(state.cosVal);

      this.sinDot.position.set(dotX, dotSinY, BOARD_Z + 0.12);
      this.cosDot.position.set(dotX, dotCosY, BOARD_Z + 0.11);

      // Laser connector from Argand tip (or Im axis) to sin wave dot
      const brAttr = this.bridgeGeo.attributes.position as THREE.BufferAttribute;
      brAttr.setXYZ(0, tipX, tipY, BOARD_Z + 0.13);
      brAttr.setXYZ(1, dotX, dotSinY, BOARD_Z + 0.13);
      brAttr.needsUpdate = true;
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
      id: EulerProjectedLabel['id'],
      wx: number,
      wy: number,
      wz: number,
      opacity: number,
    ): EulerProjectedLabel => {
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

    const curPlotTheta = state.stage === 'conclusion' ? Math.PI / state.omega : state.waveThetaMax;
    const dotX = waveThetaToWorldX(curPlotTheta);

    return [
      projectPt('c1', argToWorldX(1.16), argToWorldY(-0.14), BOARD_Z + 0.14, 1),
      projectPt('ci', argToWorldX(-0.15), argToWorldY(1.16), BOARD_Z + 0.14, 1),
      projectPt('cm1', argToWorldX(-1.2), argToWorldY(-0.14), BOARD_Z + 0.14, 1),
      projectPt('cmi', argToWorldX(-0.18), argToWorldY(-1.2), BOARD_Z + 0.14, 1),
      projectPt('zTip', tipX + state.cosVal * 0.42, tipY + state.sinVal * 0.42, BOARD_Z + 0.16, 1),
      projectPt('cosLbl', (L_CENTER_X + tipX) * 0.5, BOARD_Y - 0.34, BOARD_Z + 0.14, isWave && Math.abs(state.cosVal) > 0.25 ? 1 : 0),
      projectPt('sinLbl', L_CENTER_X - 0.55, (BOARD_Y + tipY) * 0.5, BOARD_Z + 0.14, isWave && Math.abs(state.sinVal) > 0.25 ? 1 : 0),
      projectPt('waveSin', dotX + 0.45, waveAmpToWorldY(state.sinVal) + 0.32, BOARD_Z + 0.14, isWave ? 1 : 0),
      projectPt('waveCos', dotX + 0.45, waveAmpToWorldY(state.cosVal) - 0.32, BOARD_Z + 0.14, isWave ? 1 : 0),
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
