import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PythagorasFrameState } from '../physics/pythagorasProof';
import { detectSoftwareWebGL } from './QuantumBenchScene';
import { createBrushedMetalRoughnessTexture, createContactShadowTexture } from './textures';

export type PythagorasCameraPreset = 'top-2d' | 'angled';

export interface ProjectedLabel {
  id: 'c2' | 'a2' | 'b2' | 'legA' | 'legB';
  x: number;
  y: number;
  visible: boolean;
  opacity: number;
}

const _vec3 = new THREE.Vector3();

const BOARD_BASE_Y = 0.28;
const PLATE_Y = BOARD_BASE_Y + 0.02;
const TRI_Y = BOARD_BASE_Y + 0.06;

export class PythagorasBenchScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private readonly container: HTMLElement;
  private readonly envTexture: THREE.Texture;
  private readonly brushedMap: THREE.CanvasTexture;
  private readonly shadowTex: THREE.CanvasTexture;

  private readonly staticDisposables: Array<{ dispose: () => void }> = [];
  private dynamicGroup: THREE.Group;
  private dynamicDisposables: Array<{ dispose: () => void }> = [];

  // Dynamic meshes rebuilt only when (a, b) changes
  private triMeshes: THREE.Mesh[] = [];
  private c2Mesh: THREE.Mesh | null = null;
  private c2Edge: THREE.LineLoop | null = null;
  private a2Mesh: THREE.Mesh | null = null;
  private a2Edge: THREE.LineLoop | null = null;
  private b2Mesh: THREE.Mesh | null = null;
  private b2Edge: THREE.LineLoop | null = null;

  private currentA = -1;
  private currentB = -1;
  private activePreset: PythagorasCameraPreset = 'top-2d';
  private activeCameraGoal: { position: [number, number, number]; target: [number, number, number] } | null = null;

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
    this.scene.background = new THREE.Color(0x080c14);
    this.scene.fog = new THREE.FogExp2(0x080c14, 0.014);

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 160);
    this.camera.position.set(0, 15.5, 0.01);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.2, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 38;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.addEventListener('start', () => {
      this.activeCameraGoal = null;
    });

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();

    // 3-Point Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0b101b, 0.9);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.0);
    keyLight.position.set(8, 18, 9);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 45;
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.0);
    rimLight.position.set(-10, 10, -10);
    this.scene.add(rimLight);

    // Studio floor
    const floorGeo = new THREE.PlaneGeometry(160, 160);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x090e18,
      metalness: 0.1,
      roughness: 0.9,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.staticDisposables.push(floorGeo, floorMat);

    this.brushedMap = createBrushedMetalRoughnessTexture();
    this.shadowTex = createContactShadowTexture();
    this.staticDisposables.push(this.brushedMap, this.shadowTex);

    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.dynamicGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setCameraPreset(preset: PythagorasCameraPreset, outerSize: number): void {
    this.activePreset = preset;
    const dist = Math.max(12, outerSize * 2.05);
    if (preset === 'top-2d') {
      // Strictly overhead (with tiny Z offset to prevent gimbal flip) for exact 1:1 square view
      this.activeCameraGoal = {
        position: [0, dist * 1.08, 0.01],
        target: [0, 0.2, 0],
      };
    } else {
      this.activeCameraGoal = {
        position: [dist * 0.42, dist * 0.78, dist * 0.68],
        target: [0, 0.25, 0],
      };
    }
  }

  private rebuildGeometry(state: PythagorasFrameState): void {
    // Clean up previous dynamic geometry
    while (this.dynamicGroup.children.length > 0) {
      this.dynamicGroup.remove(this.dynamicGroup.children[0]);
    }
    this.dynamicDisposables.forEach((d) => d.dispose());
    this.dynamicDisposables = [];
    this.triMeshes = [];

    const { a, b, outerSize: S, baseTriangles, c2Square } = state;
    this.currentA = a;
    this.currentB = b;

    const half = S * 0.5;
    const toWorldXZ = (x: number, y: number): [number, number] => [x - half, half - y];

    // 1. Contact shadow beneath board
    const shadowGeo = new THREE.PlaneGeometry(S + 3.4, S + 3.4);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = 0.01;
    this.dynamicGroup.add(shadowMesh);
    this.dynamicDisposables.push(shadowGeo, shadowMat);

    // 2. Precision dark slate base plinth
    const plinthShape = new THREE.Shape();
    const pad = 0.55;
    plinthShape.moveTo(-half - pad, -half - pad);
    plinthShape.lineTo(half + pad, -half - pad);
    plinthShape.lineTo(half + pad, half + pad);
    plinthShape.lineTo(-half - pad, half + pad);
    plinthShape.closePath();

    const plinthGeo = new THREE.ExtrudeGeometry(plinthShape, {
      steps: 1,
      depth: BOARD_BASE_Y,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    plinthGeo.rotateX(-Math.PI / 2);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x0d1422,
      metalness: 0.45,
      roughness: 0.68,
      roughnessMap: this.brushedMap,
    });
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    plinthMesh.castShadow = true;
    plinthMesh.receiveShadow = true;
    this.dynamicGroup.add(plinthMesh);
    this.dynamicDisposables.push(plinthGeo, plinthMat);

    // 3. Machined anodized outer border rail of exact inner cavity S x S
    const railOuter = half + 0.34;
    const frameShape = new THREE.Shape();
    frameShape.moveTo(-railOuter, -railOuter);
    frameShape.lineTo(railOuter, -railOuter);
    frameShape.lineTo(railOuter, railOuter);
    frameShape.lineTo(-railOuter, railOuter);
    frameShape.closePath();

    const hole = new THREE.Path();
    hole.moveTo(-half, -half);
    hole.lineTo(half, -half);
    hole.lineTo(half, half);
    hole.lineTo(-half, half);
    hole.closePath();
    frameShape.holes.push(hole);

    const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
      steps: 1,
      depth: 0.32,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    frameGeo.rotateX(-Math.PI / 2);
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x243146,
      metalness: 0.85,
      roughness: 0.32,
      roughnessMap: this.brushedMap,
    });
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    frameMesh.position.y = BOARD_BASE_Y;
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    this.dynamicGroup.add(frameMesh);
    this.dynamicDisposables.push(frameGeo, frameMat);

    // 4. Four turned brass corner registration pins (LatheGeometry)
    const pinPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.11, 0),
      new THREE.Vector2(0.11, 0.07),
      new THREE.Vector2(0.07, 0.10),
      new THREE.Vector2(0, 0.10),
    ];
    const pinGeo = new THREE.LatheGeometry(pinPts, 16);
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a45c,
      metalness: 0.9,
      roughness: 0.24,
    });
    this.dynamicDisposables.push(pinGeo, brassMat);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pin = new THREE.Mesh(pinGeo, brassMat);
        pin.position.set(sx * (half + 0.17), BOARD_BASE_Y + 0.32, sz * (half + 0.17));
        pin.castShadow = true;
        this.dynamicGroup.add(pin);
      }
    }

    // Helper to build a flat area highlight plate + edge outline
    const buildAreaPlate = (pts: Array<{ x: number; y: number }>, colorHex: number, edgeHex: number) => {
      const shape = new THREE.Shape();
      // Shape is in XY, rotated -PI/2 around X -> (x, y) maps to (x, 0, -y)
      // So to land at world (X = px - half, Z = half - py), shape takes (px - half, py - half)
      pts.forEach((pt, idx) => {
        const sx = pt.x - half;
        const sy = pt.y - half;
        if (idx === 0) shape.moveTo(sx, sy);
        else shape.lineTo(sx, sy);
      });
      shape.closePath();

      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.32,
        transparent: true,
        opacity: 0.34,
        roughness: 0.4,
        metalness: 0.1,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = PLATE_Y;

      const edgePts = pts.map((pt) => {
        const [wx, wz] = toWorldXZ(pt.x, pt.y);
        return new THREE.Vector3(wx, PLATE_Y + 0.015, wz);
      });
      const edgeGeo = new THREE.BufferGeometry().setFromPoints(edgePts);
      const edgeMat = new THREE.LineBasicMaterial({
        color: edgeHex,
        transparent: true,
        opacity: 0.9,
      });
      const edge = new THREE.LineLoop(edgeGeo, edgeMat);

      this.dynamicGroup.add(mesh, edge);
      this.dynamicDisposables.push(geo, mat, edgeGeo, edgeMat);
      return { mesh, edge };
    };

    // 5. c^2 tilted plate
    const c2Obj = buildAreaPlate(c2Square, 0xf59e0b, 0xfcd34d);
    this.c2Mesh = c2Obj.mesh;
    this.c2Edge = c2Obj.edge;

    // 6. a^2 plate at [0, a] x [b, a+b]
    const a2Obj = buildAreaPlate(
      [
        { x: 0, y: b },
        { x: a, y: b },
        { x: a, y: S },
        { x: 0, y: S },
      ],
      0x38bdf8,
      0x7dd3fc,
    );
    this.a2Mesh = a2Obj.mesh;
    this.a2Edge = a2Obj.edge;

    // 7. b^2 plate at [a, a+b] x [0, b]
    const b2Obj = buildAreaPlate(
      [
        { x: a, y: 0 },
        { x: S, y: 0 },
        { x: S, y: b },
        { x: a, y: b },
      ],
      0x34d399,
      0x6ee7b7,
    );
    this.b2Mesh = b2Obj.mesh;
    this.b2Edge = b2Obj.edge;

    // 8. Four pastel beveled right-triangle blocks
    const pastelHexes = [0x93c5fd, 0xa5f3fc, 0xbfdbfe, 0xbbe6fd];
    baseTriangles.forEach((verts, idx) => {
      const shape = new THREE.Shape();
      verts.forEach((pt, vIdx) => {
        const sx = pt.x - half;
        const sy = pt.y - half;
        if (vIdx === 0) shape.moveTo(sx, sy);
        else shape.lineTo(sx, sy);
      });
      shape.closePath();

      const triGeo = new THREE.ExtrudeGeometry(shape, {
        steps: 1,
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 2,
      });
      triGeo.rotateX(-Math.PI / 2);

      const triMat = new THREE.MeshStandardMaterial({
        color: pastelHexes[idx],
        roughness: 0.36,
        metalness: 0.12,
      });
      const triMesh = new THREE.Mesh(triGeo, triMat);
      triMesh.position.y = TRI_Y;
      triMesh.castShadow = true;
      triMesh.receiveShadow = true;

      // Crisp dark border edge on top face for crisp geometric read
      const topOutlinePts = verts.map((pt) => {
        const [wx, wz] = toWorldXZ(pt.x, pt.y);
        return new THREE.Vector3(wx, 0.265, wz);
      });
      const outlineGeo = new THREE.BufferGeometry().setFromPoints(topOutlinePts);
      const outlineMat = new THREE.LineBasicMaterial({ color: 0x0f172a });
      const outline = new THREE.LineLoop(outlineGeo, outlineMat);
      triMesh.add(outline);

      this.dynamicGroup.add(triMesh);
      this.triMeshes.push(triMesh);
      this.dynamicDisposables.push(triGeo, triMat, outlineGeo, outlineMat);
    });

    // Adjust camera distance smoothly if preset hasn't been dragged
    this.setCameraPreset(this.activePreset, S);
  }

  public update(state: PythagorasFrameState, dt: number): ProjectedLabel[] {
    if (Math.abs(state.a - this.currentA) > 1e-4 || Math.abs(state.b - this.currentB) > 1e-4) {
      this.rebuildGeometry(state);
    }

    // Apply smooth linear translation offsets to the 4 triangles
    for (let i = 0; i < this.triMeshes.length; i++) {
      const [dx, dy] = state.offsets[i];
      // Local +x -> World +X, Local +y -> World -Z
      this.triMeshes[i].position.set(dx, TRI_Y, -dy);
    }

    // Update area highlight opacities
    if (this.c2Mesh && this.c2Edge) {
      this.c2Mesh.visible = state.c2Alpha > 0.01;
      this.c2Edge.visible = state.c2Alpha > 0.01;
      (this.c2Mesh.material as THREE.MeshStandardMaterial).opacity = 0.34 * state.c2Alpha;
      (this.c2Edge.material as THREE.LineBasicMaterial).opacity = 0.9 * state.c2Alpha;
    }
    if (this.a2Mesh && this.a2Edge) {
      this.a2Mesh.visible = state.abAlpha > 0.01;
      this.a2Edge.visible = state.abAlpha > 0.01;
      (this.a2Mesh.material as THREE.MeshStandardMaterial).opacity = 0.34 * state.abAlpha;
      (this.a2Edge.material as THREE.LineBasicMaterial).opacity = 0.9 * state.abAlpha;
    }
    if (this.b2Mesh && this.b2Edge) {
      this.b2Mesh.visible = state.abAlpha > 0.01;
      this.b2Edge.visible = state.abAlpha > 0.01;
      (this.b2Mesh.material as THREE.MeshStandardMaterial).opacity = 0.34 * state.abAlpha;
      (this.b2Edge.material as THREE.LineBasicMaterial).opacity = 0.9 * state.abAlpha;
    }

    // Damped camera transitions
    if (this.activeCameraGoal) {
      const lambda = 7.0;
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
      if (dist < 0.03) {
        this.activeCameraGoal = null;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    // Project 3D anchor points for crisp DOM labels
    const half = state.outerSize * 0.5;
    const width = this.container.clientWidth || 1;
    const height = this.container.clientHeight || 1;

    const projectLocal = (
      id: ProjectedLabel['id'],
      lx: number,
      ly: number,
      yWorld: number,
      opacity: number,
    ): ProjectedLabel => {
      _vec3.set(lx - half, yWorld, half - ly);
      _vec3.project(this.camera);
      return {
        id,
        x: ((_vec3.x + 1) * 0.5) * width,
        y: ((-_vec3.y + 1) * 0.5) * height,
        visible: opacity > 0.05 && _vec3.z < 1,
        opacity,
      };
    };

    return [
      projectLocal('c2', state.outerSize * 0.5, state.outerSize * 0.5, PLATE_Y + 0.08, state.c2Alpha),
      projectLocal('a2', state.a * 0.5, state.b + state.a * 0.5, PLATE_Y + 0.08, state.abAlpha),
      projectLocal('b2', state.a + state.b * 0.5, state.b * 0.5, PLATE_Y + 0.08, state.abAlpha),
      projectLocal('legA', state.a * 0.5, -0.35, BOARD_BASE_Y + 0.35, 1),
      projectLocal('legB', -0.38, state.b * 0.5, BOARD_BASE_Y + 0.35, 1),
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
    this.dynamicDisposables.forEach((d) => d.dispose());
    this.staticDisposables.forEach((d) => d.dispose());
    this.envTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
