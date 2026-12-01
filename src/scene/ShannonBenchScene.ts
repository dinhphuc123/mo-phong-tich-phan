import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  SHANNON_CURVE,
  ShannonFrameState,
  SYMBOLS,
} from '../physics/shannonProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type ShannonCameraPreset = '3d-iso' | 'front' | 'top';

export interface ShannonProjectedLabel {
  id: 'symA' | 'symB' | 'symC' | 'symD' | 'entropyNode' | 'channelNode';
  x: number;
  y: number;
  visible: boolean;
  text: string;
}

const _vec3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

const SYMBOL_COLORS = [0x14b8a6, 0x38bdf8, 0xf59e0b, 0xf43f5e];
const TRACK_LEFT_X = -6.2;
const TRACK_RIGHT_X = 6.2;
const CONVEYOR_Z = 1.65;
const CONVEYOR_Y = 0.72;
const CURVE_X0 = 0.6;
const CURVE_X1 = 6.2;
const CURVE_Z = -1.65;
const CURVE_BASE_Y = 0.56;
const CURVE_HEIGHT_SCALE = 1.35;
const TOWER_X0 = -5.6;
const TOWER_STEP_X = 1.45;
const TOWER_Z = -1.65;

function createShannonPlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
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
    ctx.fillText('NGUỒN TIN {A, B, C, D} & CÂY HUFFMAN', 36, 42);

    ctx.fillStyle = '#fbbf24';
    ctx.fillText('ĐƯỜNG CONG ENTROPY H(X) ≤ L_avg', 556, 42);

    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('BĂNG CHUYỀN NÉN BIT SỐ', 36, h - 22);

    ctx.fillStyle = '#34d399';
    ctx.fillText('KÊNH NHIỄU SHANNON–HARTLEY: C = B log₂(1 + SNR)', 460, h - 22);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export class ShannonBenchScene {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly isSoftwareGl: boolean;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly container: HTMLElement;

  private readonly staticDisposables: Array<{ dispose: () => void }> = [];

  private readonly barMeshes: THREE.Mesh[] = [];
  private readonly barCapMeshes: THREE.Mesh[] = [];
  private readonly hCursor: THREE.Mesh;
  private readonly lCursor: THREE.Mesh;
  private readonly channelGlowMat: THREE.MeshStandardMaterial;
  private readonly channelFillMesh: THREE.Mesh;

  private readonly tokenInstanced: THREE.InstancedMesh;
  private readonly bitInstanced: THREE.InstancedMesh;

  private camTargetPos = new THREE.Vector3(0, 6.2, 11.2);
  private camTargetLook = new THREE.Vector3(0, 1.35, 0);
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
    this.scene.fog = new THREE.FogExp2(0x060a13, 0.022);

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

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.9);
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

    const rimLight = new THREE.DirectionalLight(0x2dd4bf, 0.95);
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
    const plateTex = createShannonPlateTexture(maxAniso);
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

    // 1. Back-Left: 4 Probability & Surprisal Towers (A, B, C, D)
    const baseRingGeo = new THREE.CylinderGeometry(0.46, 0.52, 0.1, 24);
    const baseRingMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.85,
      roughness: 0.25,
    });
    const colGeo = new THREE.CylinderGeometry(0.32, 0.36, 1.0, 24);
    colGeo.translate(0, 0.5, 0); // bottom-center pivot
    const capGeo = new THREE.BoxGeometry(0.56, 0.14, 0.56);
    this.staticDisposables.push(baseRingGeo, baseRingMat, colGeo, capGeo);

    for (let i = 0; i < 4; i++) {
      const tx = TOWER_X0 + i * TOWER_STEP_X;
      const ring = new THREE.Mesh(baseRingGeo, baseRingMat);
      ring.position.set(tx, 0.53, TOWER_Z);
      this.scene.add(ring);

      const colMat = new THREE.MeshStandardMaterial({
        color: SYMBOL_COLORS[i],
        metalness: 0.42,
        roughness: 0.28,
        emissive: SYMBOL_COLORS[i],
        emissiveIntensity: 0.24,
      });
      const colMesh = new THREE.Mesh(colGeo, colMat);
      colMesh.position.set(tx, 0.58, TOWER_Z);
      colMesh.castShadow = true;
      this.scene.add(colMesh);

      const capMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: SYMBOL_COLORS[i],
        emissiveIntensity: 0.65,
        metalness: 0.6,
        roughness: 0.2,
      });
      const capMesh = new THREE.Mesh(capGeo, capMat);
      capMesh.position.set(tx, 1.2, TOWER_Z);
      this.scene.add(capMesh);

      this.barMeshes.push(colMesh);
      this.barCapMeshes.push(capMesh);
      this.staticDisposables.push(colMat, capMat);
    }

    // 2. Back-Right: 3D Shannon Entropy H(X) vs Huffman L_avg Curve
    const curveLen = SHANNON_CURVE.length;
    const hPts = SHANNON_CURVE.map(
      (pt) =>
        new THREE.Vector3(
          CURVE_X0 + pt.alpha * (CURVE_X1 - CURVE_X0),
          CURVE_BASE_Y + pt.entropy * CURVE_HEIGHT_SCALE,
          CURVE_Z,
        ),
    );
    const lPts = SHANNON_CURVE.map(
      (pt) =>
        new THREE.Vector3(
          CURVE_X0 + pt.alpha * (CURVE_X1 - CURVE_X0),
          CURVE_BASE_Y + pt.huffmanAvg * CURVE_HEIGHT_SCALE,
          CURVE_Z + 0.14,
        ),
    );

    const hCurve = new THREE.CatmullRomCurve3(hPts);
    const hTubeGeo = new THREE.TubeGeometry(hCurve, 80, 0.055, 10, false);
    const hTubeMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x14b8a6,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.4,
    });
    const hTube = new THREE.Mesh(hTubeGeo, hTubeMat);
    this.scene.add(hTube);

    const lCurve = new THREE.CatmullRomCurve3(lPts);
    const lTubeGeo = new THREE.TubeGeometry(lCurve, 80, 0.045, 10, false);
    const lTubeMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.72,
      roughness: 0.25,
      metalness: 0.4,
    });
    const lTube = new THREE.Mesh(lTubeGeo, lTubeMat);
    this.scene.add(lTube);

    // Forbidden compression curtain below H(X)
    const curtainPos = new Float32Array((curveLen - 1) * 6 * 3);
    for (let i = 0; i < curveLen - 1; i++) {
      const p0 = hPts[i];
      const p1 = hPts[i + 1];
      const base = i * 18;
      curtainPos[base] = p0.x; curtainPos[base + 1] = CURVE_BASE_Y; curtainPos[base + 2] = CURVE_Z;
      curtainPos[base + 3] = p1.x; curtainPos[base + 4] = CURVE_BASE_Y; curtainPos[base + 5] = CURVE_Z;
      curtainPos[base + 6] = p1.x; curtainPos[base + 7] = p1.y; curtainPos[base + 8] = CURVE_Z;

      curtainPos[base + 9] = p0.x; curtainPos[base + 10] = CURVE_BASE_Y; curtainPos[base + 11] = CURVE_Z;
      curtainPos[base + 12] = p1.x; curtainPos[base + 13] = p1.y; curtainPos[base + 14] = CURVE_Z;
      curtainPos[base + 15] = p0.x; curtainPos[base + 16] = p0.y; curtainPos[base + 17] = CURVE_Z;
    }
    const curtainGeo = new THREE.BufferGeometry();
    curtainGeo.setAttribute('position', new THREE.BufferAttribute(curtainPos, 3));
    curtainGeo.computeVertexNormals();
    const curtainMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const curtainMesh = new THREE.Mesh(curtainGeo, curtainMat);
    this.scene.add(curtainMesh);

    // 2.00-bit fixed horizontal reference rail
    const refLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(CURVE_X0, CURVE_BASE_Y + 2.0 * CURVE_HEIGHT_SCALE, CURVE_Z),
      new THREE.Vector3(CURVE_X1, CURVE_BASE_Y + 2.0 * CURVE_HEIGHT_SCALE, CURVE_Z),
    ]);
    const refLineMat = new THREE.LineBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.7,
    });
    this.scene.add(new THREE.Line(refLineGeo, refLineMat));

    const cursorGeo = new THREE.SphereGeometry(0.14, 20, 20);
    const hCursorMat = new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: 0x14b8a6,
      emissiveIntensity: 1.4,
    });
    const lCursorMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
    });
    this.hCursor = new THREE.Mesh(cursorGeo, hCursorMat);
    this.lCursor = new THREE.Mesh(cursorGeo, lCursorMat);
    this.scene.add(this.hCursor, this.lCursor);

    this.staticDisposables.push(
      hTubeGeo, hTubeMat, lTubeGeo, lTubeMat, curtainGeo, curtainMat,
      refLineGeo, refLineMat, cursorGeo, hCursorMat, lCursorMat,
    );

    // 3. Front Track: Digital Bit-Stream Conveyor & Shannon–Hartley Noisy Channel Conduit
    const railGeo = new THREE.BoxGeometry(12.8, 0.14, 0.95);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.8,
      roughness: 0.35,
    });
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(0, 0.56, CONVEYOR_Z);
    rail.receiveShadow = true;
    this.scene.add(rail);

    // Huffman Encoder Funnel Gate at x = -0.3
    const gateGeo = new THREE.TorusGeometry(0.68, 0.08, 16, 36);
    const gateMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x0d9488,
      emissiveIntensity: 0.55,
      metalness: 0.78,
      roughness: 0.22,
    });
    const gate = new THREE.Mesh(gateGeo, gateMat);
    gate.rotation.y = Math.PI / 2;
    gate.position.set(-0.3, CONVEYOR_Y + 0.22, CONVEYOR_Z);
    this.scene.add(gate);

    // Shannon–Hartley Channel Conduit cylinder on right half [x = 0.2 .. 5.8]
    const conduitGeo = new THREE.CylinderGeometry(0.46, 0.46, 5.6, 28, 1, true);
    conduitGeo.rotateZ(Math.PI / 2);
    this.channelGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const conduit = new THREE.Mesh(conduitGeo, this.channelGlowMat);
    conduit.position.set(3.0, CONVEYOR_Y + 0.22, CONVEYOR_Z);
    this.scene.add(conduit);

    // Inner Capacity Fill Bar (scales with C/B)
    const fillGeo = new THREE.BoxGeometry(5.3, 0.16, 0.24);
    const fillMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.75,
      roughness: 0.25,
    });
    this.channelFillMesh = new THREE.Mesh(fillGeo, fillMat);
    this.channelFillMesh.position.set(3.0, 0.68, CONVEYOR_Z - 0.58);
    this.scene.add(this.channelFillMesh);

    this.staticDisposables.push(
      railGeo, railMat, gateGeo, gateMat, conduitGeo, this.channelGlowMat, fillGeo, fillMat,
    );

    // Instanced Symbol Cubes (Left side before Huffman gate) & Bit Pulses (Right side)
    const tokGeo = new THREE.BoxGeometry(0.44, 0.44, 0.44);
    const tokMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.35,
    });
    this.tokenInstanced = new THREE.InstancedMesh(tokGeo, tokMat, 24);
    this.tokenInstanced.frustumCulled = false;
    this.scene.add(this.tokenInstanced);

    const bitGeo = new THREE.BoxGeometry(0.22, 0.24, 0.24);
    const bitMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x1e293b,
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.45,
    });
    this.bitInstanced = new THREE.InstancedMesh(bitGeo, bitMat, 72);
    this.bitInstanced.frustumCulled = false;
    this.scene.add(this.bitInstanced);

    this.staticDisposables.push(tokGeo, tokMat, bitGeo, bitMat);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setCameraPreset(preset: ShannonCameraPreset) {
    if (preset === '3d-iso') {
      this.camTargetPos.set(0, 6.2, 11.2);
      this.camTargetLook.set(0, 1.35, 0);
    } else if (preset === 'front') {
      this.camTargetPos.set(0, 3.2, 13.0);
      this.camTargetLook.set(0, 1.4, 0);
    } else {
      this.camTargetPos.set(0, 12.6, 1.6);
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

  public update(state: ShannonFrameState, dt: number): ShannonProjectedLabel[] {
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

    // Update 4 probability towers
    for (let i = 0; i < 4; i++) {
      const h = Math.max(0.14, state.probs[i] * 3.1);
      this.barMeshes[i].scale.y = h;
      this.barCapMeshes[i].position.y = 0.58 + h + 0.09;
    }

    // Update H(X) and L_avg cursor beads
    const cx = CURVE_X0 + state.alpha * (CURVE_X1 - CURVE_X0);
    this.hCursor.position.set(cx, CURVE_BASE_Y + state.entropy * CURVE_HEIGHT_SCALE, CURVE_Z);
    this.lCursor.position.set(
      cx,
      CURVE_BASE_Y + state.huffmanAvg * CURVE_HEIGHT_SCALE,
      CURVE_Z + 0.14,
    );

    // Update Channel Capacity glow & indicator bar
    const capRatio = Math.min(1, state.capacityPerHz / 8.0);
    this.channelFillMesh.scale.x = Math.max(0.08, capRatio);
    this.channelFillMesh.position.x = 0.35 + 2.65 * Math.max(0.08, capRatio);
    const canTransmitClean = state.capacityPerHz >= state.huffmanAvg;
    this.channelGlowMat.color.setHex(canTransmitClean ? 0x38bdf8 : 0xf43f5e);
    this.channelGlowMat.emissive.setHex(canTransmitClean ? 0x0284c7 : 0xe11d48);

    // Update conveyor symbol blocks (phase < 0.48) and compressed bit packets (phase >= 0.48)
    let tokIdx = 0;
    let bitIdx = 0;
    const colorTmp = new THREE.Color();

    for (const tok of state.stream) {
      const xWorld = TRACK_LEFT_X + tok.phase * (TRACK_RIGHT_X - TRACK_LEFT_X);
      const symIdx = SYMBOLS.indexOf(tok.symbol);
      if (xWorld < -0.3 && tokIdx < 24) {
        _scale.set(1, 1, 1);
        _vec3.set(xWorld, CONVEYOR_Y + 0.22, CONVEYOR_Z);
        _mat4.compose(_vec3, _quat, _scale);
        this.tokenInstanced.setMatrixAt(tokIdx, _mat4);
        colorTmp.setHex(SYMBOL_COLORS[symIdx]);
        this.tokenInstanced.setColorAt(tokIdx, colorTmp);
        tokIdx++;
      } else if (xWorld >= -0.3) {
        const bits = tok.huffmanCode;
        const nBits = bits.length;
        for (let b = 0; b < nBits && bitIdx < 72; b++) {
          const offsetX = (b - (nBits - 1) * 0.5) * 0.27;
          const isOne = bits[b] === '1';
          _scale.set(1, isOne ? 1.45 : 0.72, 1);
          _vec3.set(xWorld + offsetX, CONVEYOR_Y + (isOne ? 0.26 : 0.16), CONVEYOR_Z);
          _mat4.compose(_vec3, _quat, _scale);
          this.bitInstanced.setMatrixAt(bitIdx, _mat4);
          colorTmp.setHex(isOne ? 0xfacc15 : 0x2dd4bf);
          this.bitInstanced.setColorAt(bitIdx, colorTmp);
          bitIdx++;
        }
      }
    }
    this.tokenInstanced.count = tokIdx;
    this.tokenInstanced.instanceMatrix.needsUpdate = true;
    if (this.tokenInstanced.instanceColor) this.tokenInstanced.instanceColor.needsUpdate = true;

    this.bitInstanced.count = bitIdx;
    this.bitInstanced.instanceMatrix.needsUpdate = true;
    if (this.bitInstanced.instanceColor) this.bitInstanced.instanceColor.needsUpdate = true;

    this.renderer.render(this.scene, this.camera);

    const pA = this.project(TOWER_X0, 0.58 + Math.max(0.14, state.probs[0] * 3.1) + 0.36, TOWER_Z);
    const pB = this.project(TOWER_X0 + TOWER_STEP_X, 0.58 + Math.max(0.14, state.probs[1] * 3.1) + 0.36, TOWER_Z);
    const pC = this.project(TOWER_X0 + TOWER_STEP_X * 2, 0.58 + Math.max(0.14, state.probs[2] * 3.1) + 0.36, TOWER_Z);
    const pD = this.project(TOWER_X0 + TOWER_STEP_X * 3, 0.58 + Math.max(0.14, state.probs[3] * 3.1) + 0.36, TOWER_Z);
    const pEnt = this.project(cx, CURVE_BASE_Y + state.huffmanAvg * CURVE_HEIGHT_SCALE + 0.45, CURVE_Z);
    const pChan = this.project(3.0, CONVEYOR_Y + 0.92, CONVEYOR_Z);

    return [
      { id: 'symA', ...pA, text: `A: ${state.codes.A} (${(state.probs[0] * 100).toFixed(0)}%)` },
      { id: 'symB', ...pB, text: `B: ${state.codes.B} (${(state.probs[1] * 100).toFixed(0)}%)` },
      { id: 'symC', ...pC, text: `C: ${state.codes.C} (${(state.probs[2] * 100).toFixed(0)}%)` },
      { id: 'symD', ...pD, text: `D: ${state.codes.D} (${(state.probs[3] * 100).toFixed(0)}%)` },
      {
        id: 'entropyNode',
        ...pEnt,
        text: `H=${state.entropy.toFixed(2)} ≤ L_avg=${state.huffmanAvg.toFixed(2)}`,
      },
      {
        id: 'channelNode',
        ...pChan,
        text: `C/B = ${state.capacityPerHz.toFixed(2)} b/s/Hz`,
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
