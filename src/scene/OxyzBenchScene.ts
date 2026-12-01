import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import {
  AuxiliaryVisuals,
  formatObjectLabel3D,
  OxyzObject,
  Vec3,
  vNorm,
} from '../physics/oxyzMath';

export type OxyzCameraPreset = 'sgk3d' | 'oxy' | 'oyz' | 'ozx';

export interface OxyzProjectedLabel {
  key: string;
  tex: string;
  color: string;
  x: number;
  y: number;
  visible: boolean;
}

export class OxyzBenchScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private transformControls: TransformControls;
  private dragAnchor: THREE.Object3D;
  private raycaster = new THREE.Raycaster();
  private pickableMeshes: THREE.Object3D[] = [];
  private pointerDownPos = { x: 0, y: 0 };

  private selectedId: string | null = null;
  private snapEnabled = true;
  private onDragPoint?: (id: string, coords: Vec3) => void;
  private onSelectObject?: (id: string) => void;

  private gridHelper: THREE.GridHelper | null = null;
  private axisGroup: THREE.Group | null = null;
  private dynamicGroup: THREE.Group;
  private currentTheme: 'dark' | 'light' = 'light';
  private lastKey = '';

  private targetCamPos = new THREE.Vector3(8.5, 7.5, 6.2);
  private targetLookAt = new THREE.Vector3(0.5, 0.5, 1.2);
  private targetUp = new THREE.Vector3(0, 0, 1);
  private isLerpingCam = false;

  private labelAnchors: { key: string; pos: THREE.Vector3; tex: string; color: string }[] = [];

  constructor(
    container: HTMLElement,
    callbacks?: {
      onDragPoint?: (id: string, coords: Vec3) => void;
      onSelectObject?: (id: string) => void;
    },
  ) {
    this.container = container;
    this.onDragPoint = callbacks?.onDragPoint;
    this.onSelectObject = callbacks?.onSelectObject;
    this.scene = new THREE.Scene();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    // International & SGK Toán 12 Z-up convention!
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 160);
    this.camera.up.set(0, 0, 1);
    this.camera.position.copy(this.targetCamPos);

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
    this.controls.dampingFactor = 0.08;
    this.controls.target.copy(this.targetLookAt);
    this.controls.addEventListener('start', () => {
      this.isLerpingCam = false;
    });

    // Persistent 3D Drag Anchor + XYZ TransformControls Gizmo
    this.dragAnchor = new THREE.Object3D();
    this.scene.add(this.dragAnchor);

    this.transformControls = new TransformControls(this.camera, this.renderer.domElement);
    this.transformControls.setMode('translate');
    this.transformControls.size = 0.72;
    this.transformControls.translationSnap = 0.5;
    this.scene.add(this.transformControls.getHelper());

    this.transformControls.addEventListener('dragging-changed', (e) => {
      this.controls.enabled = !e.value;
    });

    this.transformControls.addEventListener('objectChange', () => {
      if (!this.selectedId || !this.onDragPoint) return;
      const clamp = (v: number) => Math.max(-5, Math.min(5.5, v));
      const round = (v: number) =>
        this.snapEnabled ? Math.round(v * 2) / 2 : Math.round(v * 100) / 100;
      const p = this.dragAnchor.position;
      const next: Vec3 = {
        x: round(clamp(p.x)),
        y: round(clamp(p.y)),
        z: round(clamp(p.z)),
      };
      this.onDragPoint(this.selectedId, next);
    });

    // 3D Raycast click-to-select
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);

    const ambient = new THREE.AmbientLight(0xffffff, 0.85);
    this.scene.add(ambient);
    const dir1 = new THREE.DirectionalLight(0xffffff, 0.95);
    dir1.position.set(10, 8, 14);
    this.scene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0x93c5fd, 0.45);
    dir2.position.set(-8, -8, 6);
    this.scene.add(dir2);

    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.dynamicGroup);

    this.buildEnvironment('light');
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
    this.scene.fog = new THREE.FogExp2(bgHex, isLight ? 0.01 : 0.016);

    // Horizontal (Oxy) floor grid at z = 0!
    this.gridHelper = new THREE.GridHelper(
      14,
      14,
      isLight ? 0x94a3b8 : 0x1e3a5f,
      isLight ? 0xe2e8f0 : 0x111c2d,
    );
    this.gridHelper.rotation.x = Math.PI / 2;
    this.gridHelper.position.z = -0.004;
    this.scene.add(this.gridHelper);

    const axisGroup = new THREE.Group();
    const axisHex = isLight ? 0x0f172a : 0xe2e8f0;
    const mat = new THREE.MeshBasicMaterial({ color: axisHex });

    // Ox (-5 -> 6), Oy (-5 -> 6), Oz (-4 -> 6)
    const addAxisShaft = (start: THREE.Vector3, end: THREE.Vector3) => {
      const dir = end.clone().sub(start);
      const len = dir.length();
      const mid = start.clone().addScaledVector(dir, 0.5);
      const unit = dir.clone().divideScalar(len);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, len, 12), mat);
      shaft.position.copy(mid);
      shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), unit);
      axisGroup.add(shaft);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 16), mat);
      cone.position.copy(end);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), unit);
      axisGroup.add(cone);
    };

    addAxisShaft(new THREE.Vector3(-5, 0, 0), new THREE.Vector3(6.1, 0, 0));
    addAxisShaft(new THREE.Vector3(0, -5, 0), new THREE.Vector3(0, 6.1, 0));
    addAxisShaft(new THREE.Vector3(0, 0, -3.5), new THREE.Vector3(0, 0, 6.1));

    // Perpendicular ticks on Ox, Oy, Oz
    const tickPts: THREE.Vector3[] = [];
    for (let k = -4; k <= 5; k++) {
      if (k === 0) continue;
      tickPts.push(new THREE.Vector3(k, -0.09, 0), new THREE.Vector3(k, 0.09, 0));
      tickPts.push(new THREE.Vector3(-0.09, k, 0), new THREE.Vector3(0.09, k, 0));
      if (k >= -3) {
        tickPts.push(new THREE.Vector3(-0.09, 0, k), new THREE.Vector3(0.09, 0, k));
      }
    }
    axisGroup.add(
      new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(tickPts),
        new THREE.LineBasicMaterial({ color: axisHex }),
      ),
    );

    // Sprites for O, x, y, z and tick numbers
    const tickColor = isLight ? '#475569' : '#94a3b8';
    const labelColor = isLight ? '#0f172a' : '#f8fafc';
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
      const sm = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      const sp = new THREE.Sprite(sm);
      sp.scale.set(scale * 1.5, scale, 1);
      return sp;
    };

    for (let k = -4; k <= 5; k++) {
      if (k === 0) continue;
      const sx = makeSprite(String(k), tickColor, '600 28px "Times New Roman", serif', 0.34);
      sx.position.set(k, -0.32, -0.15);
      axisGroup.add(sx);

      const sy = makeSprite(String(k), tickColor, '600 28px "Times New Roman", serif', 0.34);
      sy.position.set(-0.32, k, -0.15);
      axisGroup.add(sy);

      if (k >= -3) {
        const sz = makeSprite(String(k), tickColor, '600 28px "Times New Roman", serif', 0.34);
        sz.position.set(-0.32, -0.2, k);
        axisGroup.add(sz);
      }
    }

    const oLbl = makeSprite('O', labelColor, 'italic bold 38px "Times New Roman", serif', 0.46);
    oLbl.position.set(-0.32, -0.32, -0.25);
    axisGroup.add(oLbl);

    const xLbl = makeSprite('x', labelColor, 'italic bold 40px "Times New Roman", serif', 0.5);
    xLbl.position.set(6.5, -0.25, 0);
    axisGroup.add(xLbl);

    const yLbl = makeSprite('y', labelColor, 'italic bold 40px "Times New Roman", serif', 0.5);
    yLbl.position.set(-0.25, 6.5, 0);
    axisGroup.add(yLbl);

    const zLbl = makeSprite('z', labelColor, 'italic bold 40px "Times New Roman", serif', 0.5);
    zLbl.position.set(-0.28, -0.2, 6.55);
    axisGroup.add(zLbl);

    this.axisGroup = axisGroup;
    this.scene.add(axisGroup);
  }

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.transformControls.dragging) return;
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 25) return; // Ignore camera orbit drags

    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickableMeshes, false);
    if (hits.length > 0) {
      const hitId = hits[0].object.userData?.objId as string | undefined;
      if (hitId && this.onSelectObject) {
        this.onSelectObject(hitId);
      }
    }
  };

  public setSnap(enabled: boolean) {
    this.snapEnabled = enabled;
    this.transformControls.translationSnap = enabled ? 0.5 : null;
  }

  public setTheme(theme: 'dark' | 'light') {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    this.buildEnvironment(theme);
    this.lastKey = '';
  }

  public setCameraPreset(preset: OxyzCameraPreset) {
    if (preset === 'sgk3d') {
      this.targetCamPos.set(8.5, 7.5, 6.2);
      this.targetLookAt.set(0.5, 0.5, 1.2);
      this.targetUp.set(0, 0, 1);
    } else if (preset === 'oxy') {
      // Top-down onto (Oxy)
      this.targetCamPos.set(0.5, 0.5, 13.5);
      this.targetLookAt.set(0.5, 0.5, 0);
      this.targetUp.set(0, 1, 0);
    } else if (preset === 'oyz') {
      // Looking down +Ox onto (Oyz)
      this.targetCamPos.set(13.5, 0.5, 1.2);
      this.targetLookAt.set(0, 0.5, 1.2);
      this.targetUp.set(0, 0, 1);
    } else {
      // Looking down +Oy onto (Ozx)
      this.targetCamPos.set(0.5, 13.5, 1.2);
      this.targetLookAt.set(0.5, 0, 1.2);
      this.targetUp.set(0, 0, 1);
    }
    this.camera.up.copy(this.targetUp);
    this.isLerpingCam = true;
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
    this.labelAnchors = [];
    this.pickableMeshes = [];
  }

  private toV3(v: Vec3): THREE.Vector3 {
    return new THREE.Vector3(v.x, v.y, v.z);
  }

  private addDashedSegment(p1: THREE.Vector3, p2: THREE.Vector3, colorHex: string | number, opacity = 0.75) {
    const geo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
    const mat = new THREE.LineDashedMaterial({
      color: colorHex,
      dashSize: 0.16,
      gapSize: 0.1,
      transparent: true,
      opacity,
    });
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    this.dynamicGroup.add(line);
  }

  public update(
    objects: OxyzObject[],
    aux: AuxiliaryVisuals | null,
    selectedId: string | null = null,
  ): OxyzProjectedLabel[] {
    this.selectedId = selectedId;
    const key = JSON.stringify({ objects, aux, selectedId, t: this.currentTheme });
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.rebuild(objects, aux);
    }

    // Sync XYZ TransformControls Gizmo to selected Point
    const selPt = selectedId
      ? objects.find((o) => o.id === selectedId && o.type === 'point' && o.visible)
      : undefined;
    if (selPt && selPt.type === 'point') {
      if (!this.transformControls.dragging) {
        this.dragAnchor.position.set(selPt.coords.x, selPt.coords.y, selPt.coords.z);
      }
      if (this.transformControls.object !== this.dragAnchor) {
        this.transformControls.attach(this.dragAnchor);
      }
    } else if (this.transformControls.object) {
      this.transformControls.detach();
    }

    if (this.isLerpingCam) {
      this.camera.position.lerp(this.targetCamPos, 0.1);
      this.controls.target.lerp(this.targetLookAt, 0.1);
      if (this.camera.position.distanceTo(this.targetCamPos) < 0.05) {
        this.isLerpingCam = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    return this.projectLabels();
  }

  private rebuild(objects: OxyzObject[], aux: AuxiliaryVisuals | null) {
    this.clearDynamic();
    const guideColor = this.currentTheme === 'light' ? 0x64748b : 0x94a3b8;

    for (const obj of objects) {
      if (!obj.visible) continue;
      const col = new THREE.Color(obj.color);

      if (obj.type === 'point') {
        const p = this.toV3(obj.coords);
        const isSel = obj.id === this.selectedId;
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(isSel ? 0.17 : 0.13, 20, 20),
          new THREE.MeshBasicMaterial({ color: col }),
        );
        dot.position.copy(p);
        dot.userData.objId = obj.id;
        this.dynamicGroup.add(dot);
        this.pickableMeshes.push(dot);

        // Subtle selection halo ring
        if (isSel) {
          const halo = new THREE.Mesh(
            new THREE.SphereGeometry(0.25, 18, 18),
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.25 }),
          );
          halo.position.copy(p);
          this.dynamicGroup.add(halo);
        }

        this.labelAnchors.push({
          key: obj.id,
          pos: p.clone().add(new THREE.Vector3(0, 0, 0.28)),
          tex: formatObjectLabel3D(obj),
          color: obj.color,
        });

        // 3D Coordinate Guide Box onto (Oxy) and Ox, Oy, Oz!
        if (obj.showGuideBox) {
          const pxy = new THREE.Vector3(p.x, p.y, 0);
          const px = new THREE.Vector3(p.x, 0, 0);
          const py = new THREE.Vector3(0, p.y, 0);
          const pz = new THREE.Vector3(0, 0, p.z);
          this.addDashedSegment(p, pxy, guideColor, 0.65);
          this.addDashedSegment(pxy, px, guideColor, 0.55);
          this.addDashedSegment(pxy, py, guideColor, 0.55);
          this.addDashedSegment(p, pz, guideColor, 0.45);

          const footDot = new THREE.Mesh(
            new THREE.SphereGeometry(0.06, 12, 12),
            new THREE.MeshBasicMaterial({ color: guideColor }),
          );
          footDot.position.copy(pxy);
          this.dynamicGroup.add(footDot);
        }
      } else if (obj.type === 'vector') {
        const orig = this.toV3(obj.origin);
        const dir = this.toV3(obj.dir);
        const len = dir.length();
        if (len > 1e-4) {
          const unit = dir.clone().divideScalar(len);
          const arrow = new THREE.ArrowHelper(unit, orig, len, col.getHex(), 0.34, 0.16);
          this.dynamicGroup.add(arrow);
          this.labelAnchors.push({
            key: obj.id,
            pos: orig.clone().addScaledVector(unit, len + 0.25),
            tex: formatObjectLabel3D(obj),
            color: obj.color,
          });
        }
      } else if (obj.type === 'line') {
        const m0 = this.toV3(obj.m0);
        const u = this.toV3(obj.u);
        const len = u.length();
        if (len > 1e-4) {
          const unit = u.clone().divideScalar(len);
          const p1 = m0.clone().addScaledVector(unit, -7.5);
          const p2 = m0.clone().addScaledVector(unit, 7.5);
          const cyl = new THREE.Mesh(
            new THREE.CylinderGeometry(0.032, 0.032, 15, 10),
            new THREE.MeshBasicMaterial({ color: col }),
          );
          cyl.position.copy(m0);
          cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), unit);
          cyl.userData.objId = obj.id;
          this.dynamicGroup.add(cyl);
          this.pickableMeshes.push(cyl);

          const mDot = new THREE.Mesh(
            new THREE.SphereGeometry(0.09, 14, 14),
            new THREE.MeshBasicMaterial({ color: col }),
          );
          mDot.position.copy(m0);
          this.dynamicGroup.add(mDot);

          if (obj.showDirVec) {
            const arrow = new THREE.ArrowHelper(unit, m0, Math.min(2.8, len), col.getHex(), 0.32, 0.16);
            this.dynamicGroup.add(arrow);
          }

          this.labelAnchors.push({
            key: obj.id,
            pos: p2.clone().multiplyScalar(0.55).addScaledVector(m0, 0.45).add(new THREE.Vector3(0, 0, 0.28)),
            tex: formatObjectLabel3D(obj),
            color: obj.color,
          });
        }
      } else if (obj.type === 'plane') {
        const n = new THREE.Vector3(obj.a, obj.b, obj.c);
        const nLen = n.length();
        if (nLen > 1e-4) {
          const unit = n.clone().divideScalar(nLen);
          const center = unit.clone().multiplyScalar(-obj.d / nLen);

          const pGeo = new THREE.PlaneGeometry(9.5, 9.5, 8, 8);
          const pMat = new THREE.MeshPhysicalMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 0.12,
            transparent: true,
            opacity: 0.28,
            side: THREE.DoubleSide,
          });
          const mesh = new THREE.Mesh(pGeo, pMat);
          mesh.position.copy(center);
          mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), unit);
          this.dynamicGroup.add(mesh);

          const wire = new THREE.LineSegments(
            new THREE.WireframeGeometry(pGeo),
            new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.2 }),
          );
          wire.position.copy(center);
          wire.quaternion.copy(mesh.quaternion);
          this.dynamicGroup.add(wire);

          if (obj.showNormal) {
            const arrow = new THREE.ArrowHelper(unit, center, 2.2, col.getHex(), 0.32, 0.16);
            this.dynamicGroup.add(arrow);
            this.labelAnchors.push({
              key: `${obj.id}_n`,
              pos: center.clone().addScaledVector(unit, 2.45),
              tex: `\\vec{n}_{${obj.name}}`,
              color: obj.color,
            });
          }

          this.labelAnchors.push({
            key: obj.id,
            pos: center.clone().add(new THREE.Vector3(2.8, -2.8, 0.2)),
            tex: formatObjectLabel3D(obj),
            color: obj.color,
          });
        }
      } else if (obj.type === 'sphere') {
        const c = this.toV3(obj.center);
        const sGeo = new THREE.SphereGeometry(Math.max(0.1, obj.r), 36, 24);
        const sMat = new THREE.MeshPhysicalMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.15,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(sGeo, sMat);
        mesh.position.copy(c);
        this.dynamicGroup.add(mesh);

        const wire = new THREE.LineSegments(
          new THREE.WireframeGeometry(sGeo),
          new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.14 }),
        );
        wire.position.copy(c);
        this.dynamicGroup.add(wire);

        const iDot = new THREE.Mesh(
          new THREE.SphereGeometry(0.1, 14, 14),
          new THREE.MeshBasicMaterial({ color: col }),
        );
        iDot.position.copy(c);
        this.dynamicGroup.add(iDot);

        this.labelAnchors.push({
          key: obj.id,
          pos: c.clone().add(new THREE.Vector3(0, 0, obj.r + 0.3)),
          tex: `${formatObjectLabel3D(obj)}`,
          color: obj.color,
        });
      }
    }

    // Auxiliary Visuals from Pair Analysis
    if (aux) {
      aux.segments.forEach((seg) => {
        const p1 = this.toV3(seg.p1);
        const p2 = this.toV3(seg.p2);
        if (seg.dashed) {
          this.addDashedSegment(p1, p2, seg.color, 0.95);
        } else {
          const dir = p2.clone().sub(p1);
          const len = dir.length();
          if (len > 1e-4) {
            const cyl = new THREE.Mesh(
              new THREE.CylinderGeometry(0.032, 0.032, len, 10),
              new THREE.MeshBasicMaterial({ color: seg.color }),
            );
            cyl.position.copy(p1).addScaledVector(dir, 0.5);
            cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.divideScalar(len));
            this.dynamicGroup.add(cyl);
          }
        }
      });

      aux.points.forEach((pt, idx) => {
        const p = this.toV3(pt.pos);
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.12, 16, 16),
          new THREE.MeshBasicMaterial({ color: pt.color }),
        );
        dot.position.copy(p);
        this.dynamicGroup.add(dot);
        this.labelAnchors.push({
          key: `aux_pt_${idx}`,
          pos: p.clone().add(new THREE.Vector3(0, 0, 0.28)),
          tex: pt.labelTex,
          color: pt.color,
        });
      });

      // 3D Right-Angle Square Markers!
      aux.rightAngles.forEach((ra) => {
        if (vNorm(ra.dir1) < 1e-4 || vNorm(ra.dir2) < 1e-4) return;
        const s = 0.28;
        const v = this.toV3(ra.vertex);
        const d1 = this.toV3(ra.dir1).multiplyScalar(s);
        const d2 = this.toV3(ra.dir2).multiplyScalar(s);
        const p1 = v.clone().add(d1);
        const pCorner = v.clone().add(d1).add(d2);
        const p2 = v.clone().add(d2);

        const lineGeo = new THREE.BufferGeometry().setFromPoints([p1, pCorner, p2]);
        const lineMat = new THREE.LineBasicMaterial({ color: 0x10b981 });
        this.dynamicGroup.add(new THREE.Line(lineGeo, lineMat));
      });

      // 3D Intersection Circles
      aux.circles.forEach((c) => {
        const pos = this.toV3(c.center);
        const nUnit = this.toV3(c.normal).normalize();
        const ringGeo = new THREE.TorusGeometry(c.radius, 0.04, 14, 64);
        const ringMesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: c.color }));
        ringMesh.position.copy(pos);
        ringMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nUnit);
        this.dynamicGroup.add(ringMesh);
      });
    }
  }

  private projectLabels(): OxyzProjectedLabel[] {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    return this.labelAnchors.map((a) => {
      const v = a.pos.clone().project(this.camera);
      return {
        key: a.key,
        tex: a.tex,
        color: a.color,
        x: (v.x * 0.5 + 0.5) * w,
        y: (-v.y * 0.5 + 0.5) * h,
        visible: v.z < 1 && v.x >= -1.05 && v.x <= 1.05 && v.y >= -1.05 && v.y <= 1.05,
      };
    });
  }

  public resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public dispose() {
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    this.transformControls.detach();
    this.transformControls.dispose();
    this.clearDynamic();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
