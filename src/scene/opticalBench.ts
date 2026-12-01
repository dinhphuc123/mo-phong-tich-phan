import * as THREE from 'three';
import {
  createBrushedMetalRoughnessTexture,
  createContactShadowTexture,
  createSpatialRulerTexture,
} from './textures';

export const BENCH_LENGTH = 60;
export const BENCH_TOP_Y = 1.05;

export interface DisposableRig {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Builds the composite multi-part optical quantum bench grounded at y = 0:
 * - Beveled anodized chassis (ExtrudeGeometry)
 * - Dual brushed stainless guide rails
 * - Calibrated spatial ruler deck (SRGBColorSpace CanvasTexture + polygonOffset)
 * - Six LatheGeometry leveling feet
 * - Two beveled end-cap dampers
 * - 44 instanced stainless steel fasteners (InstancedMesh)
 * - Soft radial contact shadow plane
 */
export function createOpticalBench(maxAnisotropy: number): DisposableRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const brushedMap = createBrushedMetalRoughnessTexture();
  const rulerTex = createSpatialRulerTexture(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  textures.push(brushedMap, rulerTex, shadowTex);

  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x161f30,
    metalness: 0.72,
    roughness: 0.55,
    roughnessMap: brushedMap,
  });
  const railSteelMat = new THREE.MeshStandardMaterial({
    color: 0xaab6c8,
    metalness: 0.94,
    roughness: 0.22,
    roughnessMap: brushedMap,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc59b57,
    metalness: 0.88,
    roughness: 0.28,
  });
  const damperMat = new THREE.MeshStandardMaterial({
    color: 0x0f1624,
    metalness: 0.2,
    roughness: 0.82,
  });
  const rulerMat = new THREE.MeshStandardMaterial({
    map: rulerTex,
    metalness: 0.18,
    roughness: 0.68,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  materials.push(chassisMat, railSteelMat, brassMat, damperMat, rulerMat);

  // 1. Primary beveled aluminum chassis via ExtrudeGeometry along X
  const profile = new THREE.Shape();
  const halfW = 3.2;
  const topY = BENCH_TOP_Y;
  const botY = 0.38;
  profile.moveTo(-halfW + 0.25, botY);
  profile.lineTo(halfW - 0.25, botY);
  profile.lineTo(halfW, botY + 0.22);
  profile.lineTo(halfW, topY);
  profile.lineTo(halfW - 0.55, topY);
  profile.lineTo(halfW - 0.55, topY - 0.08);
  profile.lineTo(-halfW + 0.55, topY - 0.08);
  profile.lineTo(-halfW + 0.55, topY);
  profile.lineTo(-halfW, topY);
  profile.lineTo(-halfW, botY + 0.22);
  profile.closePath();

  const chassisGeo = new THREE.ExtrudeGeometry(profile, {
    steps: 1,
    depth: BENCH_LENGTH + 1.4,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  // Extrude is along +Z; rotate so it spans along X centered at 0
  chassisGeo.rotateY(Math.PI / 2);
  chassisGeo.translate(-(BENCH_LENGTH + 1.4) / 2, 0, 0);
  geometries.push(chassisGeo);

  const chassisMesh = new THREE.Mesh(chassisGeo, chassisMat);
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  group.add(chassisMesh);

  // 2. Calibrated spatial scale deck recessed inside the optical channel
  const deckGeo = new THREE.PlaneGeometry(BENCH_LENGTH, 4.9);
  deckGeo.rotateX(-Math.PI / 2);
  geometries.push(deckGeo);
  const deckMesh = new THREE.Mesh(deckGeo, rulerMat);
  deckMesh.position.y = BENCH_TOP_Y - 0.078;
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // 3. Dual precision stainless steel guide rails
  const railProfile = new THREE.Shape();
  railProfile.moveTo(-0.16, 0);
  railProfile.lineTo(0.16, 0);
  railProfile.lineTo(0.16, 0.14);
  railProfile.lineTo(0.09, 0.22);
  railProfile.lineTo(-0.09, 0.22);
  railProfile.lineTo(-0.16, 0.14);
  railProfile.closePath();

  const railGeo = new THREE.ExtrudeGeometry(railProfile, {
    steps: 1,
    depth: BENCH_LENGTH + 0.6,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  railGeo.rotateY(Math.PI / 2);
  railGeo.translate(-(BENCH_LENGTH + 0.6) / 2, 0, 0);
  geometries.push(railGeo);

  for (const zOff of [-2.85, 2.85]) {
    const rail = new THREE.Mesh(railGeo, railSteelMat);
    rail.position.set(0, BENCH_TOP_Y + 0.02, zOff);
    rail.castShadow = true;
    rail.receiveShadow = true;
    group.add(rail);
  }

  // 4. Six turned brass/steel isolation leveling feet (LatheGeometry) flush at y = 0
  const footPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.55, 0.0),
    new THREE.Vector2(0.55, 0.08),
    new THREE.Vector2(0.36, 0.12),
    new THREE.Vector2(0.32, 0.30),
    new THREE.Vector2(0.42, 0.36),
    new THREE.Vector2(0.42, 0.42),
    new THREE.Vector2(0.0, 0.42),
  ];
  const footGeo = new THREE.LatheGeometry(footPoints, 24);
  geometries.push(footGeo);

  for (const xPos of [-24, 0, 24]) {
    for (const zPos of [-2.35, 2.35]) {
      const foot = new THREE.Mesh(footGeo, brassMat);
      foot.position.set(xPos, 0, zPos);
      foot.castShadow = true;
      foot.receiveShadow = true;
      group.add(foot);
    }
  }

  // 5. Two beveled end-cap optical damper blocks
  const capShape = new THREE.Shape();
  capShape.moveTo(-3.35, 0.36);
  capShape.lineTo(3.35, 0.36);
  capShape.lineTo(3.35, 1.38);
  capShape.lineTo(2.4, 1.55);
  capShape.lineTo(-2.4, 1.55);
  capShape.lineTo(-3.35, 1.38);
  capShape.closePath();

  const capGeo = new THREE.ExtrudeGeometry(capShape, {
    steps: 1,
    depth: 0.48,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  capGeo.rotateY(Math.PI / 2);
  capGeo.translate(-0.24, 0, 0);
  geometries.push(capGeo);

  for (const xEnd of [-30.65, 30.65]) {
    const cap = new THREE.Mesh(capGeo, damperMat);
    cap.position.x = xEnd;
    cap.castShadow = true;
    cap.receiveShadow = true;
    group.add(cap);
  }

  // 6. InstancedMesh of 44 precision socket bolts along both rail flanges
  const boltGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.09, 12);
  geometries.push(boltGeo);
  const boltCount = 44;
  const bolts = new THREE.InstancedMesh(boltGeo, railSteelMat, boltCount);
  bolts.castShadow = true;
  bolts.receiveShadow = true;

  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let i = 0; i < 22; i++) {
    const bx = -28 + (i / 21) * 56;
    for (const bz of [-2.55, 2.55]) {
      dummy.position.set(bx, BENCH_TOP_Y + 0.045, bz);
      dummy.updateMatrix();
      bolts.setMatrixAt(idx++, dummy.matrix);
    }
  }
  bolts.instanceMatrix.needsUpdate = true;
  bolts.computeBoundingSphere();
  group.add(bolts);

  // 7. Contact shadow plane under the bench
  const shadowGeo = new THREE.PlaneGeometry(66, 12);
  shadowGeo.rotateX(-Math.PI / 2);
  geometries.push(shadowGeo);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  materials.push(shadowMat);
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.01;
  group.add(shadowPlane);

  return {
    group,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

/**
 * Builds a 7-part Quantum Wave-Packet Emitter / Electron Gun carriage
 * mounted across the precision rails at x = x0.
 */
export function createEmitterAssembly(isSoftwareGl: boolean): DisposableRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x2a3548,
    metalness: 0.88,
    roughness: 0.28,
  });
  const saddleMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.25,
    roughness: 0.72,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc87d55,
    metalness: 0.92,
    roughness: 0.25,
  });
  const sapphireMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    metalness: 0.05,
    roughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.88,
    transparent: true,
    opacity: isSoftwareGl ? 0.42 : 1.0,
    ior: 1.76,
    thickness: 0.35,
    clearcoat: 1.0,
  });
  const accentRingMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    metalness: 0.3,
    roughness: 0.4,
  });
  materials.push(gunmetalMat, saddleMat, copperMat, sapphireMat, accentRingMat);

  // 1. Rail-bridging mounting saddle (ExtrudeGeometry)
  const saddleShape = new THREE.Shape();
  saddleShape.moveTo(-3.12, 0);
  saddleShape.lineTo(3.12, 0);
  saddleShape.lineTo(3.12, 0.34);
  saddleShape.lineTo(2.45, 0.34);
  saddleShape.lineTo(2.15, 0.18);
  saddleShape.lineTo(-2.15, 0.18);
  saddleShape.lineTo(-2.45, 0.34);
  saddleShape.lineTo(-3.12, 0.34);
  saddleShape.closePath();

  const saddleGeo = new THREE.ExtrudeGeometry(saddleShape, {
    steps: 1,
    depth: 1.25,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  saddleGeo.rotateY(Math.PI / 2);
  saddleGeo.translate(-0.625, BENCH_TOP_Y + 0.02, 0);
  geometries.push(saddleGeo);
  const saddle = new THREE.Mesh(saddleGeo, saddleMat);
  saddle.castShadow = true;
  saddle.receiveShadow = true;
  group.add(saddle);

  // 2. Vertical cradle stanchions (left & right)
  const stanchionGeo = new THREE.BoxGeometry(0.45, 0.85, 0.32);
  geometries.push(stanchionGeo);
  for (const zPos of [-1.05, 1.05]) {
    const post = new THREE.Mesh(stanchionGeo, gunmetalMat);
    post.position.set(0, BENCH_TOP_Y + 0.52, zPos);
    post.castShadow = true;
    group.add(post);
  }

  // 3. Stepped focusing barrel (LatheGeometry oriented along +X)
  const barrelPts = [
    new THREE.Vector2(0.0, -0.9),
    new THREE.Vector2(0.48, -0.9),
    new THREE.Vector2(0.56, -0.65),
    new THREE.Vector2(0.56, 0.1),
    new THREE.Vector2(0.44, 0.25),
    new THREE.Vector2(0.44, 0.72),
    new THREE.Vector2(0.30, 0.95),
    new THREE.Vector2(0.22, 0.95),
    new THREE.Vector2(0.22, 0.65),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelPts, 32);
  barrelGeo.rotateZ(-Math.PI / 2);
  geometries.push(barrelGeo);
  const barrel = new THREE.Mesh(barrelGeo, gunmetalMat);
  barrel.position.set(0, BENCH_TOP_Y + 0.96, 0);
  barrel.castShadow = true;
  group.add(barrel);

  // 4. Three copper cooling fins around barrel
  const finGeo = new THREE.CylinderGeometry(0.64, 0.64, 0.09, 32);
  finGeo.rotateZ(Math.PI / 2);
  geometries.push(finGeo);
  for (const fx of [-0.45, -0.22, 0.01]) {
    const fin = new THREE.Mesh(finGeo, copperMat);
    fin.position.set(fx, BENCH_TOP_Y + 0.96, 0);
    fin.castShadow = true;
    group.add(fin);
  }

  // 5. Sapphire optical lens element
  const lensGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.14, 28);
  lensGeo.rotateZ(Math.PI / 2);
  geometries.push(lensGeo);
  const lens = new THREE.Mesh(lensGeo, sapphireMat);
  lens.position.set(0.84, BENCH_TOP_Y + 0.96, 0);
  group.add(lens);

  // 6. Luminous cyan alignment ring
  const ringGeo = new THREE.TorusGeometry(0.32, 0.032, 12, 32);
  ringGeo.rotateY(Math.PI / 2);
  geometries.push(ringGeo);
  const ring = new THREE.Mesh(ringGeo, accentRingMat);
  ring.position.set(0.95, BENCH_TOP_Y + 0.96, 0);
  group.add(ring);

  return {
    group,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

/**
 * Builds a 4-part far-field detector frame at the right end of the bench.
 */
export function createDetectorAssembly(): DisposableRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1b2538,
    metalness: 0.78,
    roughness: 0.35,
  });
  const phosphorMat = new THREE.MeshStandardMaterial({
    color: 0x0c4a6e,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    metalness: 0.15,
    roughness: 0.35,
  });
  const hoodMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.92,
    roughness: 0.25,
  });
  materials.push(frameMat, phosphorMat, hoodMat);

  // 1. Main U-arch housing
  const archShape = new THREE.Shape();
  archShape.moveTo(-2.7, 0);
  archShape.lineTo(2.7, 0);
  archShape.lineTo(2.7, 3.6);
  archShape.lineTo(-2.7, 3.6);
  archShape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-2.15, 0.35);
  hole.lineTo(2.15, 0.35);
  hole.lineTo(2.15, 3.15);
  hole.lineTo(-2.15, 3.15);
  hole.closePath();
  archShape.holes.push(hole);

  const archGeo = new THREE.ExtrudeGeometry(archShape, {
    steps: 1,
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  archGeo.rotateY(Math.PI / 2);
  archGeo.translate(-0.18, BENCH_TOP_Y - 0.05, 0);
  geometries.push(archGeo);

  const arch = new THREE.Mesh(archGeo, frameMat);
  arch.castShadow = true;
  arch.receiveShadow = true;
  group.add(arch);

  // 2. Phosphor detector screen
  const screenGeo = new THREE.PlaneGeometry(4.2, 2.7);
  screenGeo.rotateY(-Math.PI / 2);
  geometries.push(screenGeo);
  const screen = new THREE.Mesh(screenGeo, phosphorMat);
  screen.position.set(-0.04, BENCH_TOP_Y + 1.72, 0);
  group.add(screen);

  // 3. Top calibration sensor bar
  const barGeo = new THREE.BoxGeometry(0.5, 0.22, 4.6);
  geometries.push(barGeo);
  const bar = new THREE.Mesh(barGeo, hoodMat);
  bar.position.set(0, BENCH_TOP_Y + 3.62, 0);
  bar.castShadow = true;
  group.add(bar);

  group.position.x = 29.8;

  return {
    group,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
