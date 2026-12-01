import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BlackScholesFrameState,
  BS_CURVE_N,
  BS_PATH_COUNT,
  BS_PATH_STEPS,
  BS_S_MAX,
  BS_S_MIN,
} from '../physics/blackScholesProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type BlackScholesCameraPreset = '3d-iso' | 'front' | 'top';

export interface BlackScholesProjectedLabel {
  id: 'gbmNode' | 'optionNode' | 'deltaNode';
  x: number;
  y: number;
  visible: boolean;
  text: string;
}

const _vec3 = new THREE.Vector3();

// Optical bench panel coordinates
const GBM_X0 = -6.3;
const GBM_W = 5.4;
const GBM_Y0 = 0.62;
const GBM_H = 3.5;
const GBM_Z = -1.35;

const OPT_X0 = 0.3;
const OPT_W = 6.0;
const OPT_Y0 = 0.62;
const OPT_H = 3.5;
const OPT_Z = -1.35;

const DEL_X0 = -6.3;
const DEL_W = 12.6;
const DEL_Y0 = 0.62;
const DEL_H = 1.65;
const DEL_Z = 1.72;

const S_PLOT_MIN = 45;
const S_PLOT_MAX = 165;
const C_PLOT_MAX = 62;

function mapGbmY(s: number): number {
  const u = Math.max(0, Math.min(1, (s - S_PLOT_MIN) / (S_PLOT_MAX - S_PLOT_MIN)));
  return GBM_Y0 + u * GBM_H;
}

function mapOptX(s: number): number {
  const u = Math.max(0, Math.min(1, (s - BS_S_MIN) / (BS_S_MAX - BS_S_MIN)));
  return OPT_X0 + u * OPT_W;
}

function mapOptY(c: number): number {
  const u = Math.max(0, Math.min(1, c / C_PLOT_MAX));
  return OPT_Y0 + u * OPT_H;
}

function mapDelX(s: number): number {
  const u = Math.max(0, Math.min(1, (s - BS_S_MIN) / (BS_S_MAX - BS_S_MIN)));
  return DEL_X0 + u * DEL_W;
}

function mapDelY(delta: number): number {
  return DEL_Y0 + Math.max(0, Math.min(1, delta)) * DEL_H;
}

function createBlackScholesPlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#08101e';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#162339';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 24; i++) {
      const gx = (i / 24) * w;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let j = 0; j <= 8; j++) {
      const gy = (j / 8) * h;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    ctx.fillStyle = '#34d399';
    ctx.font = '600 20px "IBM Plex Mono", monospace';
    ctx.fillText('1. CHUYỂN ĐỘNG BROWN HÌNH HỌC (GBM)', 40, 42);

    ctx.fillStyle = '#facc15';
    ctx.fillText('2. ĐƯỜNG CONG BLACK–SCHOLES C(S,t) & FD', 515, 42);

    ctx.fillStyle = '#38bdf8';
    ctx.fillText('3. PHÒNG NGỪA RỦI RO ĐỘNG: Δ = ∂V/∂S = N(d₁) ∈ [0, 1]', 180, h - 22);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export class BlackScholesBenchScene {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly isSoftwareGl: boolean;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly container: HTMLElement;

  private readonly staticDisposables: Array<{ dispose: () => void }> = [];

  // GBM paths & strike/time cursor
  private readonly pathLines: Array<{
    geo: THREE.BufferGeometry;
    mat: THREE.LineBasicMaterial;
  }> = [];
  private readonly strikeLineGeo: THREE.BufferGeometry;
  private readonly timePlaneMesh: THREE.Mesh;
  private readonly pdfGeo: THREE.BufferGeometry;

  // Option pricing stage
  private readonly payoffGeo: THREE.BufferGeometry;
  private readonly callCurveGeo: THREE.BufferGeometry;
  private readonly spotCallBead: THREE.Mesh;
  private readonly fdInstanced: THREE.InstancedMesh;

  // Delta hedging front stage
  private readonly deltaCurveGeo: THREE.BufferGeometry;
  private readonly deltaBead: THREE.Mesh;
  private readonly deltaStrikeMarkerGeo: THREE.BufferGeometry;

  private camTargetPos = new THREE.Vector3(0, 6.0, 11.6);
  private camTargetLook = new THREE.Vector3(0, 1.5, 0);
  private camAnimating = false;
  private disposed = false;

  constructor(
    container: HTMLElement,
    callbacks: { onContextLost: () => void; onContextRestored: () => void },
  ) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      callbacks.onContextLost();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      callbacks.onContextRestored();
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060a13);
    this.scene.fog = new THREE.FogExp2(0x060a13, 0.021);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.staticDisposables.push(envTex);
    pmrem.dispose();

    const aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 120);
    this.camera.position.copy(this.camTargetPos);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.target.copy(this.camTargetLook);
    this.controls.minDistance = 5.5;
    this.controls.maxDistance = 24;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.addEventListener('start', () => {
      this.camAnimating = false;
    });

    // Studio 3-point lighting
    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.72);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.85);
    keyLight.position.set(7.5, 13, 8);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-8, 6, -9);
    this.scene.add(rimLight);

    // Floor & Plinth
    const floorGeo = new THREE.PlaneGeometry(80, 80);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x070c17,
      roughness: 0.88,
      metalness: 0.12,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.staticDisposables.push(floorGeo, floorMat);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const brushedMap = createBrushedMetalRoughnessTexture();
    const shadowTex = createContactShadowTexture();
    const plateTex = createBlackScholesPlateTexture(maxAniso);
    this.staticDisposables.push(brushedMap, shadowTex, plateTex);

    const shadowGeo = new THREE.PlaneGeometry(17.5, 8.6);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = 0.01;
    this.scene.add(shadowMesh);
    this.staticDisposables.push(shadowGeo, shadowMat);

    const plinthGeo = new THREE.BoxGeometry(15.0, 0.48, 5.9);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x131d2f,
      metalness: 0.78,
      roughness: 0.44,
      roughnessMap: brushedMap,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(0, 0.24, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.scene.add(plinth);
    this.staticDisposables.push(plinthGeo, plinthMat);

    const plateGeo = new THREE.PlaneGeometry(14.2, 5.2);
    plateGeo.rotateX(-Math.PI / 2);
    const plateMat = new THREE.MeshStandardMaterial({
      map: plateTex,
      roughness: 0.48,
      metalness: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(0, 0.485, 0);
    plate.receiveShadow = true;
    this.scene.add(plate);
    this.staticDisposables.push(plateGeo, plateMat);

    // Helper glass backplanes
    const makePanelFrame = (x0: number, w: number, y0: number, h: number, z: number) => {
      const pGeo = new THREE.PlaneGeometry(w, h);
      const pMat = new THREE.MeshPhysicalMaterial({
        color: 0x0b1322,
        roughness: 0.35,
        metalness: 0.12,
        transparent: true,
        opacity: 0.72,
      });
      const panel = new THREE.Mesh(pGeo, pMat);
      panel.position.set(x0 + w * 0.5, y0 + h * 0.5, z);
      this.scene.add(panel);
      this.staticDisposables.push(pGeo, pMat);

      const eGeo = new THREE.EdgesGeometry(pGeo);
      const eMat = new THREE.LineBasicMaterial({ color: 0x334155 });
      const border = new THREE.LineSegments(eGeo, eMat);
      border.position.copy(panel.position);
      this.scene.add(border);
      this.staticDisposables.push(eGeo, eMat);
    };

    makePanelFrame(GBM_X0, GBM_W, GBM_Y0, GBM_H, GBM_Z);
    makePanelFrame(OPT_X0, OPT_W, OPT_Y0, OPT_H, OPT_Z);
    makePanelFrame(DEL_X0, DEL_W, DEL_Y0, DEL_H, DEL_Z);

    // 1. GBM paths
    for (let p = 0; p < BS_PATH_COUNT; p++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array((BS_PATH_STEPS + 1) * 3), 3),
      );
      const mat = new THREE.LineBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.65,
      });
      const line = new THREE.Line(geo, mat);
      this.scene.add(line);
      this.pathLines.push({ geo, mat });
      this.staticDisposables.push(geo, mat);
    }

    this.strikeLineGeo = new THREE.BufferGeometry();
    this.strikeLineGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(6), 3),
    );
    const strikeMat = new THREE.LineBasicMaterial({ color: 0xf8fafc });
    const strikeLine = new THREE.Line(this.strikeLineGeo, strikeMat);
    this.scene.add(strikeLine);
    this.staticDisposables.push(this.strikeLineGeo, strikeMat);

    const timeGeo = new THREE.PlaneGeometry(0.05, GBM_H);
    const timeMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.timePlaneMesh = new THREE.Mesh(timeGeo, timeMat);
    this.scene.add(this.timePlaneMesh);
    this.staticDisposables.push(timeGeo, timeMat);

    this.pdfGeo = new THREE.BufferGeometry();
    this.pdfGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(49 * 3), 3),
    );
    const pdfMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    const pdfLine = new THREE.Line(this.pdfGeo, pdfMat);
    this.scene.add(pdfLine);
    this.staticDisposables.push(this.pdfGeo, pdfMat);

    // 2. Option Pricing Curve + Payoff + FD dots
    this.payoffGeo = new THREE.BufferGeometry();
    this.payoffGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(BS_CURVE_N * 3), 3),
    );
    const payoffMat = new THREE.LineBasicMaterial({ color: 0x94a3b8 });
    const payoffLine = new THREE.Line(this.payoffGeo, payoffMat);
    this.scene.add(payoffLine);
    this.staticDisposables.push(this.payoffGeo, payoffMat);

    this.callCurveGeo = new THREE.BufferGeometry();
    this.callCurveGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(BS_CURVE_N * 3), 3),
    );
    const callMat = new THREE.LineBasicMaterial({ color: 0xfacc15 });
    const callLine = new THREE.Line(this.callCurveGeo, callMat);
    this.scene.add(callLine);
    this.staticDisposables.push(this.callCurveGeo, callMat);

    const beadGeo = new THREE.SphereGeometry(0.11, 20, 20);
    const spotBeadMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xea580c,
      emissiveIntensity: 0.6,
      roughness: 0.25,
      metalness: 0.35,
    });
    this.spotCallBead = new THREE.Mesh(beadGeo, spotBeadMat);
    this.scene.add(this.spotCallBead);
    this.staticDisposables.push(beadGeo, spotBeadMat);

    const fdGeo = new THREE.SphereGeometry(0.058, 12, 12);
    const fdMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x0d9488,
      emissiveIntensity: 0.5,
      roughness: 0.28,
      metalness: 0.3,
    });
    this.fdInstanced = new THREE.InstancedMesh(fdGeo, fdMat, 16);
    this.fdInstanced.frustumCulled = false;
    this.scene.add(this.fdInstanced);
    this.staticDisposables.push(fdGeo, fdMat);

    // 3. Delta Hedging front curve
    this.deltaCurveGeo = new THREE.BufferGeometry();
    this.deltaCurveGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(BS_CURVE_N * 3), 3),
    );
    const deltaMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    const deltaLine = new THREE.Line(this.deltaCurveGeo, deltaMat);
    this.scene.add(deltaLine);
    this.staticDisposables.push(this.deltaCurveGeo, deltaMat);

    const deltaBeadMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.55,
      roughness: 0.24,
      metalness: 0.4,
    });
    this.deltaBead = new THREE.Mesh(beadGeo, deltaBeadMat);
    this.scene.add(this.deltaBead);
    this.staticDisposables.push(deltaBeadMat);

    this.deltaStrikeMarkerGeo = new THREE.BufferGeometry();
    this.deltaStrikeMarkerGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(6), 3),
    );
    const dsMat = new THREE.LineBasicMaterial({ color: 0x64748b });
    const dsLine = new THREE.Line(this.deltaStrikeMarkerGeo, dsMat);
    this.scene.add(dsLine);
    this.staticDisposables.push(this.deltaStrikeMarkerGeo, dsMat);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setCameraPreset(preset: BlackScholesCameraPreset) {
    if (preset === '3d-iso') {
      this.camTargetPos.set(0, 6.0, 11.6);
      this.camTargetLook.set(0, 1.5, 0);
    } else if (preset === 'front') {
      this.camTargetPos.set(0, 2.5, 13.4);
      this.camTargetLook.set(0, 1.85, -0.3);
    } else {
      this.camTargetPos.set(0, 14.5, 2.5);
      this.camTargetLook.set(0, 0.5, 0.15);
    }
    this.camAnimating = true;
  }

  public resize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private project(x: number, y: number, z: number) {
    _vec3.set(x, y, z).project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    return {
      x: (_vec3.x * 0.5 + 0.5) * w,
      y: (-_vec3.y * 0.5 + 0.5) * h,
      visible: _vec3.z < 1 && _vec3.z > -1,
    };
  }

  public update(
    state: BlackScholesFrameState,
    dt: number,
  ): BlackScholesProjectedLabel[] {
    if (this.disposed) return [];

    if (this.camAnimating) {
      const k = Math.min(1, 1 - Math.exp(-6.5 * dt));
      this.camera.position.lerp(this.camTargetPos, k);
      this.controls.target.lerp(this.camTargetLook, k);
      if (this.camera.position.distanceToSquared(this.camTargetPos) < 0.002) {
        this.camAnimating = false;
      }
    }
    this.controls.update();

    // 1. Update GBM paths up to current time t
    const activeSteps = Math.max(
      2,
      Math.round((state.t / state.T) * BS_PATH_STEPS),
    );
    const gbmPlotW = GBM_W * 0.82;
    for (let p = 0; p < BS_PATH_COUNT; p++) {
      const path = state.paths[p];
      const { geo, mat } = this.pathLines[p];
      const attr = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let step = 0; step <= activeSteps; step++) {
        const px = GBM_X0 + (step / BS_PATH_STEPS) * gbmPlotW;
        const py = mapGbmY(path.values[step]);
        const pz = GBM_Z + 0.04 + (p / BS_PATH_COUNT) * 0.16;
        attr.setXYZ(step, px, py, pz);
      }
      geo.setDrawRange(0, activeSteps + 1);
      attr.needsUpdate = true;
      mat.color.setHex(path.itm ? 0x34d399 : 0xf87171);
      mat.opacity = path.itm ? 0.72 : 0.34;
    }

    // Strike horizontal line
    const strikeY = mapGbmY(state.strike);
    const stAttr = this.strikeLineGeo.getAttribute('position') as THREE.BufferAttribute;
    stAttr.setXYZ(0, GBM_X0, strikeY, GBM_Z + 0.22);
    stAttr.setXYZ(1, GBM_X0 + GBM_W, strikeY, GBM_Z + 0.22);
    stAttr.needsUpdate = true;

    // Moving time cursor plane
    const tX = GBM_X0 + (state.t / state.T) * gbmPlotW;
    this.timePlaneMesh.position.set(tX, GBM_Y0 + GBM_H * 0.5, GBM_Z + 0.22);

    // Lognormal PDF at t = T
    const pdfAttr = this.pdfGeo.getAttribute('position') as THREE.BufferAttribute;
    let maxDens = 1e-6;
    for (let i = 0; i < state.lognormalPdf.length; i++) {
      if (state.lognormalPdf[i].density > maxDens) maxDens = state.lognormalPdf[i].density;
    }
    for (let i = 0; i < state.lognormalPdf.length; i++) {
      const pt = state.lognormalPdf[i];
      const px = GBM_X0 + gbmPlotW + (pt.density / maxDens) * (GBM_W * 0.16);
      const py = mapGbmY(pt.s);
      pdfAttr.setXYZ(i, px, py, GBM_Z + 0.22);
    }
    pdfAttr.needsUpdate = true;

    // 2. Option Pricing Curve & Backward FD verification beads
    const payAttr = this.payoffGeo.getAttribute('position') as THREE.BufferAttribute;
    const callAttr = this.callCurveGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < BS_CURVE_N; i++) {
      const pt = state.curve[i];
      const px = mapOptX(pt.s);
      payAttr.setXYZ(i, px, mapOptY(pt.payoff), OPT_Z + 0.05);
      callAttr.setXYZ(i, px, mapOptY(pt.callPrice), OPT_Z + 0.09);
    }
    payAttr.needsUpdate = true;
    callAttr.needsUpdate = true;

    this.spotCallBead.position.set(
      mapOptX(state.spot),
      mapOptY(state.bsPrice),
      OPT_Z + 0.14,
    );

    const mat4 = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);
    let fdCount = 0;
    for (let i = 2; i < BS_CURVE_N - 1 && fdCount < 16; i += 3) {
      const pt = state.curve[i];
      _vec3.set(mapOptX(pt.s), mapOptY(pt.fdPrice), OPT_Z + 0.12);
      mat4.compose(_vec3, quat, scale);
      this.fdInstanced.setMatrixAt(fdCount++, mat4);
    }
    this.fdInstanced.count = fdCount;
    this.fdInstanced.instanceMatrix.needsUpdate = true;

    // 3. Delta Hedging Front Stage
    const delAttr = this.deltaCurveGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < BS_CURVE_N; i++) {
      const pt = state.curve[i];
      delAttr.setXYZ(i, mapDelX(pt.s), mapDelY(pt.delta), DEL_Z + 0.06);
    }
    delAttr.needsUpdate = true;

    this.deltaBead.position.set(
      mapDelX(state.spot),
      mapDelY(state.delta),
      DEL_Z + 0.11,
    );

    const dsAttr = this.deltaStrikeMarkerGeo.getAttribute('position') as THREE.BufferAttribute;
    const kDelX = mapDelX(state.strike);
    dsAttr.setXYZ(0, kDelX, DEL_Y0, DEL_Z + 0.04);
    dsAttr.setXYZ(1, kDelX, DEL_Y0 + DEL_H, DEL_Z + 0.04);
    dsAttr.needsUpdate = true;

    this.renderer.render(this.scene, this.camera);

    const pGbm = this.project(GBM_X0 + GBM_W * 0.5, GBM_Y0 + GBM_H + 0.34, GBM_Z);
    const pOpt = this.project(OPT_X0 + OPT_W * 0.5, OPT_Y0 + OPT_H + 0.34, OPT_Z);
    const pDel = this.project(mapDelX(state.spot), mapDelY(state.delta) + 0.34, DEL_Z);

    return [
      {
        id: 'gbmNode',
        ...pGbm,
        text: `GBM (${state.itmCount}/${state.totalPaths} ITM > K=${state.strike.toFixed(0)})`,
      },
      {
        id: 'optionNode',
        ...pOpt,
        text: `C_BS=${state.bsPrice.toFixed(2)} · FD=${state.fdPrice.toFixed(2)} · MC=${state.mcPrice.toFixed(2)}`,
      },
      {
        id: 'deltaNode',
        ...pDel,
        text: `Δ = ${state.delta.toFixed(3)} · Γ = ${state.gamma.toFixed(4)}`,
      },
    ];
  }

  public dispose() {
    this.disposed = true;
    this.controls.dispose();
    for (const d of this.staticDisposables) {
      d.dispose();
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
