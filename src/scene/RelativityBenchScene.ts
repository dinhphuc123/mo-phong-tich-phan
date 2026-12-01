import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  REL_MIRROR_GAP,
  REL_TRACK_SPAN,
  RelativityFrameState,
} from '../physics/relativityProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type RelativityCameraPreset = '3d-iso' | 'front' | 'top';

export interface RelativityProjectedLabel {
  id: 'restClock' | 'movingClock' | 'triHyp' | 'triHoriz' | 'triVert';
  x: number;
  y: number;
  visible: boolean;
  text: string;
}

const _vec3 = new THREE.Vector3();

const REST_Z = -1.65;
const MOV_Z = 1.45;
const CLOCK_CENTER_Y = 0.65 + REL_MIRROR_GAP * 0.5 + 0.28;
const MAX_TRAIL_PTS = 32;

function createTrackScaleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c1322';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 20; i++) {
      const gx = (i / 20) * w;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(40, h * 0.25);
    ctx.lineTo(w - 40, h * 0.25);
    ctx.stroke();

    ctx.strokeStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(40, h * 0.75);
    ctx.lineTo(w - 40, h * 0.75);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillText('ĐỒNG HỒ ÁNH SÁNG ĐỨNG YÊN (v = 0 · γ = 1)', 48, h * 0.25 - 16);

    ctx.fillStyle = '#fdba74';
    ctx.fillText('ĐỒNG HỒ ÁNH SÁNG CHUYỂN ĐỘNG (v = βc · Δt = γΔt₀)', 48, h * 0.75 + 34);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createLightClockRig(accentColor: number): THREE.Group {
  const group = new THREE.Group();
  const halfL = REL_MIRROR_GAP * 0.5;

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.85,
    roughness: 0.28,
  });
  const mirrorMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.96,
    roughness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    metalness: 0.72,
    roughness: 0.25,
    emissive: accentColor,
    emissiveIntensity: 0.28,
  });

  // Top & Bottom Mirror Assemblies
  const housingGeo = new THREE.BoxGeometry(1.18, 0.14, 0.72);
  const mirrorGeo = new THREE.BoxGeometry(1.04, 0.04, 0.58);
  for (const dir of [-1, 1]) {
    const housing = new THREE.Mesh(housingGeo, frameMat);
    housing.position.set(0, dir * (halfL + 0.07), 0);
    housing.castShadow = true;

    const mirror = new THREE.Mesh(mirrorGeo, mirrorMat);
    mirror.position.set(0, dir * (halfL + 0.01), 0);
    group.add(housing, mirror);
  }

  // Side Struts + Accent Collars
  const strutGeo = new THREE.CylinderGeometry(0.032, 0.032, REL_MIRROR_GAP + 0.14, 14);
  const collarGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.12, 14);
  for (const sx of [-0.52, 0.52]) {
    const strut = new THREE.Mesh(strutGeo, frameMat);
    strut.position.set(sx, 0, -0.24);
    const collar = new THREE.Mesh(collarGeo, accentMat);
    collar.position.set(sx, 0, -0.24);
    group.add(strut, collar);
  }

  group.userData.disposables = [
    frameMat,
    mirrorMat,
    accentMat,
    housingGeo,
    mirrorGeo,
    strutGeo,
    collarGeo,
  ];
  return group;
}

export class RelativityBenchScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private readonly container: HTMLElement;
  private readonly envTexture: THREE.Texture;
  private readonly staticDisposables: Array<{ dispose: () => void }> = [];

  private readonly restRig: THREE.Group;
  private readonly movingRig: THREE.Group;
  private readonly restPhoton: THREE.Mesh;
  private readonly movingPhoton: THREE.Mesh;
  private readonly restBeamLine: THREE.Line;
  private readonly trailGeo: THREE.BufferGeometry;
  private readonly triVertGeo: THREE.BufferGeometry;
  private readonly triHorizGeo: THREE.BufferGeometry;
  private readonly triHypGeo: THREE.BufferGeometry;
  private readonly triFillGeo: THREE.BufferGeometry;
  private readonly triGroup: THREE.Group;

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
    this.scene.background = new THREE.Color(0x050811);
    this.scene.fog = new THREE.FogExp2(0x050811, 0.0085);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 180);
    this.camera.position.set(0.0, 7.6, 15.6);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, CLOCK_CENTER_Y - 0.15, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 36;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.addEventListener('start', () => {
      this.activeCameraGoal = null;
    });

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x050811, 0.9);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.9);
    keyLight.position.set(10, 18, 13);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 50;
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-12, 9, -12);
    this.scene.add(rimLight);

    // Floor
    const floorGeo = new THREE.PlaneGeometry(160, 160);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x070b14,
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
    const trackTex = createTrackScaleTexture(maxAniso);
    this.staticDisposables.push(brushedMap, shadowTex, trackTex);

    // Contact shadow & Plinth
    const shadowGeo = new THREE.PlaneGeometry(18.6, 8.2);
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

    const plinthGeo = new THREE.BoxGeometry(REL_TRACK_SPAN + 2.2, 0.48, 5.4);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x151e2e,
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

    const plateGeo = new THREE.PlaneGeometry(REL_TRACK_SPAN + 1.4, 4.7);
    plateGeo.rotateX(-Math.PI / 2);
    const plateMat = new THREE.MeshStandardMaterial({
      map: trackTex,
      roughness: 0.5,
      metalness: 0.15,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(0, 0.485, 0);
    plate.receiveShadow = true;
    this.scene.add(plate);
    this.staticDisposables.push(plateGeo, plateMat);

    // Optical Guide Rail for moving ship at Z = MOV_Z
    const railGeo = new THREE.BoxGeometry(REL_TRACK_SPAN + 1.0, 0.08, 0.28);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.85,
      roughness: 0.3,
    });
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(0, 0.52, MOV_Z);
    this.scene.add(rail);
    this.staticDisposables.push(railGeo, railMat);

    // 1. Stationary Rest Clock Rig (v = 0)
    this.restRig = createLightClockRig(0x38bdf8);
    this.restRig.position.set(0, CLOCK_CENTER_Y, REST_Z);
    this.scene.add(this.restRig);
    this.staticDisposables.push(...(this.restRig.userData.disposables as Array<{ dispose: () => void }>));

    // 2. Moving Ship Clock Rig (v = beta * c)
    this.movingRig = createLightClockRig(0xf97316);
    this.movingRig.position.set(0, CLOCK_CENTER_Y, MOV_Z);
    this.scene.add(this.movingRig);
    this.staticDisposables.push(...(this.movingRig.userData.disposables as Array<{ dispose: () => void }>));

    // Glowing Photon Spheres
    const photonGeo = new THREE.SphereGeometry(0.145, 22, 22);
    const photonMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 1.5,
      roughness: 0.15,
      metalness: 0.1,
    });
    this.restPhoton = new THREE.Mesh(photonGeo, photonMat);
    this.movingPhoton = new THREE.Mesh(photonGeo, photonMat);
    this.scene.add(this.restPhoton, this.movingPhoton);
    this.staticDisposables.push(photonGeo, photonMat);

    // Vertical Rest Clock Laser Line
    const restBeamGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, CLOCK_CENTER_Y - REL_MIRROR_GAP * 0.5, REST_Z),
      new THREE.Vector3(0, CLOCK_CENTER_Y + REL_MIRROR_GAP * 0.5, REST_Z),
    ]);
    const restBeamMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.75,
    });
    this.restBeamLine = new THREE.Line(restBeamGeo, restBeamMat);
    this.scene.add(this.restBeamLine);
    this.staticDisposables.push(restBeamGeo, restBeamMat);

    // Moving Diagonal Zig-Zag Photon Trail
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(MAX_TRAIL_PTS * 3), 3),
    );
    const trailMat = new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
    });
    const trailLine = new THREE.Line(this.trailGeo, trailMat);
    trailLine.frustumCulled = false;
    this.scene.add(trailLine);
    this.staticDisposables.push(this.trailGeo, trailMat);

    // Pythagoras Right Triangle Overlay (L vertical, v*dt/2 horizontal, c*dt/2 hypotenuse)
    this.triGroup = new THREE.Group();
    this.scene.add(this.triGroup);

    const makeSegGeo = () => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      return g;
    };
    this.triVertGeo = makeSegGeo();
    this.triHorizGeo = makeSegGeo();
    this.triHypGeo = makeSegGeo();

    const vertMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    const horizMat = new THREE.LineBasicMaterial({ color: 0x34d399 });
    const hypMat = new THREE.LineBasicMaterial({ color: 0xf97316 });

    const vertLine = new THREE.Line(this.triVertGeo, vertMat);
    const horizLine = new THREE.Line(this.triHorizGeo, horizMat);
    const hypLine = new THREE.Line(this.triHypGeo, hypMat);
    vertLine.frustumCulled = false;
    horizLine.frustumCulled = false;
    hypLine.frustumCulled = false;

    this.triFillGeo = new THREE.BufferGeometry();
    this.triFillGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(9), 3),
    );
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fillMesh = new THREE.Mesh(this.triFillGeo, fillMat);
    fillMesh.frustumCulled = false;

    this.triGroup.add(fillMesh, vertLine, horizLine, hypLine);
    this.staticDisposables.push(
      this.triVertGeo,
      this.triHorizGeo,
      this.triHypGeo,
      this.triFillGeo,
      vertMat,
      horizMat,
      hypMat,
      fillMat,
    );
  }

  public setCameraPreset(preset: RelativityCameraPreset): void {
    if (preset === '3d-iso') {
      this.activeCameraGoal = {
        position: [0.0, 7.6, 15.6],
        target: [0, CLOCK_CENTER_Y - 0.15, 0],
      };
    } else if (preset === 'front') {
      this.activeCameraGoal = {
        position: [0.0, CLOCK_CENTER_Y + 0.1, 16.5],
        target: [0, CLOCK_CENTER_Y, 0],
      };
    } else {
      this.activeCameraGoal = {
        position: [0.0, 17.5, 3.0],
        target: [0, CLOCK_CENTER_Y - 0.5, 0],
      };
    }
  }

  public update(
    state: RelativityFrameState,
    showTriangle: boolean,
    dt: number,
  ): RelativityProjectedLabel[] {
    // Update Rest Clock photon
    this.restPhoton.position.set(0, CLOCK_CENTER_Y + state.restPhotonY, REST_Z);

    // Update Moving Clock rig & photon
    this.movingRig.position.set(state.shipX, CLOCK_CENTER_Y, MOV_Z);
    this.movingPhoton.position.set(state.shipX, CLOCK_CENTER_Y + state.shipPhotonY, MOV_Z);

    // Update zig-zag trail
    const trailAttr = this.trailGeo.attributes.position as THREE.BufferAttribute;
    const count = Math.min(MAX_TRAIL_PTS, state.trailX.length);
    for (let i = 0; i < count; i++) {
      trailAttr.setXYZ(i, state.trailX[i], CLOCK_CENTER_Y + state.trailY[i], MOV_Z);
    }
    this.trailGeo.setDrawRange(0, count);
    trailAttr.needsUpdate = true;

    // Update Pythagoras Right Triangle
    this.triGroup.visible = showTriangle && state.beta > 0.05;
    if (this.triGroup.visible) {
      const x0 = state.triStartX;
      const y0 = CLOCK_CENTER_Y + state.triStartY;
      const x1 = state.triCurX;
      const y1 = CLOCK_CENTER_Y + state.triCurY;
      const z = MOV_Z + 0.03;

      const vAttr = this.triVertGeo.attributes.position as THREE.BufferAttribute;
      vAttr.setXYZ(0, x1, y0, z);
      vAttr.setXYZ(1, x1, y1, z);
      vAttr.needsUpdate = true;

      const hAttr = this.triHorizGeo.attributes.position as THREE.BufferAttribute;
      hAttr.setXYZ(0, x0, y0, z);
      hAttr.setXYZ(1, x1, y0, z);
      hAttr.needsUpdate = true;

      const hypAttr = this.triHypGeo.attributes.position as THREE.BufferAttribute;
      hypAttr.setXYZ(0, x0, y0, z);
      hypAttr.setXYZ(1, x1, y1, z);
      hypAttr.needsUpdate = true;

      const fAttr = this.triFillGeo.attributes.position as THREE.BufferAttribute;
      fAttr.setXYZ(0, x0, y0, z);
      fAttr.setXYZ(1, x1, y0, z);
      fAttr.setXYZ(2, x1, y1, z);
      fAttr.needsUpdate = true;
    }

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
      id: RelativityProjectedLabel['id'],
      wx: number,
      wy: number,
      wz: number,
      visible: boolean,
      text: string,
    ): RelativityProjectedLabel => {
      _vec3.set(wx, wy, wz);
      _vec3.project(this.camera);
      return {
        id,
        x: ((_vec3.x + 1) * 0.5) * width,
        y: ((-_vec3.y + 1) * 0.5) * height,
        visible: visible && _vec3.z < 1,
        text,
      };
    };

    const triMidX = 0.5 * (state.triStartX + state.triCurX);
    const triMidY = CLOCK_CENTER_Y + 0.5 * (state.triStartY + state.triCurY);
    const showTriLbl = showTriangle && state.beta > 0.12 && Math.abs(state.triCurX - state.triStartX) > 0.45;

    return [
      projectPt(
        'restClock',
        0,
        CLOCK_CENTER_Y + REL_MIRROR_GAP * 0.5 + 0.55,
        REST_Z,
        true,
        `Trái Đất (v = 0) · Nhịp t₀ = ${state.restTicks}`,
      ),
      projectPt(
        'movingClock',
        state.shipX,
        CLOCK_CENTER_Y + REL_MIRROR_GAP * 0.5 + 0.55,
        MOV_Z,
        true,
        `Tàu (v = ${state.beta.toFixed(2)}c) · Nhịp τ = ${state.shipTicks}`,
      ),
      projectPt(
        'triHyp',
        triMidX - 0.35,
        triMidY + 0.12,
        MOV_Z + 0.1,
        showTriLbl,
        'cΔt/2',
      ),
      projectPt(
        'triHoriz',
        triMidX,
        CLOCK_CENTER_Y + state.triStartY - 0.25,
        MOV_Z + 0.1,
        showTriLbl,
        'vΔt/2',
      ),
      projectPt(
        'triVert',
        state.triCurX + 0.42,
        triMidY,
        MOV_Z + 0.1,
        showTriLbl,
        'L',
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
