import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  A_MOON,
  G_SURFACE,
  GravityFrameState,
  OrbitSample,
  R_EARTH,
  R_LAUNCH,
} from '../physics/gravityProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type GravityCameraPreset = 'front' | 'angled' | 'cannon';

export interface GravityProjectedLabel {
  id: 'earth' | 'cannon' | 'velVec' | 'forceVec' | 'graphEarth' | 'graphMoon' | 'graphProbe';
  x: number;
  y: number;
  visible: boolean;
  opacity: number;
}

const _vec3 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

// Left Orbital Theater Center (1:1 aspect ratio in world XY)
const ORB_CENTER_X = -5.0;
const ORB_CENTER_Y = 4.4;
const ORB_Z = 0;
const WORLD_SCALE = 0.92; // 1 R_E = 0.92 world units

// Right Inverse-Square Board
const R_CENTER_X = 5.4;
const R_CENTER_Y = 4.4;
const R_WIDTH = 8.4;
const R_HEIGHT = 6.8;

const LOG_R_MIN = Math.log10(0.85);
const LOG_R_MAX = Math.log10(85);
const LOG_G_MIN = Math.log10(0.0012);
const LOG_G_MAX = Math.log10(18);

function orbToWorldX(x: number): number {
  return ORB_CENTER_X + x * WORLD_SCALE;
}

function orbToWorldY(y: number): number {
  return ORB_CENTER_Y + y * WORLD_SCALE;
}

function graphRToWorldX(r: number): number {
  const clamped = Math.max(0.85, Math.min(85, r));
  const t = (Math.log10(clamped) - LOG_R_MIN) / (LOG_R_MAX - LOG_R_MIN);
  return R_CENTER_X - R_WIDTH * 0.5 + t * R_WIDTH;
}

function graphGToWorldY(g: number): number {
  const clamped = Math.max(0.0012, Math.min(18, g));
  const t = (Math.log10(clamped) - LOG_G_MIN) / (LOG_G_MAX - LOG_G_MIN);
  return R_CENTER_Y - R_HEIGHT * 0.5 + t * R_HEIGHT;
}

function createEarthTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Deep ocean gradient
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1e3a8a');
    grad.addColorStop(0.5, '#1d4ed8');
    grad.addColorStop(1, '#172554');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Stylized continents
    ctx.fillStyle = '#15803d';
    const blobs: Array<[number, number, number, number]> = [
      [230, 175, 78, 48],
      [285, 310, 52, 82],
      [515, 165, 86, 46],
      [540, 265, 62, 74],
      [690, 185, 118, 62],
      [780, 345, 58, 36],
    ];
    for (const [cx, cy, rx, ry] of blobs) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Polar ice caps
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(0, 0, w, 34);
    ctx.fillRect(0, h - 28, w, 28);

    // Subtle latitude/longitude graticule
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.16)';
    ctx.lineWidth = 1.2;
    for (let i = 1; i < 12; i++) {
      const gx = (i / 12) * w;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let j = 1; j < 6; j++) {
      const gy = (j / 6) * h;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createInverseSquareBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 820;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#090f1d';
    ctx.fillRect(0, 0, w, h);

    const toPx = (r: number) =>
      ((Math.log10(r) - LOG_R_MIN) / (LOG_R_MAX - LOG_R_MIN)) * w;
    const toPy = (g: number) =>
      h - ((Math.log10(g) - LOG_G_MIN) / (LOG_G_MAX - LOG_G_MIN)) * h;

    // Grid lines at canonical values
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    const rTicks = [1, 2, 5, 10, 20, 60];
    for (const r of rTicks) {
      const px = toPx(r);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.stroke();
    }
    const gTicks = [0.002725, 0.01, 0.1, 1, 9.81];
    for (const g of gTicks) {
      const py = toPy(g);
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
    }

    // Power-law curve g(r) = g0 / r^2
    ctx.beginPath();
    for (let i = 0; i <= 160; i++) {
      const lr = LOG_R_MIN + (i / 160) * (LOG_R_MAX - LOG_R_MIN);
      const r = Math.pow(10, lr);
      const g = G_SURFACE / (r * r);
      const px = toPx(r);
      const py = toPy(g);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Dashed guide lines to Earth & Moon
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(toPx(1), h);
    ctx.lineTo(toPx(1), toPy(G_SURFACE));
    ctx.lineTo(0, toPy(G_SURFACE));
    ctx.stroke();

    ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.beginPath();
    ctx.moveTo(toPx(60), h);
    ctx.lineTo(toPx(60), toPy(A_MOON));
    ctx.lineTo(0, toPy(A_MOON));
    ctx.stroke();
    ctx.setLineDash([]);

    // Axis labels
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 20px "IBM Plex Mono", monospace';
    for (const r of [1, 2, 5, 10, 60]) {
      const px = Math.min(w - 64, Math.max(18, toPx(r) - 20));
      ctx.fillText(`${r}Rₑ`, px, h - 14);
    }
    const gLabels: Array<[number, string]> = [
      [9.81, '9.81'],
      [1, '1.0'],
      [0.1, '0.1'],
      [0.01, '0.01'],
      [0.002725, 'g/3600'],
    ];
    for (const [gv, txt] of gLabels) {
      const py = toPy(gv);
      ctx.fillText(txt, 14, py - 8);
    }

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Định luật Nghịch đảo Bình phương  g(r) = GM / r²', 28, 40);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

const MAX_TRAIL_PTS = 1600;

export class GravityBenchScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private readonly container: HTMLElement;
  private readonly envTexture: THREE.Texture;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private readonly earthGroup: THREE.Group;
  private readonly earthMesh: THREE.Mesh;

  private readonly trails: Record<
    'suborbital' | 'circular' | 'elliptical' | 'escape' | 'custom',
    { line: THREE.Line; geo: THREE.BufferGeometry; sphere: THREE.Mesh }
  >;

  private readonly velArrow: THREE.Group;
  private readonly velShaft: THREE.Mesh;
  private readonly velCone: THREE.Mesh;
  private readonly forceArrow: THREE.Group;
  private readonly forceShaft: THREE.Mesh;
  private readonly forceCone: THREE.Mesh;

  private readonly graphProbe: THREE.Mesh;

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
    this.scene.background = new THREE.Color(0x060a12);
    this.scene.fog = new THREE.FogExp2(0x060a12, 0.009);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 180);
    this.camera.position.set(0.2, 4.4, 21.8);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.2, 4.1, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 42;
    this.controls.maxPolarAngle = Math.PI * 0.55;
    this.controls.addEventListener('start', () => {
      this.activeCameraGoal = null;
    });

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();

    // 3-Point Studio Lighting (Solar key + deep space cool fill + rim)
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x060a12, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
    keyLight.position.set(12, 18, 16);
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

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.05);
    rimLight.position.set(-14, 10, -14);
    this.scene.add(rimLight);

    // Deep space observatory floor & contact shadow
    const floorGeo = new THREE.PlaneGeometry(180, 180);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x070b14,
      metalness: 0.15,
      roughness: 0.88,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.disposables.push(floorGeo, floorMat);

    // Static Deep Space Starfield
    const starCount = 480;
    const starPos = new Float32Array(starCount * 3);
    let seed = 9001;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (rand() - 0.5) * 84;
      starPos[i * 3 + 1] = rand() * 38 - 4;
      starPos[i * 3 + 2] = -6 - rand() * 32;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.11,
      transparent: true,
      opacity: 0.55,
      sizeAttenuation: true,
    });
    const stars = new THREE.Points(starGeo, starMat);
    this.scene.add(stars);
    this.disposables.push(starGeo, starMat);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const brushedMap = createBrushedMetalRoughnessTexture();
    const shadowTex = createContactShadowTexture();
    const earthTex = createEarthTexture(maxAniso);
    const boardTex = createInverseSquareBoardTexture(maxAniso);
    this.disposables.push(brushedMap, shadowTex, earthTex, boardTex);

    // Contact shadow beneath Earth & Right Panel
    const shadowGeo = new THREE.PlaneGeometry(24, 7);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.position.set(0.2, 0.01, 0);
    this.scene.add(shadowPlane);
    this.disposables.push(shadowGeo, shadowMat);

    // --- LEFT: COMPOSITE EARTH + ATMOSPHERE + NEWTON MOUNTAIN & CANNON ASSEMBLY ---
    this.earthGroup = new THREE.Group();
    this.earthGroup.position.set(ORB_CENTER_X, ORB_CENTER_Y, ORB_Z);
    this.scene.add(this.earthGroup);

    const rEW = R_EARTH * WORLD_SCALE;
    const earthGeo = new THREE.SphereGeometry(rEW, 40, 32);
    const earthMat = new THREE.MeshStandardMaterial({
      map: earthTex,
      roughness: 0.58,
      metalness: 0.08,
    });
    this.earthMesh = new THREE.Mesh(earthGeo, earthMat);
    this.earthMesh.castShadow = true;
    this.earthMesh.receiveShadow = true;
    this.earthGroup.add(this.earthMesh);
    this.disposables.push(earthGeo, earthMat);

    // Translucent Atmosphere Shell
    const atmoGeo = new THREE.SphereGeometry(rEW * 1.075, 36, 28);
    const atmoMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      roughness: 0.2,
    });
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    atmoMesh.renderOrder = 2;
    this.earthGroup.add(atmoMesh);
    this.disposables.push(atmoGeo, atmoMat);

    // North Pole Tall Mountain + Snow Peak + Machined Cannon Barrel (3 parts)
    const mountHeight = (R_LAUNCH - R_EARTH) * WORLD_SCALE + 0.08;
    const mountGeo = new THREE.ConeGeometry(0.14, mountHeight, 12);
    const mountMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.85,
      metalness: 0.12,
    });
    const mountMesh = new THREE.Mesh(mountGeo, mountMat);
    mountMesh.position.set(0, rEW - 0.04 + mountHeight * 0.5, 0);
    this.earthGroup.add(mountMesh);
    this.disposables.push(mountGeo, mountMat);

    const cannonGeo = new THREE.CylinderGeometry(0.032, 0.042, 0.22, 12);
    cannonGeo.rotateZ(-Math.PI / 2);
    const cannonMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.88,
      roughness: 0.22,
    });
    const cannonMesh = new THREE.Mesh(cannonGeo, cannonMat);
    cannonMesh.position.set(0.06, R_LAUNCH * WORLD_SCALE, 0);
    this.earthGroup.add(cannonMesh);
    this.disposables.push(cannonGeo, cannonMat);

    // Equatorial & launch reference ring in XY orbital plane
    const refRingPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 96; i++) {
      const ang = (i / 96) * Math.PI * 2;
      refRingPts.push(
        new THREE.Vector3(
          Math.cos(ang) * R_LAUNCH * WORLD_SCALE,
          Math.sin(ang) * R_LAUNCH * WORLD_SCALE,
          -0.02,
        ),
      );
    }
    const refRingGeo = new THREE.BufferGeometry().setFromPoints(refRingPts);
    const refRingMat = new THREE.LineBasicMaterial({
      color: 0x334155,
      transparent: true,
      opacity: 0.45,
    });
    const refRing = new THREE.Line(refRingGeo, refRingMat);
    this.earthGroup.add(refRing);
    this.disposables.push(refRingGeo, refRingMat);

    // 5 Trajectory Lines + Projectile Spheres
    const makeTrail = (colorHex: number, radius = 0.095) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_TRAIL_PTS * 3), 3));
      geo.setDrawRange(0, 0);
      const lineMat = new THREE.LineBasicMaterial({ color: colorHex });
      const line = new THREE.Line(geo, lineMat);
      line.frustumCulled = false;

      const sGeo = new THREE.SphereGeometry(radius, 18, 18);
      const sMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.75,
        roughness: 0.2,
      });
      const sphere = new THREE.Mesh(sGeo, sMat);
      sphere.visible = false;
      this.scene.add(line, sphere);
      this.disposables.push(geo, lineMat, sGeo, sMat);
      return { line, geo, sphere };
    };

    this.trails = {
      suborbital: makeTrail(0xfb923c, 0.085),
      circular: makeTrail(0x38bdf8, 0.095),
      elliptical: makeTrail(0xfbbf24, 0.10),
      escape: makeTrail(0xc084fc, 0.095),
      custom: makeTrail(0x34d399, 0.10),
    };

    // 3D Vector Arrows for velocity v (green) and gravity F_g (red)
    const makeArrow = (colorHex: number) => {
      const group = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.8,
        roughness: 0.25,
      });
      const shaftGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 10);
      shaftGeo.translate(0, 0.5, 0);
      const shaft = new THREE.Mesh(shaftGeo, mat);

      const coneGeo = new THREE.ConeGeometry(0.075, 0.22, 12);
      coneGeo.translate(0, 0.11, 0);
      const cone = new THREE.Mesh(coneGeo, mat);

      group.add(shaft, cone);
      group.visible = false;
      this.scene.add(group);
      this.disposables.push(shaftGeo, coneGeo, mat);
      return { group, shaft, cone };
    };

    const vArr = makeArrow(0x22c55e);
    this.velArrow = vArr.group;
    this.velShaft = vArr.shaft;
    this.velCone = vArr.cone;

    const fArr = makeArrow(0xef4444);
    this.forceArrow = fArr.group;
    this.forceShaft = fArr.shaft;
    this.forceCone = fArr.cone;

    // --- RIGHT: INVERSE-SQUARE LAW TELEMETRY PANEL ---
    const plinthGeo = new THREE.BoxGeometry(R_WIDTH + 0.9, 0.4, 1.8);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x161f30,
      metalness: 0.72,
      roughness: 0.48,
      roughnessMap: brushedMap,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(R_CENTER_X, 0.2, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.scene.add(plinth);
    this.disposables.push(plinthGeo, plinthMat);

    const frameGeo = new THREE.BoxGeometry(R_WIDTH + 0.5, R_HEIGHT + 0.5, 0.24);
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1b2538,
      metalness: 0.78,
      roughness: 0.36,
    });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.set(R_CENTER_X, R_CENTER_Y, -0.15);
    frame.castShadow = true;
    frame.receiveShadow = true;

    const faceGeo = new THREE.PlaneGeometry(R_WIDTH, R_HEIGHT);
    const faceMat = new THREE.MeshStandardMaterial({
      map: boardTex,
      roughness: 0.55,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.set(R_CENTER_X, R_CENTER_Y, -0.02);
    this.scene.add(frame, face);
    this.disposables.push(frameGeo, frameMat, faceGeo, faceMat);

    // Earth & Moon markers on the 1/r^2 board
    const markerGeo = new THREE.SphereGeometry(0.14, 16, 16);
    const earthMarkerMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.9,
    });
    const earthMarker = new THREE.Mesh(markerGeo, earthMarkerMat);
    earthMarker.position.set(graphRToWorldX(1.0), graphGToWorldY(G_SURFACE), 0.08);

    const moonMarkerMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.9,
    });
    const moonMarker = new THREE.Mesh(markerGeo, moonMarkerMat);
    moonMarker.position.set(graphRToWorldX(60.0), graphGToWorldY(A_MOON), 0.08);
    this.scene.add(earthMarker, moonMarker);
    this.disposables.push(markerGeo, earthMarkerMat, moonMarkerMat);

    const probeGeo = new THREE.SphereGeometry(0.16, 18, 18);
    const probeMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.95,
    });
    this.graphProbe = new THREE.Mesh(probeGeo, probeMat);
    this.scene.add(this.graphProbe);
    this.disposables.push(probeGeo, probeMat);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setCameraPreset(preset: GravityCameraPreset): void {
    if (preset === 'front') {
      this.activeCameraGoal = {
        position: [0.2, 4.4, 21.8],
        target: [0.2, 4.1, 0],
      };
    } else if (preset === 'angled') {
      this.activeCameraGoal = {
        position: [-8.2, 8.6, 18.2],
        target: [0.0, 3.8, 0],
      };
    } else {
      this.activeCameraGoal = {
        position: [-5.0, 6.1, 6.8],
        target: [-4.4, 4.7, 0],
      };
    }
  }

  private updateTrailBuffer(
    key: keyof GravityBenchScene['trails'],
    samples: OrbitSample[],
    revealFraction: number,
  ) {
    const entry = this.trails[key];
    if (revealFraction <= 0.001 || samples.length < 2) {
      entry.geo.setDrawRange(0, 0);
      entry.sphere.visible = false;
      return;
    }

    const maxIdx = Math.max(1, Math.min(samples.length - 1, Math.floor(revealFraction * (samples.length - 1))));
    const stride = Math.max(1, Math.ceil((maxIdx + 1) / MAX_TRAIL_PTS));
    const attr = entry.geo.attributes.position as THREE.BufferAttribute;
    let count = 0;

    for (let i = 0; i <= maxIdx && count < MAX_TRAIL_PTS; i += stride) {
      const s = samples[i];
      attr.setXYZ(count, orbToWorldX(s.x), orbToWorldY(s.y), ORB_Z + 0.04);
      count++;
    }
    const last = samples[maxIdx];
    if (count < MAX_TRAIL_PTS) {
      attr.setXYZ(count, orbToWorldX(last.x), orbToWorldY(last.y), ORB_Z + 0.04);
      count++;
    }
    attr.needsUpdate = true;
    entry.geo.setDrawRange(0, count);

    entry.sphere.visible = true;
    entry.sphere.position.set(orbToWorldX(last.x), orbToWorldY(last.y), ORB_Z + 0.06);
  }

  private updateArrow(
    group: THREE.Group,
    shaft: THREE.Mesh,
    cone: THREE.Mesh,
    ox: number,
    oy: number,
    dx: number,
    dy: number,
  ) {
    const len = Math.hypot(dx, dy);
    if (len < 0.06) {
      group.visible = false;
      return;
    }
    group.visible = true;
    group.position.set(ox, oy, ORB_Z + 0.08);
    _dir.set(dx / len, dy / len, 0);
    group.quaternion.setFromUnitVectors(_up, _dir);
    const shaftLen = Math.max(0.05, len - 0.22);
    shaft.scale.set(1, shaftLen, 1);
    cone.position.set(0, shaftLen, 0);
  }

  public update(state: GravityFrameState, dt: number): GravityProjectedLabel[] {
    // Gentle axial rotation on Earth sphere for visual depth
    this.earthMesh.rotation.y += dt * 0.08;

    // Update all 5 trajectory buffers
    this.updateTrailBuffer('suborbital', state.allTrails.suborbital, state.trailReveal.suborbital);
    this.updateTrailBuffer('circular', state.allTrails.circular, state.trailReveal.circular);
    this.updateTrailBuffer('elliptical', state.allTrails.elliptical, state.trailReveal.elliptical);
    this.updateTrailBuffer('escape', state.allTrails.escape, state.trailReveal.escape);
    this.updateTrailBuffer('custom', state.allTrails.custom, state.trailReveal.custom);

    // Active projectile position & 3D v / F_g vectors
    const bodyX = orbToWorldX(state.x);
    const bodyY = orbToWorldY(state.y);
    const vScale = 0.65;
    const fMag = Math.hypot(state.fx, state.fy);
    const fVisualScale = fMag > 1e-4 ? Math.min(1.15, Math.max(0.25, 0.72 * fMag)) / fMag : 0;

    if (!state.impacted) {
      this.updateArrow(this.velArrow, this.velShaft, this.velCone, bodyX, bodyY, state.vx * vScale, state.vy * vScale);
      this.updateArrow(
        this.forceArrow,
        this.forceShaft,
        this.forceCone,
        bodyX,
        bodyY,
        state.fx * fVisualScale,
        state.fy * fVisualScale,
      );
    } else {
      this.velArrow.visible = false;
      this.forceArrow.visible = false;
    }

    // Update moving probe on the 1/r^2 board
    const probeX = graphRToWorldX(state.rEarthRadii);
    const probeY = graphGToWorldY(state.gAtR);
    this.graphProbe.position.set(probeX, probeY, 0.11);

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
      id: GravityProjectedLabel['id'],
      wx: number,
      wy: number,
      wz: number,
      opacity: number,
    ): GravityProjectedLabel => {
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

    const vecVisible = !state.impacted && Math.hypot(state.vx, state.vy) > 0.1 ? 1 : 0;

    return [
      projectPt('earth', ORB_CENTER_X, ORB_CENTER_Y - 0.15, ORB_Z + 0.95, 1),
      projectPt('cannon', ORB_CENTER_X - 0.15, ORB_CENTER_Y + R_LAUNCH * WORLD_SCALE + 0.36, ORB_Z + 0.1, 1),
      projectPt(
        'velVec',
        bodyX + state.vx * vScale * 1.15,
        bodyY + state.vy * vScale * 1.15 + 0.18,
        ORB_Z + 0.1,
        vecVisible,
      ),
      projectPt(
        'forceVec',
        bodyX + state.fx * fVisualScale * 0.8,
        bodyY + state.fy * fVisualScale * 0.8 - 0.18,
        ORB_Z + 0.1,
        vecVisible,
      ),
      projectPt('graphEarth', graphRToWorldX(1.0) + 1.1, graphGToWorldY(G_SURFACE) - 0.15, 0.12, 1),
      projectPt('graphMoon', graphRToWorldX(60.0) - 1.25, graphGToWorldY(A_MOON) + 0.45, 0.12, 1),
      projectPt('graphProbe', probeX + 0.52, probeY + 0.35, 0.12, 1),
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
