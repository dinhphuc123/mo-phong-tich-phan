import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { IntegralFrameState } from '../physics/integralProof';

export type IntegralCameraPreset = 'iso' | 'front' | 'top';

export interface IntegralProjectedLabel {
  id: 'boundA' | 'boundB' | 'curve' | 'solid';
  x: number;
  y: number;
  visible: boolean;
  opacity: number;
}

export class IntegralBenchScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  private dynamicGroup: THREE.Group;
  private gridHelper: THREE.GridHelper | null = null;
  private axisGroup: THREE.Group | null = null;
  private curveLine: THREE.Line | null = null;
  private solidMesh: THREE.Mesh | null = null;
  private currentTheme: 'dark' | 'light' = 'dark';

  private targetCamPos = new THREE.Vector3(6.2, 4.6, 8.8);
  private targetLookAt = new THREE.Vector3(1.8, 1.4, 0);
  private isLerpingCamera = false;

  private lastStateKey = '';

  constructor(container: HTMLElement) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060b14);
    this.scene.fog = new THREE.FogExp2(0x060b14, 0.022);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 150);
    this.camera.position.copy(this.targetCamPos);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.copy(this.targetLookAt);
    this.controls.addEventListener('start', () => {
      this.isLerpingCamera = false;
    });

    // Lighting
    const ambient = new THREE.AmbientLight(0xdbeafe, 0.75);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.15);
    dirLight.position.set(8, 12, 10);
    this.scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rimLight.position.set(-8, 6, -8);
    this.scene.add(rimLight);

    // Optical bench grid + axes
    this.buildEnvironment('dark');

    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.dynamicGroup);
  }

  private buildEnvironment(theme: 'dark' | 'light') {
    if (this.gridHelper) {
      this.scene.remove(this.gridHelper);
      this.gridHelper.geometry.dispose();
    }
    if (this.axisGroup) {
      this.scene.remove(this.axisGroup);
    }

    const isLight = theme === 'light';
    const bgHex = isLight ? 0xf8fafc : 0x060b14;
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.FogExp2(bgHex, isLight ? 0.012 : 0.022);

    this.gridHelper = new THREE.GridHelper(
      24,
      24,
      isLight ? 0x94a3b8 : 0x1e3a5f,
      isLight ? 0xe2e8f0 : 0x111c2d,
    );
    this.gridHelper.position.y = -0.005;
    this.scene.add(this.gridHelper);

    const axisGroup = new THREE.Group();
    const mainAxisHex = isLight ? 0x0f172a : 0xe2e8f0;
    const zAxisHex = isLight ? 0x94a3b8 : 0x475569;
    const mainMat = new THREE.MeshBasicMaterial({ color: mainAxisHex });
    const zMat = new THREE.MeshBasicMaterial({ color: zAxisHex, transparent: true, opacity: 0.65 });

    // 1. Bold Ox axis (-5.5 -> 7.8) + 3D cone arrowhead
    const xLen = 7.8 - (-5.5);
    const xShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, xLen, 12), mainMat);
    xShaft.rotation.z = -Math.PI / 2;
    xShaft.position.set((-5.5 + 7.8) / 2, 0, 0);
    axisGroup.add(xShaft);

    const xCone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 16), mainMat);
    xCone.rotation.z = -Math.PI / 2;
    xCone.position.set(7.92, 0, 0);
    axisGroup.add(xCone);

    // 2. Bold Oy axis (-3.5 -> 6.8) + 3D cone arrowhead
    const yLen = 6.8 - (-3.5);
    const yShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, yLen, 12), mainMat);
    yShaft.position.set(0, (-3.5 + 6.8) / 2, 0);
    axisGroup.add(yShaft);

    const yCone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 16), mainMat);
    yCone.position.set(0, 6.92, 0);
    axisGroup.add(yCone);

    // 3. Subtle Oz axis (-4.5 -> 4.8) + smaller 3D cone arrowhead
    const zLen = 4.8 - (-4.5);
    const zShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, zLen, 10), zMat);
    zShaft.rotation.x = Math.PI / 2;
    zShaft.position.set(0, 0, (-4.5 + 4.8) / 2);
    axisGroup.add(zShaft);

    const zCone = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 14), zMat);
    zCone.rotation.x = Math.PI / 2;
    zCone.position.set(0, 0, 4.9);
    axisGroup.add(zCone);

    // 4. Perpendicular short tick marks on Ox and Oy
    const tickPts: THREE.Vector3[] = [];
    for (let x = -4; x <= 7; x++) {
      if (x === 0) continue;
      tickPts.push(new THREE.Vector3(x, -0.09, 0), new THREE.Vector3(x, 0.09, 0));
    }
    for (let y = -3; y <= 6; y++) {
      if (y === 0) continue;
      tickPts.push(new THREE.Vector3(-0.09, y, 0), new THREE.Vector3(0.09, y, 0));
    }
    const tickGeo = new THREE.BufferGeometry().setFromPoints(tickPts);
    const tickLineMat = new THREE.LineBasicMaterial({ color: mainAxisHex });
    axisGroup.add(new THREE.LineSegments(tickGeo, tickLineMat));

    // 5. Textbook Serif Italic Labels (O, x, y, z) & Tick Numbers
    const tickColor = isLight ? '#334155' : '#94a3b8';
    const labelColor = isLight ? '#0f172a' : '#f8fafc';
    const zLabelColor = isLight ? '#64748b' : '#64748b';

    const makeSprite = (text: string, color: string, font: string, scale = 0.42) => {
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 48, 32);
      const tex = new THREE.CanvasTexture(c);
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(scale * 1.5, scale, 1);
      return sp;
    };

    for (let x = -4; x <= 7; x++) {
      if (x === 0) continue;
      const sp = makeSprite(String(x), tickColor, '600 30px "Times New Roman", Georgia, serif', 0.36);
      sp.position.set(x, -0.34, 0);
      axisGroup.add(sp);
    }
    for (let y = -3; y <= 6; y++) {
      if (y === 0) continue;
      const sp = makeSprite(String(y), tickColor, '600 30px "Times New Roman", Georgia, serif', 0.36);
      sp.position.set(-0.36, y, 0);
      axisGroup.add(sp);
    }

    const originLbl = makeSprite('O', labelColor, 'italic bold 36px "Times New Roman", Georgia, serif', 0.46);
    originLbl.position.set(-0.28, -0.32, 0);
    axisGroup.add(originLbl);

    const xLbl = makeSprite('x', labelColor, 'italic bold 38px "Times New Roman", Georgia, serif', 0.5);
    xLbl.position.set(8.2, -0.25, 0);
    axisGroup.add(xLbl);

    const yLbl = makeSprite('y', labelColor, 'italic bold 38px "Times New Roman", Georgia, serif', 0.5);
    yLbl.position.set(-0.32, 7.22, 0);
    axisGroup.add(yLbl);

    const zLbl = makeSprite('z', zLabelColor, 'italic bold 34px "Times New Roman", Georgia, serif', 0.42);
    zLbl.position.set(0.24, -0.22, 5.18);
    axisGroup.add(zLbl);

    this.axisGroup = axisGroup;
    this.scene.add(axisGroup);
  }

  public capturePNG(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  public setTheme(theme: 'dark' | 'light') {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    this.buildEnvironment(theme);
    this.lastStateKey = '';
  }

  public setCameraPreset(preset: IntegralCameraPreset) {
    if (preset === 'iso') {
      this.targetCamPos.set(6.2, 4.6, 8.8);
      this.targetLookAt.set(1.8, 1.4, 0);
    } else if (preset === 'front') {
      this.targetCamPos.set(1.8, 1.6, 10.5);
      this.targetLookAt.set(1.8, 1.4, 0);
    } else {
      this.targetCamPos.set(1.8, 11.5, 2.2);
      this.targetLookAt.set(1.8, 0.5, 0);
    }
    this.isLerpingCamera = true;
  }

  private clearDynamic() {
    while (this.dynamicGroup.children.length > 0) {
      const child = this.dynamicGroup.children[0];
      this.dynamicGroup.remove(child);
      if (child instanceof THREE.Mesh || child instanceof THREE.Line || child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    }
    this.curveLine = null;
    this.solidMesh = null;
  }

  public update(state: IntegralFrameState): IntegralProjectedLabel[] {
    const stateKey = `${state.funcLabel}|${state.enableG}|${state.gLabel}|${state.a.toFixed(2)}|${state.b.toFixed(2)}|${state.n}|${state.method}|${state.showSolid}|${Math.round(state.revolveAngle)}|${this.currentTheme}`;

    if (stateKey !== this.lastStateKey) {
      this.lastStateKey = stateKey;
      this.rebuildGeometry(state);
    }

    if (this.isLerpingCamera) {
      this.camera.position.lerp(this.targetCamPos, 0.08);
      this.controls.target.lerp(this.targetLookAt, 0.08);
      if (this.camera.position.distanceTo(this.targetCamPos) < 0.05) {
        this.isLerpingCamera = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    return this.computeProjectedLabels(state);
  }

  private rebuildGeometry(state: IntegralFrameState) {
    this.clearDynamic();
    const { a, b, n, method, showSolid, revolveAngle, enableG, evalFn, evalG, intersections } = state;
    const safeY = (fn: (x: number) => number, x: number) => {
      const v = fn(x);
      return Number.isFinite(v) ? Math.max(-6, Math.min(8, v)) : 0;
    };

    // 1. Helper to draw a cleanly clipped curve within y in [-3.4, 6.6] (no flat clamping kinks)
    const xStart = Math.min(-3.5, a - 1.2);
    const xEnd = Math.max(6.5, b + 1.2);
    const Y_MIN_CLIP = -3.4;
    const Y_MAX_CLIP = 6.6;

    const addClippedCurve = (fn: (x: number) => number, color: number) => {
      const mat = new THREE.LineBasicMaterial({ color, linewidth: 2 });
      let segment: THREE.Vector3[] = [];
      const flush = () => {
        if (segment.length >= 2) {
          const geo = new THREE.BufferGeometry().setFromPoints(segment);
          const line = new THREE.Line(geo, mat);
          this.dynamicGroup.add(line);
          if (!this.curveLine) this.curveLine = line;
        }
        segment = [];
      };

      const steps = 260;
      for (let i = 0; i <= steps; i++) {
        const x = xStart + (i / steps) * (xEnd - xStart);
        const y = fn(x);
        if (Number.isFinite(y) && y >= Y_MIN_CLIP && y <= Y_MAX_CLIP) {
          segment.push(new THREE.Vector3(x, y, 0));
        } else {
          flush();
        }
      }
      flush();
    };

    addClippedCurve(evalFn, 0x34d399);

    // 1b. Second curve y = g(x) if enabled
    if (enableG) {
      addClippedCurve(evalG, 0xc084fc);

      // Intersection spheres
      const dotGeo = new THREE.SphereGeometry(0.11, 16, 16);
      const dotMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
      intersections.forEach((pt) => {
        if (pt.y >= Y_MIN_CLIP && pt.y <= Y_MAX_CLIP) {
          const m = new THREE.Mesh(dotGeo, dotMat);
          m.position.set(pt.x, pt.y, 0);
          this.dynamicGroup.add(m);
        }
      });
    }

    // 2. Bound markers at a and b
    [a, b].forEach((bx) => {
      const topY = enableG
        ? Math.max(safeY(evalFn, bx), safeY(evalG, bx))
        : safeY(evalFn, bx);
      const botY = enableG
        ? Math.min(safeY(evalFn, bx), safeY(evalG, bx))
        : -0.2;
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(bx, botY, 0),
        new THREE.Vector3(bx, topY, 0),
      ]);
      const mat = new THREE.LineBasicMaterial({ color: 0xfbbf24 });
      this.dynamicGroup.add(new THREE.Line(geo, mat));
    });

    if (b <= a) return;

    // 3. Either 3D Solid of Revolution (exact Oxy -> Ox sweep 0°..360°) or 3D Riemann Blocks
    if (showSolid) {
      const thetaRad = (revolveAngle / 180) * Math.PI;
      const xSegs = 64;
      const phiSegs = Math.max(2, Math.round((revolveAngle / 360) * 56));

      // Helper: build flat cross-section mesh of region (H) at angle phi around Ox
      const buildCrossSectionMesh = (phi: number, color: number, opacity: number, edgeColor: number) => {
        const positions: number[] = [];
        const indices: number[] = [];
        const cosP = Math.cos(phi);
        const sinP = Math.sin(phi);

        for (let i = 0; i <= xSegs; i++) {
          const x = a + (i / xSegs) * (b - a);
          const y1 = safeY(evalFn, x);
          const y0 = enableG ? safeY(evalG, x) : 0;
          positions.push(x, y0 * cosP, y0 * sinP);
          positions.push(x, y1 * cosP, y1 * sinP);
          if (i < xSegs) {
            const base = i * 2;
            indices.push(base, base + 1, base + 2);
            indices.push(base + 1, base + 3, base + 2);
          }
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();

        const mat = new THREE.MeshPhysicalMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.25,
          roughness: 0.3,
          transparent: true,
          opacity,
          side: THREE.DoubleSide,
        });
        this.dynamicGroup.add(new THREE.Mesh(geo, mat));

        // Crisp glowing outline of the rotating flat region (H)
        const outlinePts: THREE.Vector3[] = [];
        for (let i = 0; i <= xSegs; i++) {
          const x = a + (i / xSegs) * (b - a);
          const y1 = safeY(evalFn, x);
          outlinePts.push(new THREE.Vector3(x, y1 * cosP, y1 * sinP));
        }
        for (let i = xSegs; i >= 0; i--) {
          const x = a + (i / xSegs) * (b - a);
          const y0 = enableG ? safeY(evalG, x) : 0;
          outlinePts.push(new THREE.Vector3(x, y0 * cosP, y0 * sinP));
        }
        outlinePts.push(outlinePts[0].clone());
        const outGeo = new THREE.BufferGeometry().setFromPoints(outlinePts);
        const outMat = new THREE.LineBasicMaterial({ color: edgeColor });
        this.dynamicGroup.add(new THREE.Line(outGeo, outMat));
      };

      // Helper: build exact revolved surface (x, y(x)*cos(phi), y(x)*sin(phi)) for phi in [0, thetaRad]
      const buildRevolvedSurface = (
        fn: (x: number) => number,
        color: number,
        emissive: number,
        opacity: number,
      ) => {
        const positions: number[] = [];
        const indices: number[] = [];

        for (let j = 0; j <= phiSegs; j++) {
          const phi = (j / phiSegs) * thetaRad;
          const cosP = Math.cos(phi);
          const sinP = Math.sin(phi);
          for (let i = 0; i <= xSegs; i++) {
            const x = a + (i / xSegs) * (b - a);
            const r = safeY(fn, x);
            positions.push(x, r * cosP, r * sinP);
          }
        }

        const stride = xSegs + 1;
        for (let j = 0; j < phiSegs; j++) {
          for (let i = 0; i < xSegs; i++) {
            const aIdx = j * stride + i;
            const bIdx = aIdx + 1;
            const cIdx = (j + 1) * stride + i;
            const dIdx = cIdx + 1;
            indices.push(aIdx, cIdx, bIdx);
            indices.push(bIdx, cIdx, dIdx);
          }
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();

        const mat = new THREE.MeshPhysicalMaterial({
          color,
          emissive,
          emissiveIntensity: 0.28,
          roughness: 0.25,
          metalness: 0.08,
          transparent: true,
          opacity,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(geo, mat);
        this.dynamicGroup.add(mesh);
        this.solidMesh = mesh;

        // Subtle meridian/parallel wireframe ribs
        const wireGeo = new THREE.WireframeGeometry(geo);
        const wireMat = new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity: 0.14,
        });
        this.dynamicGroup.add(new THREE.LineSegments(wireGeo, wireMat));
      };

      // Helper: build swept end-cap sector at x = bx between y0 and y1
      const buildEndCap = (bx: number, color: number) => {
        const y1 = safeY(evalFn, bx);
        const y0 = enableG ? safeY(evalG, bx) : 0;
        if (Math.abs(y1 - y0) < 1e-4) return;
        const positions: number[] = [];
        const indices: number[] = [];
        for (let j = 0; j <= phiSegs; j++) {
          const phi = (j / phiSegs) * thetaRad;
          const cosP = Math.cos(phi);
          const sinP = Math.sin(phi);
          positions.push(bx, y0 * cosP, y0 * sinP);
          positions.push(bx, y1 * cosP, y1 * sinP);
          if (j < phiSegs) {
            const base = j * 2;
            indices.push(base, base + 1, base + 2);
            indices.push(base + 1, base + 3, base + 2);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        const mat = new THREE.MeshPhysicalMaterial({
          color,
          roughness: 0.3,
          transparent: true,
          opacity: 0.36,
          side: THREE.DoubleSide,
        });
        this.dynamicGroup.add(new THREE.Mesh(geo, mat));
      };

      // Always show starting flat region (H) in Oxy (phi = 0)
      buildCrossSectionMesh(0, 0x34d399, 0.35, 0x34d399);

      if (revolveAngle > 1) {
        buildRevolvedSurface(evalFn, 0x38bdf8, 0x0c4a6e, 0.48);
        if (enableG) {
          buildRevolvedSurface(evalG, 0xc084fc, 0x581c87, 0.38);
        }
        buildEndCap(a, 0x38bdf8);
        buildEndCap(b, 0x38bdf8);

        // Show rotating leading-edge flat cross-section (H_theta) when sweeping (0 < theta < 360)
        if (revolveAngle < 359) {
          buildCrossSectionMesh(thetaRad, 0xfbbf24, 0.55, 0xfde047);
        }
      }
    } else {
      const dx = (b - a) / n;
      const depth = 0.45;
      const posMat = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0369a1,
        emissiveIntensity: 0.25,
        roughness: 0.3,
        transparent: true,
        opacity: 0.52,
      });
      const negMat = new THREE.MeshPhysicalMaterial({
        color: 0xf87171,
        emissive: 0x991b1b,
        emissiveIntensity: 0.25,
        roughness: 0.3,
        transparent: true,
        opacity: 0.52,
      });
      const edgeMat = new THREE.LineBasicMaterial({
        color: this.currentTheme === 'light' ? 0x0f172a : 0xe0f2fe,
        transparent: true,
        opacity: n > 45 ? 0.2 : 0.55,
      });

      for (let i = 0; i < n; i++) {
        const x0 = a + i * dx;
        const x1 = x0 + dx;
        const sample = (fn: (x: number) => number) => {
          if (method === 'left') return safeY(fn, x0);
          if (method === 'right') return safeY(fn, x1);
          if (method === 'mid') return safeY(fn, (x0 + x1) / 2);
          return (safeY(fn, x0) + safeY(fn, x1)) / 2;
        };

        const yTop = sample(evalFn);
        const yBot = enableG ? sample(evalG) : 0;
        const h = yTop - yBot;

        if (Math.abs(h) < 1e-4) continue;
        const boxGeo = new THREE.BoxGeometry(Math.max(0.01, dx * 0.96), Math.abs(h), depth);
        const mesh = new THREE.Mesh(boxGeo, h >= 0 ? posMat : negMat);
        mesh.position.set((x0 + x1) / 2, (yTop + yBot) / 2, 0);
        this.dynamicGroup.add(mesh);

        if (n <= 50) {
          const edges = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), edgeMat);
          edges.position.copy(mesh.position);
          this.dynamicGroup.add(edges);
        }
      }
    }
  }

  private project(pos: THREE.Vector3): { x: number; y: number; visible: boolean } {
    const v = pos.clone().project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      visible: v.z < 1 && v.x >= -1.1 && v.x <= 1.1 && v.y >= -1.1 && v.y <= 1.1,
    };
  }

  private computeProjectedLabels(state: IntegralFrameState): IntegralProjectedLabel[] {
    const midX = (state.a + state.b) / 2;
    const midY = state.evalFn(midX);
    const safeMidY = Number.isFinite(midY) ? Math.max(-4, Math.min(6, midY)) : 1;

    const pA = this.project(new THREE.Vector3(state.a, -0.45, 0));
    const pB = this.project(new THREE.Vector3(state.b, -0.45, 0));
    const pCurve = this.project(new THREE.Vector3(midX, safeMidY + 0.65, 0));
    const pSolid = this.project(new THREE.Vector3(midX, -Math.abs(safeMidY) - 0.5, 0));

    return [
      { id: 'boundA', ...pA, opacity: 1 },
      { id: 'boundB', ...pB, opacity: 1 },
      { id: 'curve', ...pCurve, opacity: 1 },
      { id: 'solid', ...pSolid, opacity: state.showSolid ? 1 : 0 },
    ];
  }

  public resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public dispose() {
    this.clearDynamic();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
