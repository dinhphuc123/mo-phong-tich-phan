import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { OxyzComputed, OxyzParams } from '../physics/oxyzMath';

export class OxyzBenchScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  private gridHelper: THREE.GridHelper | null = null;
  private axisGroup: THREE.Group | null = null;
  private dynamicGroup: THREE.Group;
  private currentTheme: 'dark' | 'light' = 'dark';
  private lastKey = '';

  constructor(container: HTMLElement) {
    this.container = container;
    this.scene = new THREE.Scene();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 150);
    this.camera.position.set(7.5, 6.0, 8.5);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.set(0, 1, 0);

    const ambient = new THREE.AmbientLight(0xdbeafe, 0.8);
    this.scene.add(ambient);
    const dir = new THREE.DirectionalLight(0xffffff, 1.1);
    dir.position.set(8, 12, 10);
    this.scene.add(dir);

    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.dynamicGroup);

    this.buildEnvironment('dark');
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
    this.scene.fog = new THREE.FogExp2(bgHex, isLight ? 0.012 : 0.018);

    this.gridHelper = new THREE.GridHelper(
      16,
      16,
      isLight ? 0x94a3b8 : 0x1e3a5f,
      isLight ? 0xe2e8f0 : 0x111c2d,
    );
    this.gridHelper.position.y = -0.005;
    this.scene.add(this.gridHelper);

    const axisGroup = new THREE.Group();
    const axisHex = isLight ? 0x0f172a : 0xe2e8f0;
    const mat = new THREE.MeshBasicMaterial({ color: axisHex });

    // Ox, Oy, Oz bold shafts (-5 -> 6) with 3D cone arrowheads
    const len = 11;
    const xShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 12), mat);
    xShaft.rotation.z = -Math.PI / 2;
    xShaft.position.set(0.5, 0, 0);
    axisGroup.add(xShaft);
    const xCone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 16), mat);
    xCone.rotation.z = -Math.PI / 2;
    xCone.position.set(6.1, 0, 0);
    axisGroup.add(xCone);

    const yShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 12), mat);
    yShaft.position.set(0, 0.5, 0);
    axisGroup.add(yShaft);
    const yCone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 16), mat);
    yCone.position.set(0, 6.1, 0);
    axisGroup.add(yCone);

    const zShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 12), mat);
    zShaft.rotation.x = Math.PI / 2;
    zShaft.position.set(0, 0, 0.5);
    axisGroup.add(zShaft);
    const zCone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 16), mat);
    zCone.rotation.x = Math.PI / 2;
    zCone.position.set(0, 0, 6.1);
    axisGroup.add(zCone);

    const labelColor = isLight ? '#0f172a' : '#f8fafc';
    const makeSprite = (text: string, color: string, scale = 0.48) => {
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      ctx.font = 'italic bold 38px "Times New Roman", Georgia, serif';
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 48, 32);
      const tex = new THREE.CanvasTexture(c);
      const sm = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      const sp = new THREE.Sprite(sm);
      sp.scale.set(scale * 1.5, scale, 1);
      return sp;
    };

    const oLbl = makeSprite('O', labelColor, 0.44);
    oLbl.position.set(-0.32, -0.32, -0.2);
    axisGroup.add(oLbl);

    const xLbl = makeSprite('x', labelColor);
    xLbl.position.set(6.45, -0.25, 0);
    axisGroup.add(xLbl);

    const yLbl = makeSprite('y', labelColor);
    yLbl.position.set(-0.3, 6.45, 0);
    axisGroup.add(yLbl);

    const zLbl = makeSprite('z', labelColor);
    zLbl.position.set(0.28, -0.25, 6.45);
    axisGroup.add(zLbl);

    this.axisGroup = axisGroup;
    this.scene.add(axisGroup);
  }

  public setTheme(theme: 'dark' | 'light') {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    this.buildEnvironment(theme);
    this.lastKey = '';
  }

  public capturePNG(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  private clearDynamic() {
    while (this.dynamicGroup.children.length > 0) {
      const child = this.dynamicGroup.children[0];
      this.dynamicGroup.remove(child);
      if (child instanceof THREE.Mesh || child instanceof THREE.Line || child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    }
  }

  public update(params: OxyzParams, computed: OxyzComputed) {
    const key = JSON.stringify(params) + this.currentTheme;
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.rebuild(params, computed);
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  private rebuild(p: OxyzParams, c: OxyzComputed) {
    this.clearDynamic();
    const normal = new THREE.Vector3(p.planeA, p.planeB, p.planeC);
    const nLen = normal.length();

    // 1. Plane (P) + Normal vector n
    if (p.showPlane && nLen > 1e-4) {
      const nUnit = normal.clone().divideScalar(nLen);
      const planeCenter = nUnit.clone().multiplyScalar(-p.planeD / nLen);

      const planeGeo = new THREE.PlaneGeometry(10, 10, 10, 10);
      const planeMat = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0369a1,
        emissiveIntensity: 0.2,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
      });
      const planeMesh = new THREE.Mesh(planeGeo, planeMat);
      planeMesh.position.copy(planeCenter);
      planeMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nUnit);
      this.dynamicGroup.add(planeMesh);

      const wire = new THREE.LineSegments(
        new THREE.WireframeGeometry(planeGeo),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22 }),
      );
      wire.position.copy(planeMesh.position);
      wire.quaternion.copy(planeMesh.quaternion);
      this.dynamicGroup.add(wire);

      // Normal vector arrow
      const arrow = new THREE.ArrowHelper(nUnit, planeCenter, Math.min(3, nLen), 0x34d399, 0.32, 0.16);
      this.dynamicGroup.add(arrow);
    }

    // 2. Line d + direction vector u
    if (p.showLine) {
      const m0 = new THREE.Vector3(p.lineM0.x, p.lineM0.y, p.lineM0.z);
      const u = new THREE.Vector3(p.lineU.x, p.lineU.y, p.lineU.z);
      const uLen = u.length();
      if (uLen > 1e-4) {
        const uUnit = u.clone().divideScalar(uLen);
        const p1 = m0.clone().addScaledVector(uUnit, -7);
        const p2 = m0.clone().addScaledVector(uUnit, 7);
        const lineGeo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
        this.dynamicGroup.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xfbbf24 })));

        const uArrow = new THREE.ArrowHelper(uUnit, m0, Math.min(3, uLen), 0xf59e0b, 0.3, 0.15);
        this.dynamicGroup.add(uArrow);

        const m0Dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 16, 16),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
        );
        m0Dot.position.copy(m0);
        this.dynamicGroup.add(m0Dot);
      }
    }

    // 3. Sphere (S) + intersection circle with (P)
    if (p.showSphere && p.sphereR > 0.05) {
      const center = new THREE.Vector3(p.sphereI.x, p.sphereI.y, p.sphereI.z);
      const sGeo = new THREE.SphereGeometry(p.sphereR, 36, 24);
      const sMat = new THREE.MeshPhysicalMaterial({
        color: 0xc084fc,
        emissive: 0x581c87,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
      });
      const sphereMesh = new THREE.Mesh(sGeo, sMat);
      sphereMesh.position.copy(center);
      this.dynamicGroup.add(sphereMesh);

      const sWire = new THREE.LineSegments(
        new THREE.WireframeGeometry(sGeo),
        new THREE.LineBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.16 }),
      );
      sWire.position.copy(center);
      this.dynamicGroup.add(sWire);

      const iDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xe879f9 }),
      );
      iDot.position.copy(center);
      this.dynamicGroup.add(iDot);

      // Intersection circle (C) when plane cuts sphere
      if (p.showPlane && nLen > 1e-4 && c.spherePlaneRelation === 'intersect' && c.intersectCircleRadius > 0.02) {
        const nUnit = normal.clone().divideScalar(nLen);
        const cPos = new THREE.Vector3(
          c.intersectCircleCenter.x,
          c.intersectCircleCenter.y,
          c.intersectCircleCenter.z,
        );
        const ringGeo = new THREE.TorusGeometry(c.intersectCircleRadius, 0.035, 12, 64);
        const ringMesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xfde047 }));
        ringMesh.position.copy(cPos);
        ringMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nUnit);
        this.dynamicGroup.add(ringMesh);
      }
    }

    // 4. Point A & orthogonal projection H onto (P)
    if (p.showPointA) {
      const aPos = new THREE.Vector3(p.pointA.x, p.pointA.y, p.pointA.z);
      const aDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
      );
      aDot.position.copy(aPos);
      this.dynamicGroup.add(aDot);

      if (p.showPlane && nLen > 1e-4) {
        const hPos = new THREE.Vector3(c.footH.x, c.footH.y, c.footH.z);
        const hDot = new THREE.Mesh(
          new THREE.SphereGeometry(0.1, 16, 16),
          new THREE.MeshBasicMaterial({ color: 0x34d399 }),
        );
        hDot.position.copy(hPos);
        this.dynamicGroup.add(hDot);

        const segGeo = new THREE.BufferGeometry().setFromPoints([aPos, hPos]);
        const segMat = new THREE.LineDashedMaterial({
          color: 0xf43f5e,
          dashSize: 0.18,
          gapSize: 0.1,
        });
        const seg = new THREE.Line(segGeo, segMat);
        seg.computeLineDistances();
        this.dynamicGroup.add(seg);
      }
    }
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
