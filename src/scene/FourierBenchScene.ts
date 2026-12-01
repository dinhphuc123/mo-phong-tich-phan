import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FOURIER_WAVE_N, FourierFrameState } from '../physics/fourierProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type FourierCameraPreset = 'front' | 'angled' | 'epicycles';

export interface FourierProjectedLabel {
  id: 'epiOrigin' | 'tipPoint' | 'gibbsHint' | 'specPeak1' | 'specPeak3' | 'specPeak5';
  x: number;
  y: number;
  visible: boolean;
  opacity: number;
  text?: string;
}

const _vec3 = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

const BOARD_Y = 4.35;
const BOARD_Z = 0;

// Left Panel: Epicycles (Strict 1:1 square)
const L_CENTER_X = -6.3;
const L_SIZE = 5.4;
const EPI_SCALE = 1.32;

// Center Panel: Time Domain
const C_CENTER_X = 0.0;
const C_W = 6.2;
const C_H = 5.4;
const C_PLOT_X0 = C_CENTER_X - 2.7;
const C_PLOT_X1 = C_CENTER_X + 2.7;

// Right Panel: Frequency Spectrum
const R_CENTER_X = 6.3;
const R_W = 5.4;
const R_H = 5.4;
const R_PLOT_X0 = R_CENTER_X - 2.25;
const R_PLOT_X1 = R_CENTER_X + 2.25;
const R_PLOT_Y0 = BOARD_Y - 1.95;
const R_PLOT_Y1 = BOARD_Y + 1.85;

const MAX_CIRCLES = 13;
const CIRCLE_SEGS = 72;
const MAX_SPEC_BARS = 13;

function createEpicycleBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const s = 768;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, s, s);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.3;
    for (let i = 1; i < 8; i++) {
      const p = (i / 8) * s;
      ctx.beginPath();
      ctx.moveTo(p, 48);
      ctx.lineTo(p, s - 28);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(28, p);
      ctx.lineTo(s - 28, p);
      ctx.stroke();
    }

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s * 0.5, 48);
    ctx.lineTo(s * 0.5, s - 28);
    ctx.moveTo(28, s * 0.5);
    ctx.lineTo(s - 28, s * 0.5);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('1. Vòng tròn Epicycles (z = Σ cₖeⁱᵏωᵗ)', 28, 36);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createTimeBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 880;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.3;
    for (let i = 1; i < 8; i++) {
      const px = (i / 8) * w;
      ctx.beginPath();
      ctx.moveTo(px, 50);
      ctx.lineTo(px, h - 30);
      ctx.stroke();
    }
    for (let j = 1; j < 8; j++) {
      const py = (j / 8) * h;
      ctx.beginPath();
      ctx.moveTo(28, py);
      ctx.lineTo(w - 28, py);
      ctx.stroke();
    }

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(28, h * 0.5);
    ctx.lineTo(w - 28, h * 0.5);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('2. Miền Thời gian f(t) — Sóng vuông & Gibbs', 28, 36);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createSpectrumBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const s = 768;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, s, s);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.3;
    for (let j = 1; j <= 5; j++) {
      const py = 72 + (j / 6) * (s - 130);
      ctx.beginPath();
      ctx.moveTo(40, py);
      ctx.lineTo(s - 40, py);
      ctx.stroke();
    }

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(48, s - 82);
    ctx.lineTo(s - 36, s - 82);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('3. Miền Tần số |f̂(ξ)| — Các vạch phổ FFT', 28, 36);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export class FourierBenchScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private readonly container: HTMLElement;
  private readonly envTexture: THREE.Texture;
  private readonly staticDisposables: Array<{ dispose: () => void }> = [];

  private readonly circleLoops: THREE.LineLoop[] = [];
  private readonly armGeo: THREE.BufferGeometry;
  private readonly armLine: THREE.Line;
  private readonly tipSphere: THREE.Mesh;
  private readonly bridgeGeo: THREE.BufferGeometry;

  private readonly idealGeo: THREE.BufferGeometry;
  private readonly waveGeo: THREE.BufferGeometry;
  private readonly waveHeadSphere: THREE.Mesh;
  private readonly specBarsMesh: THREE.InstancedMesh;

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
    this.scene.fog = new THREE.FogExp2(0x070b14, 0.0085);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 180);
    this.camera.position.set(0.0, 4.4, 21.8);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.0, 4.2, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 6;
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
    const epiTex = createEpicycleBoardTexture(maxAniso);
    const timeTex = createTimeBoardTexture(maxAniso);
    const specTex = createSpectrumBoardTexture(maxAniso);
    this.staticDisposables.push(brushedMap, shadowTex, epiTex, timeTex, specTex);

    const shadowGeo = new THREE.PlaneGeometry(23, 7.2);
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

    const plinthGeo = new THREE.BoxGeometry(20.6, 0.44, 2.3);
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
      const fGeo = new THREE.BoxGeometry(w + 0.42, h + 0.42, 0.22);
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

    buildBoard(L_CENTER_X, L_SIZE, L_SIZE, epiTex);
    buildBoard(C_CENTER_X, C_W, C_H, timeTex);
    buildBoard(R_CENTER_X, R_W, R_H, specTex);

    // 1. Preallocate 13 unit circles for Epicycles
    const unitCirclePts: THREE.Vector3[] = [];
    for (let i = 0; i < CIRCLE_SEGS; i++) {
      const a = (i / CIRCLE_SEGS) * Math.PI * 2;
      unitCirclePts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
    }
    const unitCircleGeo = new THREE.BufferGeometry().setFromPoints(unitCirclePts);
    this.staticDisposables.push(unitCircleGeo);

    for (let i = 0; i < MAX_CIRCLES; i++) {
      const cMat = new THREE.LineBasicMaterial({
        color: i === 0 ? 0x38bdf8 : 0x7dd3fc,
        transparent: true,
        opacity: Math.max(0.28, 0.72 - i * 0.035),
      });
      const loop = new THREE.LineLoop(unitCircleGeo, cMat);
      loop.frustumCulled = false;
      this.scene.add(loop);
      this.circleLoops.push(loop);
      this.staticDisposables.push(cMat);
    }

    // Rotating vector arm polyline
    this.armGeo = new THREE.BufferGeometry();
    this.armGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array((MAX_CIRCLES + 1) * 3), 3),
    );
    const armMat = new THREE.LineBasicMaterial({ color: 0xfde047 });
    this.armLine = new THREE.Line(this.armGeo, armMat);
    this.armLine.frustumCulled = false;
    this.scene.add(this.armLine);
    this.staticDisposables.push(this.armGeo, armMat);

    // Glowing Epicycle tip sphere + Time-domain head sphere
    const tipGeo = new THREE.SphereGeometry(0.095, 16, 16);
    const tipMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.3,
    });
    this.tipSphere = new THREE.Mesh(tipGeo, tipMat);
    this.waveHeadSphere = new THREE.Mesh(tipGeo, tipMat);
    this.scene.add(this.tipSphere, this.waveHeadSphere);
    this.staticDisposables.push(tipGeo, tipMat);

    // Glowing dashed horizontal projection bridge connecting Epicycle tip -> Time-domain wave
    const bridgeSegs = 28;
    this.bridgeGeo = new THREE.BufferGeometry();
    this.bridgeGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(bridgeSegs * 2 * 3), 3),
    );
    const bridgeMat = new THREE.LineBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.92,
    });
    const bridgeLines = new THREE.LineSegments(this.bridgeGeo, bridgeMat);
    bridgeLines.frustumCulled = false;
    this.scene.add(bridgeLines);
    this.staticDisposables.push(this.bridgeGeo, bridgeMat);

    // 2. Center Panel: Ideal Square Wave reference (dashed segments) + Synthesized Wave
    this.idealGeo = new THREE.BufferGeometry();
    this.idealGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(FOURIER_WAVE_N * 3), 3),
    );
    const idealMat = new THREE.LineBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.34,
    });
    const idealLine = new THREE.Line(this.idealGeo, idealMat);
    idealLine.frustumCulled = false;
    this.scene.add(idealLine);
    this.staticDisposables.push(this.idealGeo, idealMat);

    this.waveGeo = new THREE.BufferGeometry();
    this.waveGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(FOURIER_WAVE_N * 3), 3),
    );
    const waveMat = new THREE.LineBasicMaterial({ color: 0x22d3ee });
    const waveLine = new THREE.Line(this.waveGeo, waveMat);
    waveLine.frustumCulled = false;
    this.scene.add(waveLine);
    this.staticDisposables.push(this.waveGeo, waveMat);

    // 3. Right Panel: Frequency Spectrum Bars (InstancedMesh)
    const barGeo = new THREE.BoxGeometry(0.24, 1, 0.14);
    barGeo.translate(0, 0.5, 0);
    const barMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.3,
      metalness: 0.35,
    });
    this.specBarsMesh = new THREE.InstancedMesh(barGeo, barMat, MAX_SPEC_BARS);
    this.specBarsMesh.frustumCulled = false;
    this.specBarsMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(MAX_SPEC_BARS * 3),
      3,
    );
    this.scene.add(this.specBarsMesh);
    this.staticDisposables.push(barGeo, barMat);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setCameraPreset(preset: FourierCameraPreset): void {
    if (preset === 'front') {
      this.activeCameraGoal = {
        position: [0.0, 4.4, 21.8],
        target: [0.0, 4.2, 0],
      };
    } else if (preset === 'angled') {
      this.activeCameraGoal = {
        position: [-8.5, 7.6, 18.8],
        target: [0.0, 4.1, 0.2],
      };
    } else {
      this.activeCameraGoal = {
        position: [L_CENTER_X + 1.8, 4.4, 9.8],
        target: [L_CENTER_X + 1.2, BOARD_Y, BOARD_Z + 0.1],
      };
    }
  }

  public update(state: FourierFrameState, dt: number): FourierProjectedLabel[] {
    // 1. Update Epicycle Circles & Vector Chain
    const nEpi = Math.min(MAX_CIRCLES, state.epicycles.length);
    const armAttr = this.armGeo.attributes.position as THREE.BufferAttribute;
    armAttr.setXYZ(0, L_CENTER_X, BOARD_Y, BOARD_Z + 0.1);

    for (let i = 0; i < MAX_CIRCLES; i++) {
      const loop = this.circleLoops[i];
      if (i < nEpi) {
        const ep = state.epicycles[i];
        loop.visible = true;
        loop.position.set(L_CENTER_X + ep.cx * EPI_SCALE, BOARD_Y + ep.cy * EPI_SCALE, BOARD_Z + 0.08);
        loop.scale.setScalar(Math.max(0.01, ep.radius * EPI_SCALE));
        armAttr.setXYZ(i + 1, L_CENTER_X + ep.tipX * EPI_SCALE, BOARD_Y + ep.tipY * EPI_SCALE, BOARD_Z + 0.11);
      } else {
        loop.visible = false;
      }
    }
    this.armGeo.setDrawRange(0, nEpi + 1);
    armAttr.needsUpdate = true;

    const tipWX = L_CENTER_X + state.tipX * EPI_SCALE;
    const tipWY = BOARD_Y + state.tipY * EPI_SCALE;
    this.tipSphere.position.set(tipWX, tipWY, BOARD_Z + 0.14);
    this.waveHeadSphere.position.set(C_PLOT_X0, tipWY, BOARD_Z + 0.14);

    // Update dashed yellow bridge from tipWX -> C_PLOT_X0 at height tipWY
    const bridgeAttr = this.bridgeGeo.attributes.position as THREE.BufferAttribute;
    const bridgeSegs = bridgeAttr.count / 2;
    for (let s = 0; s < bridgeSegs; s++) {
      const u0 = s / bridgeSegs;
      const u1 = (s + 0.55) / bridgeSegs;
      bridgeAttr.setXYZ(s * 2, tipWX + (C_PLOT_X0 - tipWX) * u0, tipWY, BOARD_Z + 0.13);
      bridgeAttr.setXYZ(s * 2 + 1, tipWX + (C_PLOT_X0 - tipWX) * u1, tipWY, BOARD_Z + 0.13);
    }
    bridgeAttr.needsUpdate = true;

    // 2. Update Center Time-Domain Wave & Ideal Reference
    const idealAttr = this.idealGeo.attributes.position as THREE.BufferAttribute;
    const waveAttr = this.waveGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < FOURIER_WAVE_N; i++) {
      const wx = C_PLOT_X0 + (i / (FOURIER_WAVE_N - 1)) * (C_PLOT_X1 - C_PLOT_X0);
      idealAttr.setXYZ(i, wx, BOARD_Y + state.idealSquareSamples[i] * EPI_SCALE, BOARD_Z + 0.08);
      waveAttr.setXYZ(i, wx, BOARD_Y + state.waveSamples[i] * EPI_SCALE, BOARD_Z + 0.13);
    }
    idealAttr.needsUpdate = true;
    waveAttr.needsUpdate = true;

    // 3. Update Right Frequency Spectrum Bars
    const nBars = Math.min(MAX_SPEC_BARS, state.spectrumBars.length);
    this.specBarsMesh.count = nBars;
    const maxAmp = 1.38;
    const maxBarH = R_PLOT_Y1 - R_PLOT_Y0;

    for (let b = 0; b < nBars; b++) {
      const bar = state.spectrumBars[b];
      const bx = R_PLOT_X0 + ((b + 0.5) / nBars) * (R_PLOT_X1 - R_PLOT_X0);
      const bh = Math.max(0.04, Math.min(maxBarH, (bar.amplitude / maxAmp) * maxBarH));

      _dummy.position.set(bx, R_PLOT_Y0, BOARD_Z + 0.09);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, bh, 1);
      _dummy.updateMatrix();
      this.specBarsMesh.setMatrixAt(b, _dummy.matrix);

      if (bar.active) {
        _color.setHex(b === 0 || (state.subMode === 'analysis' && bar.isSignalPeak) ? 0x22d3ee : 0xfb923c);
      } else {
        _color.setHex(0x334155);
      }
      this.specBarsMesh.setColorAt(b, _color);
    }
    this.specBarsMesh.instanceMatrix.needsUpdate = true;
    if (this.specBarsMesh.instanceColor) {
      this.specBarsMesh.instanceColor.needsUpdate = true;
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
      id: FourierProjectedLabel['id'],
      wx: number,
      wy: number,
      wz: number,
      opacity: number,
      text?: string,
    ): FourierProjectedLabel => {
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

    const barX = (idx: number) => R_PLOT_X0 + ((idx + 0.5) / nBars) * (R_PLOT_X1 - R_PLOT_X0);
    const barTopY = (idx: number) =>
      R_PLOT_Y0 + Math.min(maxBarH, ((state.spectrumBars[idx]?.amplitude ?? 0) / maxAmp) * maxBarH) + 0.24;

    if (state.subMode === 'analysis') {
      return [
        projectPt('epiOrigin', L_CENTER_X, BOARD_Y - 2.35, BOARD_Z + 0.14, 1, '3 Phasor (2, 5, 9 Hz)'),
        projectPt('tipPoint', tipWX, tipWY + 0.28, BOARD_Z + 0.16, 1, 'Tổng biên độ'),
        projectPt('gibbsHint', C_CENTER_X, BOARD_Y - 2.35, BOARD_Z + 0.14, 1, 'Tín hiệu gốc + Nhiễu'),
        projectPt('specPeak1', barX(1), barTopY(1), BOARD_Z + 0.16, 1, '2 Hz'),
        projectPt('specPeak3', barX(4), barTopY(4), BOARD_Z + 0.16, 1, '5 Hz'),
        projectPt('specPeak5', barX(8), barTopY(8), BOARD_Z + 0.16, 1, '9 Hz'),
      ];
    }

    return [
      projectPt('epiOrigin', L_CENTER_X, BOARD_Y - 2.35, BOARD_Z + 0.14, 1, `N = ${state.activeTermCount} vòng tròn`),
      projectPt('tipPoint', tipWX, tipWY + 0.28, BOARD_Z + 0.16, 1, `y = ${state.tipY.toFixed(2)}`),
      projectPt('gibbsHint', C_CENTER_X, BOARD_Y + 1.65, BOARD_Z + 0.15, state.maxOddOrder >= 11 ? 1 : 0, 'Hiệu ứng Gibbs (~9%)'),
      projectPt('specPeak1', barX(0), barTopY(0), BOARD_Z + 0.16, 1, '1f₀'),
      projectPt('specPeak3', barX(1), barTopY(1), BOARD_Z + 0.16, state.maxOddOrder >= 3 ? 1 : 0.35, '3f₀'),
      projectPt('specPeak5', barX(2), barTopY(2), BOARD_Z + 0.16, state.maxOddOrder >= 5 ? 1 : 0.35, '5f₀'),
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
