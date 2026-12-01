import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BIFURCATION_POINTS,
  CHAOS_BUTTERFLY_N,
  CHAOS_PARABOLA_N,
  CHAOS_R_MAX,
  CHAOS_R_MIN,
  ChaosFrameState,
} from '../physics/chaosProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type ChaosCameraPreset = '3d-iso' | 'front' | 'top';

export interface ChaosProjectedLabel {
  id: 'cobwebNode' | 'bifurNode' | 'butterflyNode';
  x: number;
  y: number;
  visible: boolean;
  text: string;
}

const _vec3 = new THREE.Vector3();

// Stage geometry layout on the optical bench
const COB_X0 = -6.2;
const COB_W = 4.2;
const COB_Y0 = 0.62;
const COB_H = 3.4;
const COB_Z = -1.35;

const BIF_X0 = -0.7;
const BIF_W = 6.9;
const BIF_Y0 = 0.62;
const BIF_H = 3.4;
const BIF_Z = -1.35;

const BUT_X0 = -6.2;
const BUT_X1 = 6.2;
const BUT_Y0 = 0.62;
const BUT_H = 1.65;
const BUT_Z = 1.65;

function createChaosPlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#091120';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#172338';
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

    ctx.fillStyle = '#2dd4bf';
    ctx.font = '600 20px "IBM Plex Mono", monospace';
    ctx.fillText('GIẢN ĐỒ MẠNG NHỆN (COBWEB)', 38, 42);

    ctx.fillStyle = '#38bdf8';
    ctx.fillText('GIẢN ĐỒ RẼ NHÁNH FEIGENBAUM (r: 2.5 → 4.0)', 440, 42);

    ctx.fillStyle = '#fb923c';
    ctx.fillText('HIỆU ỨNG CÁNH BƯỚM: x₀ = 0.500000 vs x′₀ = 0.500001 (Δx₀ = 10⁻⁶)', 110, h - 22);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export class ChaosBenchScene {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly isSoftwareGl: boolean;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly container: HTMLElement;

  private readonly staticDisposables: Array<{ dispose: () => void }> = [];

  private readonly parabolaGeo: THREE.BufferGeometry;
  private readonly cobwebGeo: THREE.BufferGeometry;
  private readonly cobwebMaxVerts = 100;
  private readonly cobwebBead: THREE.Mesh;

  private readonly cursorLineGeo: THREE.BufferGeometry;
  private readonly attractorInstanced: THREE.InstancedMesh;

  private readonly butterflyGroup: THREE.Group;
  private readonly butterflyAGeo: THREE.BufferGeometry;
  private readonly butterflyBGeo: THREE.BufferGeometry;

  private camTargetPos = new THREE.Vector3(0, 6.0, 11.4);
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
    const plateTex = createChaosPlateTexture(maxAniso);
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

    const plinthGeo = new THREE.BoxGeometry(14.8, 0.48, 5.8);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x141d2e,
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

    const plateGeo = new THREE.PlaneGeometry(14.0, 5.1);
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

    // 1. Back-Left: 3D Cobweb Frame, Diagonal y = x, Parabola y = r*x*(1-x), Cobweb trace
    const frameMat = new THREE.LineBasicMaterial({ color: 0x334155 });
    const cobFrameGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(COB_X0, COB_Y0, COB_Z),
      new THREE.Vector3(COB_X0 + COB_W, COB_Y0, COB_Z),
      new THREE.Vector3(COB_X0 + COB_W, COB_Y0 + COB_H, COB_Z),
      new THREE.Vector3(COB_X0, COB_Y0 + COB_H, COB_Z),
      new THREE.Vector3(COB_X0, COB_Y0, COB_Z),
    ]);
    this.scene.add(new THREE.Line(cobFrameGeo, frameMat));

    const diagGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(COB_X0, COB_Y0, COB_Z + 0.02),
      new THREE.Vector3(COB_X0 + COB_W, COB_Y0 + COB_H, COB_Z + 0.02),
    ]);
    const diagMat = new THREE.LineBasicMaterial({ color: 0x94a3b8 });
    this.scene.add(new THREE.Line(diagGeo, diagMat));

    this.parabolaGeo = new THREE.BufferGeometry();
    this.parabolaGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(CHAOS_PARABOLA_N * 3), 3),
    );
    const parabMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    this.scene.add(new THREE.Line(this.parabolaGeo, parabMat));

    this.cobwebGeo = new THREE.BufferGeometry();
    this.cobwebGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(this.cobwebMaxVerts * 3), 3),
    );
    const cobwebMat = new THREE.LineBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.92,
    });
    const cobwebLine = new THREE.Line(this.cobwebGeo, cobwebMat);
    cobwebLine.frustumCulled = false;
    this.scene.add(cobwebLine);

    const beadGeo = new THREE.SphereGeometry(0.11, 18, 18);
    const beadMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 1.5,
    });
    this.cobwebBead = new THREE.Mesh(beadGeo, beadMat);
    this.scene.add(this.cobwebBead);

    this.staticDisposables.push(
      frameMat, cobFrameGeo, diagGeo, diagMat, this.parabolaGeo, parabMat,
      this.cobwebGeo, cobwebMat, beadGeo, beadMat,
    );

    // 2. Back-Right: 3D Bifurcation Point Cloud & Moving r Cursor
    const bifFrameGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(BIF_X0, BIF_Y0, BIF_Z),
      new THREE.Vector3(BIF_X0 + BIF_W, BIF_Y0, BIF_Z),
      new THREE.Vector3(BIF_X0 + BIF_W, BIF_Y0 + BIF_H, BIF_Z),
      new THREE.Vector3(BIF_X0, BIF_Y0 + BIF_H, BIF_Z),
      new THREE.Vector3(BIF_X0, BIF_Y0, BIF_Z),
    ]);
    this.scene.add(new THREE.Line(bifFrameGeo, frameMat));

    const ptsArr = new Float32Array(BIFURCATION_POINTS.length * 3);
    for (let i = 0; i < BIFURCATION_POINTS.length; i++) {
      const pt = BIFURCATION_POINTS[i];
      const u = (pt.r - CHAOS_R_MIN) / (CHAOS_R_MAX - CHAOS_R_MIN);
      ptsArr[i * 3] = BIF_X0 + u * BIF_W;
      ptsArr[i * 3 + 1] = BIF_Y0 + pt.x * BIF_H;
      ptsArr[i * 3 + 2] = BIF_Z + ((i % 7) - 3) * 0.015;
    }
    const cloudGeo = new THREE.BufferGeometry();
    cloudGeo.setAttribute('position', new THREE.BufferAttribute(ptsArr, 3));
    const cloudMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.055,
      transparent: true,
      opacity: 0.42,
      sizeAttenuation: true,
    });
    this.scene.add(new THREE.Points(cloudGeo, cloudMat));

    this.cursorLineGeo = new THREE.BufferGeometry();
    this.cursorLineGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(6), 3),
    );
    const cursorLineMat = new THREE.LineBasicMaterial({ color: 0xef4444 });
    const cursorLine = new THREE.Line(this.cursorLineGeo, cursorLineMat);
    cursorLine.frustumCulled = false;
    this.scene.add(cursorLine);

    const attrGeo = new THREE.SphereGeometry(0.085, 14, 14);
    const attrMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
    });
    this.attractorInstanced = new THREE.InstancedMesh(attrGeo, attrMat, 32);
    this.attractorInstanced.frustumCulled = false;
    this.scene.add(this.attractorInstanced);

    this.staticDisposables.push(
      bifFrameGeo, cloudGeo, cloudMat, this.cursorLineGeo, cursorLineMat, attrGeo, attrMat,
    );

    // 3. Front Track: Butterfly Effect Divergence Curves (n = 0..50)
    this.butterflyGroup = new THREE.Group();
    this.scene.add(this.butterflyGroup);

    const railGeo = new THREE.BoxGeometry(12.8, 0.08, 0.65);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.82,
      roughness: 0.34,
    });
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(0, 0.52, BUT_Z);
    this.butterflyGroup.add(rail);

    this.butterflyAGeo = new THREE.BufferGeometry();
    this.butterflyAGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array((CHAOS_BUTTERFLY_N + 1) * 3), 3),
    );
    const matA = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    const lineA = new THREE.Line(this.butterflyAGeo, matA);
    lineA.frustumCulled = false;

    this.butterflyBGeo = new THREE.BufferGeometry();
    this.butterflyBGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array((CHAOS_BUTTERFLY_N + 1) * 3), 3),
    );
    const matB = new THREE.LineBasicMaterial({ color: 0xfb923c });
    const lineB = new THREE.Line(this.butterflyBGeo, matB);
    lineB.frustumCulled = false;

    this.butterflyGroup.add(lineA, lineB);
    this.staticDisposables.push(
      railGeo, railMat, this.butterflyAGeo, matA, this.butterflyBGeo, matB,
    );

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setCameraPreset(preset: ChaosCameraPreset) {
    if (preset === '3d-iso') {
      this.camTargetPos.set(0, 6.0, 11.4);
      this.camTargetLook.set(0, 1.5, 0);
    } else if (preset === 'front') {
      this.camTargetPos.set(0, 2.9, 13.4);
      this.camTargetLook.set(0, 1.65, 0);
    } else {
      this.camTargetPos.set(0, 13.0, 1.4);
      this.camTargetLook.set(0, 0.6, 0);
    }
    this.camAnimating = true;
    if (this.isSoftwareGl) {
      this.camera.position.copy(this.camTargetPos);
      this.controls.target.copy(this.camTargetLook);
      this.camAnimating = false;
    }
  }

  public resize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private project(wx: number, wy: number, wz: number): { x: number; y: number; visible: boolean } {
    _vec3.set(wx, wy, wz).project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const visible = _vec3.z >= -1 && _vec3.z <= 1;
    return {
      x: (_vec3.x * 0.5 + 0.5) * w,
      y: (-_vec3.y * 0.5 + 0.5) * h,
      visible,
    };
  }

  public update(
    state: ChaosFrameState,
    showButterfly: boolean,
    dt: number,
  ): ChaosProjectedLabel[] {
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

    // 1. Update parabola
    const parabAttr = this.parabolaGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < CHAOS_PARABOLA_N; i++) {
      const u = i / (CHAOS_PARABOLA_N - 1);
      parabAttr.setXYZ(
        i,
        COB_X0 + u * COB_W,
        COB_Y0 + state.parabolaY[i] * COB_H,
        COB_Z + 0.03,
      );
    }
    parabAttr.needsUpdate = true;

    // 2. Update cobweb path
    const cobAttr = this.cobwebGeo.getAttribute('position') as THREE.BufferAttribute;
    const count = Math.min(this.cobwebMaxVerts, state.cobwebFull.length);
    for (let i = 0; i < count; i++) {
      const pt = state.cobwebFull[i];
      cobAttr.setXYZ(
        i,
        COB_X0 + pt.x * COB_W,
        COB_Y0 + pt.y * COB_H,
        COB_Z + 0.05,
      );
    }
    this.cobwebGeo.setDrawRange(0, count);
    cobAttr.needsUpdate = true;

    const lastPt = state.cobwebFull[count - 1];
    this.cobwebBead.position.set(
      COB_X0 + lastPt.x * COB_W,
      COB_Y0 + lastPt.y * COB_H,
      COB_Z + 0.08,
    );

    // 3. Update Bifurcation r cursor & attractor beads
    const uR = (state.r - CHAOS_R_MIN) / (CHAOS_R_MAX - CHAOS_R_MIN);
    const curX = BIF_X0 + uR * BIF_W;
    const cAttr = this.cursorLineGeo.getAttribute('position') as THREE.BufferAttribute;
    cAttr.setXYZ(0, curX, BIF_Y0, BIF_Z + 0.08);
    cAttr.setXYZ(1, curX, BIF_Y0 + BIF_H, BIF_Z + 0.08);
    cAttr.needsUpdate = true;

    const mat4 = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);
    const nAttr = Math.min(32, state.attractorValues.length);
    for (let i = 0; i < nAttr; i++) {
      _vec3.set(curX, BIF_Y0 + state.attractorValues[i] * BIF_H, BIF_Z + 0.12);
      mat4.compose(_vec3, quat, scale);
      this.attractorInstanced.setMatrixAt(i, mat4);
    }
    this.attractorInstanced.count = nAttr;
    this.attractorInstanced.instanceMatrix.needsUpdate = true;

    // 4. Update Butterfly Effect front curves
    this.butterflyGroup.visible = showButterfly;
    if (showButterfly) {
      const aAttr = this.butterflyAGeo.getAttribute('position') as THREE.BufferAttribute;
      const bAttr = this.butterflyBGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i <= CHAOS_BUTTERFLY_N; i++) {
        const px = BUT_X0 + (i / CHAOS_BUTTERFLY_N) * (BUT_X1 - BUT_X0);
        aAttr.setXYZ(i, px, BUT_Y0 + state.butterflyX[i] * BUT_H, BUT_Z - 0.08);
        bAttr.setXYZ(i, px, BUT_Y0 + state.butterflyXPrime[i] * BUT_H, BUT_Z + 0.08);
      }
      aAttr.needsUpdate = true;
      bAttr.needsUpdate = true;
    }

    this.renderer.render(this.scene, this.camera);

    const pCob = this.project(COB_X0 + COB_W * 0.5, COB_Y0 + COB_H + 0.34, COB_Z);
    const pBif = this.project(curX, BIF_Y0 + BIF_H + 0.34, BIF_Z);
    const pBut = this.project(0, BUT_Y0 + BUT_H + 0.28, BUT_Z);

    return [
      { id: 'cobwebNode', ...pCob, text: `Mạng nhện Cobweb · x*=${state.fixedPoint.toFixed(3)}` },
      { id: 'bifurNode', ...pBif, text: `r = ${state.r.toFixed(3)} · λ = ${state.lyapunov.toFixed(3)}` },
      {
        id: 'butterflyNode',
        ...pBut,
        visible: showButterfly && pBut.visible,
        text: `Cánh bướm (r=${state.butterflyR.toFixed(2)}, Δx₀=10⁻⁶) · Phân kỳ tại n ≈ ${state.butterflyDivGen}`,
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
