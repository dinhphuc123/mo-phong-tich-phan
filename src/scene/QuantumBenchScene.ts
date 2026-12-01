import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BENCH_LENGTH,
  BENCH_TOP_Y,
  createDetectorAssembly,
  createEmitterAssembly,
  createOpticalBench,
  DisposableRig,
} from './opticalBench';
import { Schrodinger1DSolver } from '../physics/schrodinger1d';

export type CameraPreset = 'overview' | 'side' | 'helix' | 'top';

export interface SceneDisplayOptions {
  showDensity: boolean;
  showHelix: boolean;
  showComponents: boolean;
  showDispersionMarkers: boolean;
}

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _color = new THREE.Color();
const _cLow = new THREE.Color(0x0c4a6e);
const _cMid = new THREE.Color(0x38bdf8);
const _cHigh = new THREE.Color(0xfde047);

const DENSITY_SCALE = 19.0;
const HELIX_AXIS_Y = BENCH_TOP_Y + 7.6;
const HELIX_SCALE = 3.2;
const COMP_BASE_Y = BENCH_TOP_Y + 0.04;
const COMP_SCALE = 2.6;

interface CameraTargetPose {
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<CameraPreset, CameraTargetPose> = {
  overview: { position: [2, 12.5, 29], target: [0, 3.6, 0] },
  side: { position: [0, 5.2, 34], target: [0, 4.0, 0] },
  helix: { position: [-22, 10.2, 14], target: [4, 7.6, 0] },
  top: { position: [0, 38, 6], target: [0, 1.5, 0] },
};

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class QuantumBenchScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private readonly container: HTMLElement;
  private readonly rigs: DisposableRig[] = [];
  private readonly emitterRig: DisposableRig;
  private readonly envTexture: THREE.Texture;

  // Dynamic wavefunction geometries & materials
  private readonly n: number;
  private readonly densityGeo: THREE.BufferGeometry;
  private readonly densityMesh: THREE.Mesh;
  private readonly ridgeGeo: THREE.BufferGeometry;
  private readonly ridgeLine: THREE.Line;

  private readonly helixRibbonGeo: THREE.BufferGeometry;
  private readonly helixRibbonMesh: THREE.Mesh;
  private readonly helixLineGeo: THREE.BufferGeometry;
  private readonly helixLine: THREE.Line;
  private readonly helixAxisLine: THREE.Line;

  private readonly reLineGeo: THREE.BufferGeometry;
  private readonly reLine: THREE.Line;
  private readonly imLineGeo: THREE.BufferGeometry;
  private readonly imLine: THREE.Line;

  private readonly potentialGeo: THREE.BufferGeometry;
  private readonly potentialMesh: THREE.Mesh;

  private readonly markerGroup: THREE.Group;
  private readonly leftMarker: THREE.Mesh;
  private readonly rightMarker: THREE.Mesh;
  private readonly spanBar: THREE.Mesh;

  private readonly disposables: Array<{ dispose: () => void }> = [];

  // Damped camera transition state
  private activeCameraGoal: CameraTargetPose | null = null;

  private onContextLostCb?: () => void;
  private onContextRestoredCb?: () => void;

  constructor(
    container: HTMLElement,
    n: number,
    callbacks?: { onContextLost?: () => void; onContextRestored?: () => void },
  ) {
    this.container = container;
    this.n = n;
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
    this.scene.fog = new THREE.FogExp2(0x080c14, 0.0085);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 220);
    this.camera.position.set(...CAMERA_PRESETS.overview.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...CAMERA_PRESETS.overview.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 68;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.addEventListener('start', () => {
      // Cancel scripted camera transition when user interacts
      this.activeCameraGoal = null;
    });

    // Studio Environment Map (RoomEnvironment + PMREMGenerator)
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();

    // 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0b101b, 0.85);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    keyLight.position.set(16, 28, 18);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 85;
    keyLight.shadow.camera.left = -35;
    keyLight.shadow.camera.right = 35;
    keyLight.shadow.camera.top = 18;
    keyLight.shadow.camera.bottom = -18;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-22, 16, -24);
    this.scene.add(rimLight);

    // Subtle studio floor
    const floorGeo = new THREE.PlaneGeometry(240, 240);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x090e18,
      metalness: 0.12,
      roughness: 0.88,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);
    this.disposables.push(floorGeo, floorMat);

    // Composite Multi-Part Laboratory Equipment
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const bench = createOpticalBench(maxAniso);
    const emitter = createEmitterAssembly(this.isSoftwareGl);
    const detector = createDetectorAssembly();
    this.emitterRig = emitter;
    this.rigs.push(bench, emitter, detector);
    this.scene.add(bench.group, emitter.group, detector.group);

    // 1. Probability Density |ψ(x,t)|² Curtain + Ridge
    this.densityGeo = this.createStripGeometry(n);
    const densityMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      roughness: 0.28,
      metalness: 0.12,
      side: THREE.DoubleSide,
      emissive: 0x075985,
      emissiveIntensity: 0.35,
    });
    this.densityMesh = new THREE.Mesh(this.densityGeo, densityMat);
    this.densityMesh.frustumCulled = false;
    this.scene.add(this.densityMesh);
    this.disposables.push(this.densityGeo, densityMat);

    this.ridgeGeo = this.createLineGeometry(n);
    const ridgeMat = new THREE.LineBasicMaterial({ color: 0xe0f2fe });
    this.ridgeLine = new THREE.Line(this.ridgeGeo, ridgeMat);
    this.ridgeLine.frustumCulled = false;
    this.scene.add(this.ridgeLine);
    this.disposables.push(this.ridgeGeo, ridgeMat);

    // 2. 3D Complex Phase Helix (Re ψ, Im ψ) + Phase Ribbon
    this.helixRibbonGeo = this.createStripGeometry(n);
    const helixRibbonMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.45,
      roughness: 0.35,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    this.helixRibbonMesh = new THREE.Mesh(this.helixRibbonGeo, helixRibbonMat);
    this.helixRibbonMesh.frustumCulled = false;
    this.scene.add(this.helixRibbonMesh);
    this.disposables.push(this.helixRibbonGeo, helixRibbonMat);

    this.helixLineGeo = this.createLineGeometry(n);
    const helixLineMat = new THREE.LineBasicMaterial({ color: 0xfde047 });
    this.helixLine = new THREE.Line(this.helixLineGeo, helixLineMat);
    this.helixLine.frustumCulled = false;
    this.scene.add(this.helixLine);
    this.disposables.push(this.helixLineGeo, helixLineMat);

    const axisPts = [
      new THREE.Vector3(-BENCH_LENGTH / 2, HELIX_AXIS_Y, 0),
      new THREE.Vector3(BENCH_LENGTH / 2, HELIX_AXIS_Y, 0),
    ];
    const axisGeo = new THREE.BufferGeometry().setFromPoints(axisPts);
    const axisMat = new THREE.LineBasicMaterial({
      color: 0x475569,
      transparent: true,
      opacity: 0.55,
    });
    this.helixAxisLine = new THREE.Line(axisGeo, axisMat);
    this.scene.add(this.helixAxisLine);
    this.disposables.push(axisGeo, axisMat);

    // 3. Re(ψ) and Im(ψ) Projections along front/back deck
    this.reLineGeo = this.createLineGeometry(n);
    const reMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
    });
    this.reLine = new THREE.Line(this.reLineGeo, reMat);
    this.reLine.frustumCulled = false;
    this.scene.add(this.reLine);
    this.disposables.push(this.reLineGeo, reMat);

    this.imLineGeo = this.createLineGeometry(n);
    const imMat = new THREE.LineBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
    });
    this.imLine = new THREE.Line(this.imLineGeo, imMat);
    this.imLine.frustumCulled = false;
    this.scene.add(this.imLine);
    this.disposables.push(this.imLineGeo, imMat);

    // 4. Potential V(x) Translucent Surface
    this.potentialGeo = this.createStripGeometry(n);
    const potentialMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.28,
      roughness: 0.2,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.potentialMesh = new THREE.Mesh(this.potentialGeo, potentialMat);
    this.potentialMesh.frustumCulled = false;
    this.scene.add(this.potentialMesh);
    this.disposables.push(this.potentialGeo, potentialMat);

    // 5. Dispersion Width Markers (<x> ± σ_x(t))
    this.markerGroup = new THREE.Group();
    const postGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.4, 12);
    const markerMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.85,
      roughness: 0.3,
    });
    const barGeo = new THREE.BoxGeometry(1, 0.04, 0.08);
    this.leftMarker = new THREE.Mesh(postGeo, markerMat);
    this.rightMarker = new THREE.Mesh(postGeo, markerMat);
    this.spanBar = new THREE.Mesh(barGeo, markerMat);
    this.leftMarker.position.set(0, BENCH_TOP_Y + 0.72, 1.85);
    this.rightMarker.position.set(0, BENCH_TOP_Y + 0.72, 1.85);
    this.spanBar.position.set(0, BENCH_TOP_Y + 0.08, 1.85);
    this.markerGroup.add(this.leftMarker, this.rightMarker, this.spanBar);
    this.scene.add(this.markerGroup);
    this.disposables.push(postGeo, barGeo, markerMat);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private createStripGeometry(n: number): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(n * 2 * 3);
    const colors = new Float32Array(n * 2 * 3);
    const indices: number[] = [];

    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = (i + 1) * 2;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }

  private createLineGeometry(n: number): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    return geo;
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.activeCameraGoal = CAMERA_PRESETS[preset];
  }

  public resize(): void {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  public update(
    solver: Schrodinger1DSolver,
    options: SceneDisplayOptions,
    meanX: number,
    sigmaX: number,
    dt: number,
  ): void {
    // Move emitter smoothly to initial x0
    this.emitterRig.group.position.x = solver.params.x0 - 0.9;

    // Visibility toggles
    this.densityMesh.visible = options.showDensity;
    this.ridgeLine.visible = options.showDensity;
    this.helixRibbonMesh.visible = options.showHelix;
    this.helixLine.visible = options.showHelix;
    this.helixAxisLine.visible = options.showHelix;
    this.reLine.visible = options.showComponents;
    this.imLine.visible = options.showComponents;
    this.markerGroup.visible = options.showDispersionMarkers;
    this.potentialMesh.visible = solver.params.potential !== 'free';

    const n = this.n;
    const xArr = solver.x;
    const densArr = solver.density;
    const reArr = solver.psiRe;
    const imArr = solver.psiIm;
    const vArr = solver.V;

    // Find max density for color normalization
    let peak = 0.05;
    for (let i = 0; i < n; i++) {
      if (densArr[i] > peak) peak = densArr[i];
    }

    const densityPos = this.densityGeo.attributes.position as THREE.BufferAttribute;
    const densityCol = this.densityGeo.attributes.color as THREE.BufferAttribute;
    const ridgePos = this.ridgeGeo.attributes.position as THREE.BufferAttribute;

    const helixRibPos = this.helixRibbonGeo.attributes.position as THREE.BufferAttribute;
    const helixRibCol = this.helixRibbonGeo.attributes.color as THREE.BufferAttribute;
    const helixLinePos = this.helixLineGeo.attributes.position as THREE.BufferAttribute;

    const rePos = this.reLineGeo.attributes.position as THREE.BufferAttribute;
    const imPos = this.imLineGeo.attributes.position as THREE.BufferAttribute;
    const potPos = this.potentialGeo.attributes.position as THREE.BufferAttribute;

    const baseY = BENCH_TOP_Y + 0.02;

    for (let i = 0; i < n; i++) {
      const xi = xArr[i];
      const p = densArr[i];
      const h = p * DENSITY_SCALE;

      // Probability density curtain
      const i0 = i * 2;
      const i1 = i0 + 1;
      densityPos.setXYZ(i0, xi, baseY, 0);
      densityPos.setXYZ(i1, xi, baseY + h, 0);
      ridgePos.setXYZ(i, xi, baseY + h + 0.02, 0);

      // Perceptual scientific color ramp
      const normP = Math.min(1, p / Math.max(peak, 0.12));
      if (normP < 0.5) {
        _color.copy(_cLow).lerp(_cMid, normP * 2);
      } else {
        _color.copy(_cMid).lerp(_cHigh, (normP - 0.5) * 2);
      }
      densityCol.setXYZ(i0, _cLow.r * 0.4, _cLow.g * 0.4, _cLow.b * 0.5);
      densityCol.setXYZ(i1, _color.r, _color.g, _color.b);

      // 3D Complex Wavefunction Helix
      const re = reArr[i];
      const im = imArr[i];
      const hy = HELIX_AXIS_Y + re * HELIX_SCALE;
      const hz = im * HELIX_SCALE;
      helixRibPos.setXYZ(i0, xi, HELIX_AXIS_Y, 0);
      helixRibPos.setXYZ(i1, xi, hy, hz);
      helixLinePos.setXYZ(i, xi, hy, hz);

      const phaseNorm = (Math.atan2(im, re) + Math.PI) / (2 * Math.PI);
      _color.setHSL((0.55 + phaseNorm * 0.35) % 1, 0.85, 0.58);
      helixRibCol.setXYZ(i0, 0.15, 0.25, 0.4);
      helixRibCol.setXYZ(i1, _color.r, _color.g, _color.b);

      // Auxiliary Re(ψ) and Im(ψ) projections
      rePos.setXYZ(i, xi, COMP_BASE_Y + 0.85 + re * COMP_SCALE, -1.65);
      imPos.setXYZ(i, xi, COMP_BASE_Y + 0.85 + im * COMP_SCALE, 1.65);

      // Potential V(x) curtain
      if (solver.params.potential !== 'free') {
        const vh = Math.min(6.2, vArr[i] * 1.45);
        potPos.setXYZ(i0, xi, baseY, 0.04);
        potPos.setXYZ(i1, xi, baseY + vh, 0.04);
      }
    }

    densityPos.needsUpdate = true;
    densityCol.needsUpdate = true;
    ridgePos.needsUpdate = true;
    this.densityGeo.computeVertexNormals();

    helixRibPos.needsUpdate = true;
    helixRibCol.needsUpdate = true;
    helixLinePos.needsUpdate = true;

    rePos.needsUpdate = true;
    imPos.needsUpdate = true;

    if (solver.params.potential !== 'free') {
      potPos.needsUpdate = true;
      this.potentialGeo.computeVertexNormals();
    }

    // Update <x> ± σ_x(t) caliper markers
    const leftX = THREE.MathUtils.clamp(meanX - sigmaX, -29.5, 29.5);
    const rightX = THREE.MathUtils.clamp(meanX + sigmaX, -29.5, 29.5);
    const spanW = Math.max(0.15, rightX - leftX);
    this.leftMarker.position.x = leftX;
    this.rightMarker.position.x = rightX;
    this.spanBar.position.x = (leftX + rightX) * 0.5;
    this.spanBar.scale.x = spanW;

    // Damped camera preset transitions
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
      if (dist < 0.05) {
        this.activeCameraGoal = null;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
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
    this.rigs.forEach((r) => r.dispose());
    this.disposables.forEach((d) => d.dispose());
    this.envTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
