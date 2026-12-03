import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Cargo } from '../physics/cargo';
import { box, cylinder, labelTexture, materials as m, signTexture } from './materials';
import { DEFAULT_UPGRADES, upgradeStats, type UpgradeLevels } from '../state/upgrades';
import { createCargoHighlight } from './cargoHighlight';
const SPRING_INSET = .58;
const ARM_INSET = .8;

function sphere(parent: THREE.Object3D, radius: number, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 10), material);
  mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); return mesh;
}

export function createTruckModel(levels: UpgradeLevels = DEFAULT_UPGRADES) {
  const root = new THREE.Group();
  const stats = upgradeStats(levels), length = stats.bed.length, rear = .9 - length, center = .9 - length / 2;
  box(root, 5.2, 0.4, 1.65, m.paint, 0, 0, 0, 0.065);
  box(root, 4.7, 0.14, 1.35, m.steel, -0.08, -0.28);
  for (const [axleX, inward] of [[-1.85, 1], [1.8, -1]] as const) {
    // Chassis-side spring tower and control-arm pivot, inside the tire plane.
    box(root, .18, .2, .22, m.steel, axleX + inward * SPRING_INSET, -.29, .54, .02);
    cylinder(root, .055, .16, m.silver, axleX + inward * SPRING_INSET, -.28, .56, 10);
    box(root, .16, .14, .18, m.steel, axleX + inward * ARM_INSET, -.31, .54, .02);
  }
  box(root, length, 0.24, 1.76, m.paintDark, center, 0.29);
  box(root, length - .14, 0.035, 1.58, m.wood, center, 0.424);
  box(root, length, 0.18, 0.07, m.paint, center, 0.28, 0.9);
  box(root, length - .4, 0.035, 0.016, m.cream, center, 0.28, 0.943, 0.005);
  box(root, 0.16, stats.bed.wallHeight, 1.74, m.paint, rear, .41 + stats.bed.wallHeight / 2, 0, 0.035);
  for (let i = 0; i < 4; i++) box(root, .045, .19, .02, m.silver, rear + .1 + (length - .2) * i / 3, .26, .95, .006);
  if (levels.bed >= 4) for (const z of [-.86, .86]) {
    const railMaterial = levels.bed >= 7 ? m.steel : m.wood;
    for (const x of [rear + .08, center, .82]) box(root, .065, stats.bed.wallHeight, .065, railMaterial, x, .41 + stats.bed.wallHeight / 2, z);
    box(root, length, .12, .065, railMaterial, center, .41 + stats.bed.wallHeight - .06, z);
  }
  if (levels.bed >= 10) box(root, .07, .09, 1.84, m.brass, rear - .09, .41 + stats.bed.wallHeight - .15);
  box(root, 1.44, 1.26, 1.59, m.paint, 1.75, 0.54, 0, 0.14);
  box(root, 1.32, 0.1, 1.65, m.cream, 1.73, 1.13, 0, 0.045);
  box(root, 1.02, 0.5, 0.04, m.glass, 1.75, 0.75, 0.805, 0.075);
  box(root, 0.04, 0.48, 0.028, m.paint, 1.34, 0.75, 0.84, 0.009);
  box(root, 1.16, 0.045, 0.03, m.cream, 1.75, 0.37, 0.815, 0.008);
  box(root, 0.2, 0.045, 0.045, m.steel, 1.28, 0.22, 0.84, 0.015);
  box(root, 0.78, 0.036, 0.034, m.paintDark, 1.75, 0.05, 0.82, 0.008);
  box(root, 0.12, 0.45, 1.3, m.cream, 2.46, 0.32, 0, 0.035);
  box(root, 0.24, 0.18, 1.9, m.silver, 2.57, -0.13, 0, 0.055);
  box(root, 0.15, 0.19, 0.32, new THREE.MeshStandardMaterial({ color: '#ffe4a0', emissive: '#b98836', emissiveIntensity: 0.35 }), 2.5, 0.31, 0.66, 0.04);
  box(root, 0.08, 0.16, 0.25, m.paintDark, Math.min(-2.64, rear - .04), 0.01, 0.66, 0.02);
  const mirrorArm = cylinder(root, 0.025, 0.33, m.steel, 2.24, 0.92, 0.96, 8); mirrorArm.rotation.x = 0;
  box(root, 0.17, 0.23, 0.1, m.steel, 2.25, 1, 1.07, 0.04);
  box(root, 0.11, 0.16, 0.015, m.silver, 2.25, 1, 1.132, 0.02);
  box(root, 0.5, 0.1, 0.45, m.steel, 1.15, -0.36, 0.95, 0.025);
  box(root, 0.44, 0.22, 0.012, new THREE.MeshBasicMaterial({ map: signTexture('OD', 'COURIER', '#e3c88e', '#35564a') }), 1.87, 0.18, 0.823, 0.003);
  const exhaustX = Math.min(-2.6, rear) - .08;
  const exhaust = cylinder(root, 0.065, 0.55, m.steel, exhaustX, -.02, .94, 10); exhaust.rotation.y = Math.PI / 2;
  if (levels.engine >= 4) for (const z of [-.7, .7]) {
    const pipe = cylinder(root, .075, 1.1, m.silver, .9, .9, z, 10); pipe.rotation.x = 0;
  }
  if (levels.engine >= 7) {
    box(root, .48, .22, .7, m.steel, 2.12, 1.22, 0, .035);
    box(root, .04, .13, .55, m.tire, 2.38, 1.25, 0, .01);
  }
  const flame = new THREE.Group(); root.add(flame); flame.position.set(exhaustX - .28, -.02, .94);
  const blue = new THREE.MeshBasicMaterial({ color: '#4cc9ff', transparent: true, opacity: .85 });
  const jet = new THREE.Mesh(new THREE.ConeGeometry(.11, .65, 7), blue);
  jet.rotation.z = Math.PI / 2; jet.position.x = -.2; flame.add(jet); flame.visible = false;
  const driver = new THREE.Group(); root.add(driver); driver.position.set(1.75, 0.7, 0.86);
  const skin = new THREE.MeshStandardMaterial({ color: '#dca373', roughness: 0.85 });
  sphere(driver, 0.145, skin, 0, 0, 0); sphere(driver, 0.055, skin, 0.12, -0.01, 0.025);
  const cap = sphere(driver, 0.154, m.steel, -0.01, 0.065, -0.01); cap.scale.y = 0.55;
  box(driver, 0.2, 0.025, 0.18, m.steel, 0.11, 0.085, 0.035, 0.012);
  sphere(driver, 0.013, m.tire, 0.068, 0.01, 0.123);
  box(driver, 0.19, 0.16, 0.07, m.cream, -0.035, -0.155, -0.01, 0.04);
  return { root, driver, flame };
}

export function createWheelModel(level = 1): THREE.Group {
  const wheel = new THREE.Group();
  for (const z of [-0.94, 0.94]) {
    cylinder(wheel, 0.61, 0.34, m.tire, 0, 0, z, 28);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.075, 6, 28), m.tread);
    ring.position.z = z + 0.185; wheel.add(ring);
    cylinder(wheel, 0.31, 0.05, m.silver, 0, 0, z + 0.19, 24);
    cylinder(wheel, 0.24, 0.06, level >= 10 ? m.brass : level >= 7 ? m.silver : m.cream, 0, 0, z + 0.22, 20);
    cylinder(wheel, 0.095, 0.09, m.steel, 0, 0, z + 0.25, 12);
    for (let i = 0; i < 18; i++) {
      const angle = i * Math.PI / 9;
      const tread = box(wheel, level >= 4 ? .21 : .16, level >= 4 ? .09 : .065, level >= 10 ? .44 : .34, m.tread, Math.cos(angle) * 0.59, Math.sin(angle) * 0.59, z, 0.012);
      tread.rotation.z = angle - Math.PI / 2;
    }
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3;
      cylinder(wheel, 0.028, 0.012, m.steel, Math.cos(angle) * 0.17, Math.sin(angle) * 0.17, z + 0.257, 6);
    }
  }
  // Treads, rim bolts and hubs share five materials: merge them before play.
  // Their mesh detail remains, without one draw call per bolt on mobile GPUs.
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const child of [...wheel.children]) {
    if (!(child instanceof THREE.Mesh) || Array.isArray(child.material)) continue;
    child.updateMatrix();
    const geometry = (child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone()).applyMatrix4(child.matrix);
    const list = batches.get(child.material) ?? [];
    list.push(geometry); batches.set(child.material, list);
    wheel.remove(child); child.geometry.dispose();
  }
  for (const [material, geometries] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
    mesh.castShadow = mesh.receiveShadow = true; wheel.add(mesh);
    geometries.forEach((geometry) => geometry.dispose());
  }
  return wheel;
}

export function createSpring(level = 1): THREE.Group {
  const root = new THREE.Group();
  const points = Array.from({ length: 81 }, (_, i) => {
    const t = i / 80;
    return new THREE.Vector3(Math.cos(t * Math.PI * 10) * .085, .13 + t * .73, Math.sin(t * Math.PI * 10) * .085);
  });
  const coil = m.brass.clone(); coil.color.set(level >= 10 ? '#edc357' : level >= 7 ? '#d9412e' : level >= 4 ? '#eed34f' : '#b69b66');
  root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 80, level >= 7 ? .029 : .021, 5, false), coil));
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(.027, .027, 1, 8), m.silver);
  piston.position.y = .5; root.add(piston);
  const damper = new THREE.Mesh(new THREE.CylinderGeometry(.052, .052, .36, 8), level >= 10 ? m.brass : m.steel);
  damper.position.y = .28; root.add(damper);
  return root;
}

export function createSuspension(level = 1) {
  const root = new THREE.Group(), spring = createSpring(level); root.add(spring);
  const arm = box(root, 1, .07, .1, m.steel, 0, 0, .54, .012);
  const knuckle = cylinder(root, .085, .2, m.steel, 0, 0, .54, 12);
  const lowerEye = cylinder(root, .06, .15, m.silver, 0, 0, .56, 10);
  return { root, spring, arm, knuckle, lowerEye };
}

/** Render-only linkage: follow chassis anchors and axle position, never wheel spin. */
export function poseSuspension(assembly: ReturnType<typeof createSuspension>,
  chassis: { x: number; y: number; angle: number }, wheel: { x: number; y: number }, index: number): void {
  const axleX = index === 0 ? -1.85 : 1.8, inward = index === 0 ? 1 : -1;
  const c = Math.cos(chassis.angle), s = Math.sin(chassis.angle);
  const topX = chassis.x + c * (axleX + inward * SPRING_INSET) + s * .28;
  const topY = chassis.y + s * (axleX + inward * SPRING_INSET) - c * .28;
  const lowerX = inward * .12 * c - s * .06, lowerY = inward * .12 * s + c * .06;
  assembly.root.position.set(wheel.x, wheel.y, 0);
  assembly.spring.position.set(lowerX, lowerY, .54);
  const dx = topX - wheel.x - lowerX, dy = topY - wheel.y - lowerY;
  assembly.spring.rotation.z = -Math.atan2(dx, dy); assembly.spring.scale.y = Math.max(.05, Math.hypot(dx, dy));
  assembly.lowerEye.position.set(lowerX, lowerY, .56);
  const pivotX = chassis.x + c * (axleX + inward * ARM_INSET) + s * .31 - wheel.x;
  const pivotY = chassis.y + s * (axleX + inward * ARM_INSET) - c * .31 - wheel.y;
  assembly.arm.position.set(pivotX / 2, pivotY / 2, .54);
  assembly.arm.rotation.z = Math.atan2(pivotY, pivotX); assembly.arm.scale.x = Math.max(.05, Math.hypot(pivotX, pivotY));
}

export function createCargoModel(cargo: Cargo) {
  const root = new THREE.Group();
  const { width, height, id } = cargo;
  const depth = Math.min(1.05, width);
  const material = cargo.golden ? m.brass.clone() : m.cardboard.clone(); material.color.set(cargo.golden ? '#efc44f' : id % 2 ? '#e1bd83' : '#c7a371');
  let mesh: THREE.Mesh;
  if (cargo.type === 'barrel') {
    const oak = m.wood.clone(); oak.color.set('#c6a477');
    mesh = cylinder(root, 0.5, depth, oak, 0, 0, 0, 24);
  }
  else mesh = box(root, width, height, depth, cargo.type === 'safe' ? m.steel : cargo.type === 'appliance' ? m.cream : cargo.type === 'glass'
    ? new THREE.MeshStandardMaterial({ color: '#9cc7bc', roughness: 0.2, metalness: 0.12, transparent: true, opacity: 0.78 }) : material, 0, 0, 0, 0.035);
  root.userData.cargoId = id;
  if (cargo.type === 'safe') {
    box(root, width * 0.76, height * 0.76, 0.035, m.silver, 0, 0, depth / 2 + 0.012, 0.03);
    cylinder(root, 0.11, 0.04, m.steel, -0.08, 0, depth / 2 + 0.05, 16);
    box(root, 0.06, 0.24, 0.06, m.brass, 0.23, 0, depth / 2 + 0.05, 0.012);
  } else if (cargo.type === 'appliance') {
    box(root, width * 0.9, 0.025, 0.02, m.steel, 0, height * 0.15, depth / 2 + 0.02, 0);
    box(root, 0.04, 0.3, 0.06, m.steel, width * 0.31, -0.1, depth / 2 + 0.04, 0.012);
    box(root, 0.04, 0.14, 0.06, m.steel, width * 0.31, height * 0.32, depth / 2 + 0.04, 0.01);
  } else if (cargo.type === 'glass') {
    for (const x of [-width / 2 + 0.055, width / 2 - 0.055]) box(root, 0.11, height, depth + 0.015, m.wood, x, 0, 0, 0.012);
    for (const y of [-height / 2 + 0.055, height / 2 - 0.055]) box(root, width, 0.11, depth + 0.015, m.wood, 0, y, 0, 0.012);
    const brace = box(root, width * 0.84, 0.07, 0.035, m.wood, 0, 0, depth / 2 + 0.03, 0.01); brace.rotation.z = Math.PI / 4;
  } else if (cargo.type === 'barrel') {
    for (const z of [-depth * 0.36, depth * 0.36]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.493, 0.024, 5, 24), m.steel); ring.position.z = z; root.add(ring);
    }
    cylinder(root, 0.06, 0.02, m.steel, 0.2, 0, depth / 2 + 0.015, 10);
  }
  const tape = id === 4 ? m.tapeGreen : m.tape;
  if (cargo.type === 'box') {
    box(root, 0.13, height - 0.012, 0.012, tape, width * 0.16, 0, depth / 2 + 0.006, 0.002);
    box(root, 0.13, 0.012, depth, tape, width * 0.16, height / 2 - 0.004, 0, 0.002);
    box(root, width - 0.04, 0.018, 0.014, m.wood, 0, height / 2 - 0.1, depth / 2 + 0.005, 0.002);
    box(root, width * 0.44, height * 0.31, 0.01, new THREE.MeshBasicMaterial({ map: cargo.golden ? signTexture('VIP', 'SPECIAL DELIVERY', '#e4bd61', '#234738') : labelTexture(id) }), -width * 0.16, -height * 0.08, depth / 2 + 0.013, 0.002);
  } else material.dispose();
  // Each parcel owns its materials so a ghost never tints the truck or other cargo.
  const ghostMaterials: { material: THREE.Material; opacity: number; transparent: boolean; depthWrite: boolean }[] = [];
  const copies = new Map<THREE.Material, THREE.Material>();
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const clone = (source: THREE.Material) => {
      let material = copies.get(source);
      if (!material) {
        material = source.clone(); copies.set(source, material);
        ghostMaterials.push({ material, opacity: material.opacity, transparent: material.transparent, depthWrite: material.depthWrite });
      }
      return material;
    };
    child.material = Array.isArray(child.material) ? child.material.map(clone) : clone(child.material);
  });
  const sharedMaterials = new Set<THREE.Material>(Object.values(m));
  for (const source of copies.keys()) if (!sharedMaterials.has(source)) source.dispose();
  // Only the outer box edges are useful while packing; bevel triangulation adds noise.
  // Barrels keep their round ends and inherit the mesh's cylinder orientation.
  const outline = cargo.radius ? mesh.geometry.clone() : new THREE.BoxGeometry(width, height, depth);
  mesh.updateMatrix(); outline.applyMatrix4(mesh.matrix);
  const highlight = createCargoHighlight(outline); outline.dispose();
  highlight.root.scale.setScalar(1.035); root.add(highlight.root);
  return { root, mesh, highlight, ghostMaterials };
}
