import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BOX_HALF_X,
  BOX_HALF_Y,
  BOX_HALF_Z,
  ENTROPY_N,
  EntropyScenario,
  EntropySolver,
  PARTICLE_RADIUS,
  WALL_THICKNESS,
} from '../physics/entropyProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type EntropyCameraPreset = '3d-iso' | 'front' | 'top';

export interface EntropyProjectedLabel {
  id: 'leftChamber' | 'rightChamber' | 'aperture';
  x: number;
  y: number;
  visible: boolean;
  text: string;
}

const _vec3 = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _coldCol = new THREE.Color('#38bdf8');
const _midCol = new THREE.Color('#fbbf24');
const _hotCol = new THREE.Color('#ef4444');

const CHAMBER_CENTER_Y = 0.56 + BOX_HALF_Y;

function createChamberBaseTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c1322';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 16; i++) {
      const gx = (i / 16) * w;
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

    // Central dividing line
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, h);
    ctx.stroke();

    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 26px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NGĂN TRÁI (n_L)', w * 0.25, h - 34);
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText('NGĂN PHẢI (n_R)', w * 0.75, h - 34);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export class EntropyBenchScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private readonly container: HTMLElement;
  private readonly envTexture: THREE.Texture;
  private readonly staticDisposables: Array<{ dispose: () => void }> = [];

  private readonly particlesMesh: THREE.InstancedMesh;
  private readonly wallTopMesh: THREE.Mesh;
  private readonly wallBottomMesh: THREE.Mesh;
  private readonly wallFrontMesh: THREE.Mesh;
  private readonly wallBackMesh: THREE.Mesh;
  private readonly apertureFrameMesh: THREE.LineSegments;
  private readonly leftZoneTintMat: THREE.MeshBasicMaterial;
  private readonly rightZoneTintMat: THREE.MeshBasicMaterial;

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
    this.camera.position.set(0.0, 9.6, 15.8);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, CHAMBER_CENTER_Y - 0.15, 0);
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

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x070b14, 0.9);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.9);
    keyLight.position.set(10, 18, 12);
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

    // Studio floor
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
    const baseTex = createChamberBaseTexture(maxAniso);
    this.staticDisposables.push(brushedMap, shadowTex, baseTex);

    // Contact shadow under calorimeter plinth
    const shadowGeo = new THREE.PlaneGeometry(16.6, 8.2);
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

    // Composite Calorimeter Assembly Group
    const chamberGroup = new THREE.Group();
    this.scene.add(chamberGroup);

    // 1. Brushed Anodized Plinth Base
    const plinthGeo = new THREE.BoxGeometry(BOX_HALF_X * 2 + 1.1, 0.56, BOX_HALF_Z * 2 + 1.1);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x161f30,
      metalness: 0.78,
      roughness: 0.42,
      roughnessMap: brushedMap,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(0, 0.28, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    chamberGroup.add(plinth);
    this.staticDisposables.push(plinthGeo, plinthMat);

    // 2. Chamber floor calibrated scale plate
    const plateGeo = new THREE.PlaneGeometry(BOX_HALF_X * 2, BOX_HALF_Z * 2);
    plateGeo.rotateX(-Math.PI / 2);
    const plateMat = new THREE.MeshStandardMaterial({
      map: baseTex,
      roughness: 0.48,
      metalness: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(0, 0.562, 0);
    plate.receiveShadow = true;
    chamberGroup.add(plate);
    this.staticDisposables.push(plateGeo, plateMat);

    // Subtle thermal tint pads on left/right chamber floor
    const zoneGeo = new THREE.PlaneGeometry(BOX_HALF_X - 0.15, BOX_HALF_Z * 2 - 0.12);
    zoneGeo.rotateX(-Math.PI / 2);
    this.leftZoneTintMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.rightZoneTintMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const leftPad = new THREE.Mesh(zoneGeo, this.leftZoneTintMat);
    leftPad.position.set(-BOX_HALF_X * 0.5 - 0.05, 0.566, 0);
    const rightPad = new THREE.Mesh(zoneGeo, this.rightZoneTintMat);
    rightPad.position.set(BOX_HALF_X * 0.5 + 0.05, 0.566, 0);
    chamberGroup.add(leftPad, rightPad);
    this.staticDisposables.push(zoneGeo, this.leftZoneTintMat, this.rightZoneTintMat);

    // 3. Corner Structural Posts & Top Frame
    const postGeo = new THREE.CylinderGeometry(0.11, 0.11, BOX_HALF_Y * 2 + 0.18, 16);
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.88,
      roughness: 0.26,
    });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, brassMat);
        post.position.set(
          sx * (BOX_HALF_X + 0.08),
          CHAMBER_CENTER_Y + 0.04,
          sz * (BOX_HALF_Z + 0.08),
        );
        post.castShadow = true;
        chamberGroup.add(post);
      }
    }
    this.staticDisposables.push(postGeo, brassMat);

    // Top structural perimeter rails
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.82,
      roughness: 0.34,
    });
    const longRailGeo = new THREE.BoxGeometry(BOX_HALF_X * 2 + 0.36, 0.14, 0.16);
    const shortRailGeo = new THREE.BoxGeometry(0.16, 0.14, BOX_HALF_Z * 2 + 0.36);
    for (const sz of [-1, 1]) {
      const lr = new THREE.Mesh(longRailGeo, railMat);
      lr.position.set(0, 0.56 + BOX_HALF_Y * 2 + 0.07, sz * (BOX_HALF_Z + 0.08));
      chamberGroup.add(lr);
    }
    for (const sx of [-1, 1]) {
      const sr = new THREE.Mesh(shortRailGeo, railMat);
      sr.position.set(sx * (BOX_HALF_X + 0.08), 0.56 + BOX_HALF_Y * 2 + 0.07, 0);
      chamberGroup.add(sr);
    }
    this.staticDisposables.push(longRailGeo, shortRailGeo, railMat);

    // 4. Central Copper Partition Wall (4 dynamic segments forming an adjustable central port)
    const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    const partitionMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.78,
      roughness: 0.3,
      transparent: true,
      opacity: 0.86,
    });
    this.wallTopMesh = new THREE.Mesh(unitBoxGeo, partitionMat);
    this.wallBottomMesh = new THREE.Mesh(unitBoxGeo, partitionMat);
    this.wallFrontMesh = new THREE.Mesh(unitBoxGeo, partitionMat);
    this.wallBackMesh = new THREE.Mesh(unitBoxGeo, partitionMat);
    chamberGroup.add(
      this.wallTopMesh,
      this.wallBottomMesh,
      this.wallFrontMesh,
      this.wallBackMesh,
    );

    const portEdgesGeo = new THREE.EdgesGeometry(unitBoxGeo);
    const portEdgesMat = new THREE.LineBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.9,
    });
    this.apertureFrameMesh = new THREE.LineSegments(portEdgesGeo, portEdgesMat);
    chamberGroup.add(this.apertureFrameMesh);
    this.staticDisposables.push(unitBoxGeo, partitionMat, portEdgesGeo, portEdgesMat);

    // 5. Borosilicate Outer Glass Chamber Walls
    const glassGeo = new THREE.BoxGeometry(BOX_HALF_X * 2, BOX_HALF_Y * 2, BOX_HALF_Z * 2);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e3a8a,
      transmission: this.isSoftwareGl ? 0 : 0.78,
      transparent: true,
      opacity: this.isSoftwareGl ? 0.16 : 0.22,
      depthWrite: false,
      roughness: 0.1,
      metalness: 0.05,
      ior: 1.5,
      clearcoat: 1.0,
    });
    const glassBox = new THREE.Mesh(glassGeo, glassMat);
    glassBox.position.set(0, CHAMBER_CENTER_Y, 0);
    glassBox.renderOrder = 3;

    const glassEdgesGeo = new THREE.EdgesGeometry(glassGeo);
    const glassEdgesMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
    });
    const glassEdges = new THREE.LineSegments(glassEdgesGeo, glassEdgesMat);
    glassEdges.position.copy(glassBox.position);
    chamberGroup.add(glassBox, glassEdges);
    this.staticDisposables.push(glassGeo, glassMat, glassEdgesGeo, glassEdgesMat);

    // 6. Gas Molecule InstancedMesh (120 spheres colored by kinetic speed)
    const sphereGeo = new THREE.SphereGeometry(PARTICLE_RADIUS, 20, 16);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.24,
      metalness: 0.28,
    });
    this.particlesMesh = new THREE.InstancedMesh(sphereGeo, sphereMat, ENTROPY_N);
    this.particlesMesh.frustumCulled = false;
    this.particlesMesh.castShadow = !this.isSoftwareGl;
    this.particlesMesh.renderOrder = 1;
    // Initialize instanceColor buffer
    for (let i = 0; i < ENTROPY_N; i++) {
      this.particlesMesh.setColorAt(i, _coldCol);
    }
    if (this.particlesMesh.instanceColor) {
      this.particlesMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.particlesMesh);
    this.staticDisposables.push(sphereGeo, sphereMat);
  }

  public setCameraPreset(preset: EntropyCameraPreset): void {
    if (preset === '3d-iso') {
      this.activeCameraGoal = {
        position: [0.0, 9.6, 15.8],
        target: [0, CHAMBER_CENTER_Y - 0.15, 0],
      };
    } else if (preset === 'front') {
      this.activeCameraGoal = {
        position: [0.0, CHAMBER_CENTER_Y + 0.2, 16.4],
        target: [0, CHAMBER_CENTER_Y, 0],
      };
    } else {
      this.activeCameraGoal = {
        position: [0.0, 18.2, 3.2],
        target: [0, CHAMBER_CENTER_Y - 0.6, 0],
      };
    }
  }

  private updatePartitionGeometry(apertureSize: number): void {
    const portHalfY = BOX_HALF_Y * apertureSize;
    const portHalfZ = BOX_HALF_Z * apertureSize;
    const w = WALL_THICKNESS;

    const topH = Math.max(0.02, BOX_HALF_Y - portHalfY);
    this.wallTopMesh.scale.set(w, topH, BOX_HALF_Z * 2);
    this.wallTopMesh.position.set(0, CHAMBER_CENTER_Y + portHalfY + topH * 0.5, 0);

    this.wallBottomMesh.scale.set(w, topH, BOX_HALF_Z * 2);
    this.wallBottomMesh.position.set(0, CHAMBER_CENTER_Y - portHalfY - topH * 0.5, 0);

    const sideD = Math.max(0.02, BOX_HALF_Z - portHalfZ);
    this.wallFrontMesh.scale.set(w, portHalfY * 2, sideD);
    this.wallFrontMesh.position.set(0, CHAMBER_CENTER_Y, portHalfZ + sideD * 0.5);

    this.wallBackMesh.scale.set(w, portHalfY * 2, sideD);
    this.wallBackMesh.position.set(0, CHAMBER_CENTER_Y, -portHalfZ - sideD * 0.5);

    this.apertureFrameMesh.scale.set(w + 0.04, portHalfY * 2, portHalfZ * 2);
    this.apertureFrameMesh.position.set(0, CHAMBER_CENTER_Y, 0);
  }

  public update(
    solver: EntropySolver,
    scenario: EntropyScenario,
    apertureSize: number,
    dt: number,
  ): EntropyProjectedLabel[] {
    this.updatePartitionGeometry(apertureSize);

    // Subtle floor tint in thermal mode
    if (scenario === 'thermal') {
      this.leftZoneTintMat.opacity = 0.14;
      this.rightZoneTintMat.opacity = 0.14;
    } else {
      this.leftZoneTintMat.opacity = 0.03;
      this.rightZoneTintMat.opacity = 0.02;
    }

    const pos = solver.pos;
    const spd = solver.speedArr;
    for (let i = 0; i < ENTROPY_N; i++) {
      const i3 = i * 3;
      _dummy.position.set(pos[i3], CHAMBER_CENTER_Y + pos[i3 + 1], pos[i3 + 2]);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      this.particlesMesh.setMatrixAt(i, _dummy.matrix);

      // Map speed to thermal color: cold cyan -> warm gold -> hot coral red
      const t = THREE.MathUtils.clamp((spd[i] - 1.1) / 4.4, 0, 1);
      if (t < 0.5) {
        _color.lerpColors(_coldCol, _midCol, t * 2);
      } else {
        _color.lerpColors(_midCol, _hotCol, (t - 0.5) * 2);
      }
      this.particlesMesh.setColorAt(i, _color);
    }
    this.particlesMesh.instanceMatrix.needsUpdate = true;
    if (this.particlesMesh.instanceColor) {
      this.particlesMesh.instanceColor.needsUpdate = true;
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
      id: EntropyProjectedLabel['id'],
      wx: number,
      wy: number,
      wz: number,
      text: string,
    ): EntropyProjectedLabel => {
      _vec3.set(wx, wy, wz);
      _vec3.project(this.camera);
      return {
        id,
        x: ((_vec3.x + 1) * 0.5) * width,
        y: ((-_vec3.y + 1) * 0.5) * height,
        visible: _vec3.z < 1,
        text,
      };
    };

    return [
      projectPt(
        'leftChamber',
        -BOX_HALF_X * 0.52,
        CHAMBER_CENTER_Y + BOX_HALF_Y + 0.55,
        0,
        scenario === 'thermal' ? 'Ngăn Trái (Khí nóng)' : 'Ngăn Trái (n_L)',
      ),
      projectPt(
        'rightChamber',
        BOX_HALF_X * 0.52,
        CHAMBER_CENTER_Y + BOX_HALF_Y + 0.55,
        0,
        scenario === 'thermal' ? 'Ngăn Phải (Khí lạnh)' : 'Ngăn Phải (n_R)',
      ),
      projectPt(
        'aperture',
        0,
        CHAMBER_CENTER_Y + BOX_HALF_Y + 0.85,
        0,
        'Vách ngăn khe thông',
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
