import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  MAXWELL_N,
  MAXWELL_SLAB_START,
  MAXWELL_SRC_IDX,
  MaxwellMediumKind,
  MaxwellSolver,
} from '../physics/maxwellProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type MaxwellCameraPreset = '3d-em' | 'side-e' | 'top-b';

export interface MaxwellProjectedLabel {
  id: 'eVec' | 'bVec' | 'sVec' | 'antenna' | 'dielectric';
  x: number;
  y: number;
  visible: boolean;
  opacity: number;
  text?: string;
}

const _vec3 = new THREE.Vector3();
const _dummy = new THREE.Object3D();

const X_MIN = -8.6;
const X_MAX = 8.6;
const AXIS_Y = 4.25;
const AMP_SCALE = 1.75;
const NUM_ARROWS = 65;

function idxToWorldX(i: number): number {
  return X_MIN + (i / (MAXWELL_N - 1)) * (X_MAX - X_MIN);
}

function createFieldArrowGeo(): THREE.BufferGeometry {
  // Unit shaft + cone pointing along +Y from y=0 to y=1
  const shape = new THREE.Shape();
  shape.moveTo(-0.022, 0.0);
  shape.lineTo(0.022, 0.0);
  shape.lineTo(0.022, 0.74);
  shape.lineTo(0.068, 0.74);
  shape.lineTo(0.0, 1.0);
  shape.lineTo(-0.068, 0.74);
  shape.lineTo(-0.022, 0.74);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.024, bevelEnabled: false });
  geo.translate(0, 0, -0.012);
  return geo;
}

function createOpticalScaleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 26; i++) {
      const px = (i / 26) * w;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, i % 5 === 0 ? 44 : 24);
      ctx.stroke();
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillText('CHÂN KHÔNG (n = 1.0, v = c)', 180, 90);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('ĐIỆN MÔI (n = 1.5, v = c/1.5)', 640, 90);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export class MaxwellBenchScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private readonly container: HTMLElement;
  private readonly envTexture: THREE.Texture;
  private readonly staticDisposables: Array<{ dispose: () => void }> = [];

  private readonly eCurveGeo: THREE.BufferGeometry;
  private readonly bCurveGeo: THREE.BufferGeometry;
  private readonly eCurtainGeo: THREE.BufferGeometry;
  private readonly bCurtainGeo: THREE.BufferGeometry;
  private readonly eArrowsMesh: THREE.InstancedMesh;
  private readonly bArrowsMesh: THREE.InstancedMesh;
  private readonly poyntingBarsMesh: THREE.InstancedMesh;
  private readonly antennaGroup: THREE.Group;
  private readonly antennaFeedMat: THREE.MeshStandardMaterial;
  private readonly dielectricGroup: THREE.Group;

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
    this.renderer.toneMappingExposure = 1.1;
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
    this.camera.position.set(-6.5, 6.9, 13.8);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.2, 4.0, 0);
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

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.95);
    keyLight.position.set(10, 18, 14);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 55;
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.0);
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
    const scaleTex = createOpticalScaleTexture(maxAniso);
    this.staticDisposables.push(brushedMap, shadowTex, scaleTex);

    // Contact shadow + Studio Optical Bench Plinth
    const shadowGeo = new THREE.PlaneGeometry(20.5, 6.4);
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

    const plinthGeo = new THREE.BoxGeometry(18.2, 0.44, 4.4);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x161f30,
      metalness: 0.75,
      roughness: 0.46,
      roughnessMap: brushedMap,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(0, 0.22, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.scene.add(plinth);
    this.staticDisposables.push(plinthGeo, plinthMat);

    // Optical scale plate on bench top
    const scaleGeo = new THREE.PlaneGeometry(X_MAX - X_MIN, 1.45);
    scaleGeo.rotateX(-Math.PI / 2);
    const scaleMat = new THREE.MeshStandardMaterial({
      map: scaleTex,
      roughness: 0.5,
      metalness: 0.15,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const scalePlate = new THREE.Mesh(scaleGeo, scaleMat);
    scalePlate.position.set(0, 0.45, 1.25);
    this.scene.add(scalePlate);
    this.staticDisposables.push(scaleGeo, scaleMat);

    // Central propagation axis rod & end stanchions
    const railGeo = new THREE.CylinderGeometry(0.032, 0.032, X_MAX - X_MIN, 16);
    railGeo.rotateZ(Math.PI / 2);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.85,
      roughness: 0.25,
    });
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(0, AXIS_Y, 0);
    this.scene.add(rail);
    this.staticDisposables.push(railGeo, railMat);

    const stanchionGeo = new THREE.CylinderGeometry(0.09, 0.14, AXIS_Y - 0.44, 16);
    const stanchionMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.8,
      roughness: 0.35,
    });
    for (const sx of [X_MIN, X_MAX]) {
      const st = new THREE.Mesh(stanchionGeo, stanchionMat);
      st.position.set(sx, 0.44 + (AXIS_Y - 0.44) * 0.5, 0);
      st.castShadow = true;
      this.scene.add(st);
    }
    this.staticDisposables.push(stanchionGeo, stanchionMat);

    // Composite 4-part Copper Dipole Antenna at source
    this.antennaGroup = new THREE.Group();
    const srcX = idxToWorldX(MAXWELL_SRC_IDX);
    const antBaseGeo = new THREE.CylinderGeometry(0.24, 0.3, 0.4, 24);
    const antBaseMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.72,
      roughness: 0.35,
    });
    const antBase = new THREE.Mesh(antBaseGeo, antBaseMat);
    antBase.position.y = 0.64;

    const antMastGeo = new THREE.CylinderGeometry(0.045, 0.06, AXIS_Y - 0.84, 16);
    const antMast = new THREE.Mesh(antMastGeo, antBaseMat);
    antMast.position.y = 0.84 + (AXIS_Y - 0.84) * 0.5;

    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.9,
      roughness: 0.22,
    });
    const rodGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.1, 16);
    const topRod = new THREE.Mesh(rodGeo, copperMat);
    topRod.position.y = AXIS_Y + 0.72;
    const botRod = new THREE.Mesh(rodGeo, copperMat);
    botRod.position.y = AXIS_Y - 0.72;

    const feedGeo = new THREE.SphereGeometry(0.14, 20, 20);
    this.antennaFeedMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.8,
      roughness: 0.2,
      metalness: 0.3,
    });
    const feedCore = new THREE.Mesh(feedGeo, this.antennaFeedMat);
    feedCore.position.y = AXIS_Y;

    this.antennaGroup.add(antBase, antMast, topRod, botRod, feedCore);
    this.antennaGroup.position.set(srcX, 0, 0);
    this.scene.add(this.antennaGroup);
    this.staticDisposables.push(
      antBaseGeo,
      antBaseMat,
      antMastGeo,
      copperMat,
      rodGeo,
      feedGeo,
      this.antennaFeedMat,
    );

    // Translucent Sapphire Dielectric Glass Slab (x >= MAXWELL_SLAB_START)
    this.dielectricGroup = new THREE.Group();
    const slabX0 = idxToWorldX(MAXWELL_SLAB_START);
    const slabW = X_MAX - slabX0;
    const slabH = 4.6;
    const slabD = 4.2;
    const slabGeo = new THREE.BoxGeometry(slabW, slabH, slabD);
    const slabMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e40af,
      transmission: this.isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: this.isSoftwareGl ? 0.34 : 0.42,
      depthWrite: false,
      roughness: 0.14,
      metalness: 0.05,
      ior: 1.5,
      clearcoat: 1.0,
    });
    const slabMesh = new THREE.Mesh(slabGeo, slabMat);
    const slabEdgesGeo = new THREE.EdgesGeometry(slabGeo);
    const slabEdgesMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
    });
    const slabEdges = new THREE.LineSegments(slabEdgesGeo, slabEdgesMat);
    this.dielectricGroup.add(slabMesh, slabEdges);
    this.dielectricGroup.position.set(slabX0 + slabW * 0.5, AXIS_Y, 0);
    this.scene.add(this.dielectricGroup);
    this.staticDisposables.push(slabGeo, slabMat, slabEdgesGeo, slabEdgesMat);

    // 3D Electric Field Curve (Y-axis) & Curtain
    this.eCurveGeo = new THREE.BufferGeometry();
    this.eCurveGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(MAXWELL_N * 3), 3),
    );
    const eCurveMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    const eCurveLine = new THREE.Line(this.eCurveGeo, eCurveMat);
    eCurveLine.frustumCulled = false;

    this.eCurtainGeo = new THREE.BufferGeometry();
    this.eCurtainGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(MAXWELL_N * 2 * 3), 3),
    );
    const eIndices: number[] = [];
    for (let i = 0; i < MAXWELL_N - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      eIndices.push(a, b, c, b, d, c);
    }
    this.eCurtainGeo.setIndex(eIndices);
    const eCurtainMat = new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const eCurtainMesh = new THREE.Mesh(this.eCurtainGeo, eCurtainMat);
    eCurtainMesh.frustumCulled = false;
    this.scene.add(eCurtainMesh, eCurveLine);
    this.staticDisposables.push(this.eCurveGeo, eCurveMat, this.eCurtainGeo, eCurtainMat);

    // 3D Magnetic Field Curve (Z-axis) & Curtain
    this.bCurveGeo = new THREE.BufferGeometry();
    this.bCurveGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(MAXWELL_N * 3), 3),
    );
    const bCurveMat = new THREE.LineBasicMaterial({ color: 0xfb923c });
    const bCurveLine = new THREE.Line(this.bCurveGeo, bCurveMat);
    bCurveLine.frustumCulled = false;

    this.bCurtainGeo = new THREE.BufferGeometry();
    this.bCurtainGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(MAXWELL_N * 2 * 3), 3),
    );
    this.bCurtainGeo.setIndex(eIndices);
    const bCurtainMat = new THREE.MeshBasicMaterial({
      color: 0xea580c,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const bCurtainMesh = new THREE.Mesh(this.bCurtainGeo, bCurtainMat);
    bCurtainMesh.frustumCulled = false;
    this.scene.add(bCurtainMesh, bCurveLine);
    this.staticDisposables.push(this.bCurveGeo, bCurveMat, this.bCurtainGeo, bCurtainMat);

    // Instanced E and B Field Vector Arrows
    const arrowGeo = createFieldArrowGeo();
    const eArrowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.3,
    });
    const bArrowMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xc2410c,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.3,
    });
    this.eArrowsMesh = new THREE.InstancedMesh(arrowGeo, eArrowMat, NUM_ARROWS);
    this.bArrowsMesh = new THREE.InstancedMesh(arrowGeo, bArrowMat, NUM_ARROWS);
    this.eArrowsMesh.frustumCulled = false;
    this.bArrowsMesh.frustumCulled = false;
    this.scene.add(this.eArrowsMesh, this.bArrowsMesh);
    this.staticDisposables.push(arrowGeo, eArrowMat, bArrowMat);

    // Instanced Poynting Energy Flux Bars along lower optical bench
    const pBarGeo = new THREE.BoxGeometry(0.16, 1.0, 0.24);
    pBarGeo.translate(0, 0.5, 0);
    const pBarMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.3,
    });
    this.poyntingBarsMesh = new THREE.InstancedMesh(pBarGeo, pBarMat, NUM_ARROWS);
    this.poyntingBarsMesh.frustumCulled = false;
    this.scene.add(this.poyntingBarsMesh);
    this.staticDisposables.push(pBarGeo, pBarMat);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setCameraPreset(preset: MaxwellCameraPreset): void {
    if (preset === '3d-em') {
      this.activeCameraGoal = {
        position: [-6.5, 6.9, 13.8],
        target: [0.2, 4.0, 0],
      };
    } else if (preset === 'side-e') {
      this.activeCameraGoal = {
        position: [0.0, 4.1, 16.5],
        target: [0.0, 4.0, 0],
      };
    } else {
      this.activeCameraGoal = {
        position: [0.0, 15.8, 3.2],
        target: [0.0, 4.0, 0],
      };
    }
  }

  public update(
    solver: MaxwellSolver,
    medium: MaxwellMediumKind,
    showVectors: boolean,
    showPoynting: boolean,
    dt: number,
  ): MaxwellProjectedLabel[] {
    const { ey, bz, poynting, params } = solver;
    this.antennaGroup.visible = params.source === 'dipole';
    this.dielectricGroup.visible = medium === 'dielectric';

    const srcAmp = Math.min(1.5, Math.abs(ey[MAXWELL_SRC_IDX]));
    this.antennaFeedMat.emissiveIntensity = 0.4 + srcAmp * 1.4;

    const eLineAttr = this.eCurveGeo.attributes.position as THREE.BufferAttribute;
    const bLineAttr = this.bCurveGeo.attributes.position as THREE.BufferAttribute;
    const eCurtAttr = this.eCurtainGeo.attributes.position as THREE.BufferAttribute;
    const bCurtAttr = this.bCurtainGeo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < MAXWELL_N; i++) {
      const wx = idxToWorldX(i);
      const eVal = ey[i] * AMP_SCALE;
      const bVal = bz[i] * AMP_SCALE;

      eLineAttr.setXYZ(i, wx, AXIS_Y + eVal, 0);
      bLineAttr.setXYZ(i, wx, AXIS_Y, bVal);

      eCurtAttr.setXYZ(i * 2, wx, AXIS_Y, 0);
      eCurtAttr.setXYZ(i * 2 + 1, wx, AXIS_Y + eVal, 0);

      bCurtAttr.setXYZ(i * 2, wx, AXIS_Y, 0);
      bCurtAttr.setXYZ(i * 2 + 1, wx, AXIS_Y, bVal);
    }
    eLineAttr.needsUpdate = true;
    bLineAttr.needsUpdate = true;
    eCurtAttr.needsUpdate = true;
    bCurtAttr.needsUpdate = true;

    // Update orthogonal E (Y-axis) and B (Z-axis) vector arrows
    this.eArrowsMesh.visible = showVectors;
    this.bArrowsMesh.visible = showVectors;
    if (showVectors) {
      for (let a = 0; a < NUM_ARROWS; a++) {
        const idx = Math.round((a / (NUM_ARROWS - 1)) * (MAXWELL_N - 1));
        const wx = idxToWorldX(idx);
        const eVal = ey[idx] * AMP_SCALE;
        const bVal = bz[idx] * AMP_SCALE;

        // Electric field arrow along +Y or -Y
        _dummy.position.set(wx, AXIS_Y, 0);
        _dummy.rotation.set(eVal >= 0 ? 0 : Math.PI, 0, 0);
        const eLen = Math.abs(eVal);
        _dummy.scale.set(eLen > 0.04 ? 1 : 0, eLen, eLen > 0.04 ? 1 : 0);
        _dummy.updateMatrix();
        this.eArrowsMesh.setMatrixAt(a, _dummy.matrix);

        // Magnetic field arrow along +Z or -Z (orthogonal to Y!)
        _dummy.position.set(wx, AXIS_Y, 0);
        _dummy.rotation.set(bVal >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5, 0, 0);
        const bLen = Math.abs(bVal);
        _dummy.scale.set(bLen > 0.04 ? 1 : 0, bLen, bLen > 0.04 ? 1 : 0);
        _dummy.updateMatrix();
        this.bArrowsMesh.setMatrixAt(a, _dummy.matrix);
      }
      this.eArrowsMesh.instanceMatrix.needsUpdate = true;
      this.bArrowsMesh.instanceMatrix.needsUpdate = true;
    }

    // Update Poynting flux bars along bench top
    this.poyntingBarsMesh.visible = showPoynting;
    if (showPoynting) {
      for (let a = 0; a < NUM_ARROWS; a++) {
        const idx = Math.round((a / (NUM_ARROWS - 1)) * (MAXWELL_N - 1));
        const wx = idxToWorldX(idx);
        const sVal = Math.max(0.02, Math.abs(poynting[idx]) * 1.4);
        _dummy.position.set(wx, 0.45, -0.45);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, Math.min(1.7, sVal), 1);
        _dummy.updateMatrix();
        this.poyntingBarsMesh.setMatrixAt(a, _dummy.matrix);
      }
      this.poyntingBarsMesh.instanceMatrix.needsUpdate = true;
    }

    // Smoothly damp camera transitions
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
      id: MaxwellProjectedLabel['id'],
      wx: number,
      wy: number,
      wz: number,
      opacity: number,
      text?: string,
    ): MaxwellProjectedLabel => {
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

    const slabX0 = idxToWorldX(MAXWELL_SLAB_START);
    return [
      projectPt('eVec', -1.8, AXIS_Y + 2.05, 0, 1, 'Điện trường E(x,t) ∥ trục Y'),
      projectPt('bVec', -1.8, AXIS_Y, 2.05, 1, 'Từ trường B(x,t) ∥ trục Z (E ⊥ B)'),
      projectPt(
        'sVec',
        0.0,
        1.4,
        -0.45,
        showPoynting ? 1 : 0,
        'Thông lượng năng lượng S = (E × B) / μ₀',
      ),
      projectPt(
        'antenna',
        idxToWorldX(MAXWELL_SRC_IDX),
        AXIS_Y + 1.65,
        0,
        params.source === 'dipole' ? 1 : 0,
        'Anten lưỡng cực',
      ),
      projectPt(
        'dielectric',
        slabX0 + 3.1,
        AXIS_Y + 2.55,
        0,
        medium === 'dielectric' ? 1 : 0,
        'Thủy tinh (n = 1.5 · v = c/1.5)',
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
