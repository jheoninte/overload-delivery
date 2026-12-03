import * as THREE from 'three';
import { ROAD_START, type TerrainProfile, type TerrainRuntime } from '../physics/terrain';
import type { StageConfig } from '../levels/stages';
import { box, canvasTexture, grainTexture, materials as m, random, signTexture } from './materials';
import { nativeBuild } from '../../platform/runtime';

function ribbon(profile: TerrainProfile, z1: number, z2: number, yOffset: number, includeGaps = false): THREE.BufferGeometry {
  const terrainPoints = profile.points;
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (const [i, point] of terrainPoints.entries()) {
    positions.push(point.x, point.y + yOffset, z1, point.x, point.y + yOffset, z2);
    uvs.push(point.x * 0.4, 0, point.x * 0.4, Math.abs(z1 - z2) * 0.4);
    if (i && (includeGaps || !profile.isGap((point.x + terrainPoints[i - 1]!.x) / 2))) { const n = i * 2; indices.push(n - 2, n, n - 1, n, n + 1, n - 1); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals(); return geometry;
}

function earth(profile: TerrainProfile): THREE.Mesh {
  const terrainPoints = profile.points;
  const vertices: number[] = [], colors: number[] = [];
  for (let i = 1; i < terrainPoints.length; i++) {
    const first = terrainPoints[i - 1]!, last = terrainPoints[i]!;
    const gap = profile.isGap((first.x + last.x) / 2);
    const a = { x: first.x, y: gap ? -4 : first.y }, b = { x: last.x, y: gap ? -4 : last.y };
    for (const [top, bottom] of [[0, -0.2], [-0.2, -0.8], [-0.8, -2], [-2, -30]]) {
      const color = new THREE.Color(top === 0 ? '#71834a' : top === -0.2 ? '#9c7b4f' : top === -0.8 ? '#8a6948' : '#695a40');
      color.multiplyScalar(0.96 + Math.sin(a.x * 0.4 + top!) * 0.025 + Math.sin(a.x * 1.3) * 0.012);
      const y1 = a.y + top!, y2 = b.y + top!, low1 = a.y + bottom!, low2 = b.y + bottom!;
      vertices.push(a.x, y1, 2.2, a.x, low1, 2.2, b.x, y2, 2.2, b.x, y2, 2.2, a.x, low1, 2.2, b.x, low2, 2.2);
      for (let j = 0; j < 6; j++) colors.push(color.r, color.g, color.b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
  mesh.receiveShadow = true; return mesh;
}

function mountainLayer(seed: number, color: string, z: number, height: number): THREE.Group {
  const group = new THREE.Group();
  const rng = random(seed);
  if (nativeBuild) {
    const base = new THREE.Color(color);
    if (seed === 16) {
      const ridge = new THREE.Shape(); ridge.moveTo(-100, -24);
      ridge.lineTo(-100, height);
      for (let x = -100; x < 320; x += 8) {
        ridge.quadraticCurveTo(x + 4, height + 3 + Math.sin(x * .12) * 2, x + 8, height + Math.sin((x + 8) * .12) * 2);
      }
      ridge.lineTo(320, -24); ridge.closePath();
      const hills = new THREE.Mesh(new THREE.ShapeGeometry(ridge), new THREE.MeshBasicMaterial({ color: '#79a991' }));
      hills.position.z = z; group.add(hills); return group;
    }
    for (let x = -90; x < 320; x += 18) {
      const peak = height + 2 + rng() * 3, width = 14 + rng() * 12;
      const geometry = new THREE.ConeGeometry(width, peak + 24, 5, 1);
      const mountain = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: base.clone().multiplyScalar(.9 + rng() * .2), roughness: 1, flatShading: true }));
      mountain.position.set(x, (peak - 24) / 2, z - rng() * 5); mountain.rotation.y = rng() * 3; group.add(mountain);
      if (seed === 5) {
        const snow = new THREE.Mesh(new THREE.ConeGeometry(width * .24, (peak + 24) * .24, 5), new THREE.MeshStandardMaterial({ color: '#eaf4eb', roughness: 1, flatShading: true }));
        snow.position.set(mountain.position.x, peak - (peak + 24) * .12 + .01, mountain.position.z); snow.rotation.y = mountain.rotation.y; group.add(snow);
      }
    }
    return group;
  }
  const points: THREE.Vector2[] = [new THREE.Vector2(-100, -10)];
  for (let x = -100; x <= 300; x += 6) points.push(new THREE.Vector2(x, height + rng() * 3 + Math.sin(x * 0.07) * 2));
  points.push(new THREE.Vector2(300, -10));
  const geometry = new THREE.ShapeGeometry(new THREE.Shape(points));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  mesh.position.z = z; group.add(mesh); return group;
}

function forest(profile: TerrainProfile): THREE.Group {
  const terrainHeight = profile.heightAt;
  const group = new THREE.Group();
  const count = Math.ceil((profile.endX + 35) / 2.4);
  const leaves = new THREE.InstancedMesh(new THREE.ConeGeometry(0.75, 2.1, 7), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }), count * 3);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.12, 1.5, 5), m.darkWood, count);
  const dummy = new THREE.Object3D(), rng = random(74);
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const x = -35 + i * 2.4 + rng();
    const z = -4.8 - rng() * 8;
    const height = 0.75 + rng() * 1.2;
    const y = terrainHeight(x) - 0.1;
    dummy.position.set(x, y + height * 0.6, z); dummy.scale.setScalar(height); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
    for (let layer = 0; layer < 3; layer++) {
      const scale = height * (1 - layer * 0.2) * (layer === 2 && i % 4 === 0 ? 0 : 1);
      dummy.position.set(x + Math.sin(i) * layer * 0.055, y + height * (1.4 + layer * 0.55), z);
      dummy.scale.set(scale * (0.8 + rng() * 0.35), scale * 0.9, scale); dummy.rotation.y = rng() * Math.PI; dummy.updateMatrix();
      leaves.setMatrixAt(i * 3 + layer, dummy.matrix);
      color.setHSL(nativeBuild ? .23 + layer * .016 : .4, nativeBuild ? .42 : .28 + rng() * .08, nativeBuild ? .28 + layer * .055 + rng() * .07 : .15 + rng() * .1); leaves.setColorAt(i * 3 + layer, color);
    }
  }
  leaves.castShadow = trunks.castShadow = true;
  const shadowTexture = canvasTexture(64, 64, (ctx) => {
    const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
    gradient.addColorStop(0, '#203f3099'); gradient.addColorStop(1, '#203f3000');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
  });
  const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.8, 1.8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.5 }), count);
  for (let i = 0; i < count; i++) {
    trunks.getMatrixAt(i, dummy.matrix); dummy.matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
    dummy.position.y = terrainHeight(dummy.position.x) + 0.005;
    dummy.rotation.set(0, 0, 0); dummy.scale.y = 1; dummy.updateMatrix(); shadows.setMatrixAt(i, dummy.matrix);
  }
  group.add(leaves, trunks, shadows); return group;
}

/** Instanced rounded clouds and flowers add depth without per-petal draw calls. */
function clouds(): THREE.Group {
  const root = new THREE.Group(), rng = random(351), dummy = new THREE.Object3D();
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), new THREE.MeshStandardMaterial({ color: '#fff9ec', emissive: '#b6d1db', emissiveIntensity: .28, roughness: 1 }), 72);
  for (let i = 0; i < 72; i++) {
    const cluster = Math.floor(i / 6), lobe = i % 6;
    dummy.position.set(-35 + cluster * 16 + lobe * 1.15, 2.5 + Math.sin(cluster * 7) + Math.sin(lobe * .7) * .7, -25 - cluster % 3 * 2);
    dummy.scale.set(.9 + rng() * .6, .5 + rng() * .5, .6 + rng() * .5); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
  }
  root.add(mesh); return root;
}

function flowers(profile: TerrainProfile): THREE.Group {
  const root = new THREE.Group(), dummy = new THREE.Object3D(), rng = random(128);
  const count = Math.ceil((profile.endX + 20) / 1.8);
  const petals = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 5, 4), new THREE.MeshStandardMaterial({ color: '#fff2c6', roughness: 1 }), count * 5);
  const centers = new THREE.InstancedMesh(new THREE.SphereGeometry(.045, 6, 4), m.brass, count);
  for (let i = 0; i < count; i++) {
    const x = -12 + i * 1.8 + rng(), y = profile.heightAt(x) + .16, z = i % 3 ? -2.1 - rng() * 1.3 : 4 + rng() * 5;
    const visible = !profile.isGap(x);
    dummy.position.set(x, visible ? y : -40, z); dummy.scale.setScalar(1); dummy.updateMatrix(); centers.setMatrixAt(i, dummy.matrix);
    for (let p = 0; p < 5; p++) {
      const angle = p * Math.PI * 2 / 5;
      dummy.position.set(x + Math.cos(angle) * .065, visible ? y + Math.sin(angle) * .065 : -40, z);
      dummy.scale.set(.06, .035, .025); dummy.rotation.z = angle; dummy.updateMatrix(); petals.setMatrixAt(i * 5 + p, dummy.matrix);
    }
  }
  root.add(petals, centers); return root;
}

function depot(): THREE.Group {
  const root = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color: nativeBuild ? '#e6b575' : '#a9b090', roughness: 0.95, map: grainTexture('wood') });
  box(root, 6.7, 3.8, 2.9, wall, -4.2, 1.9, -4.3, 0.035);
  for (let x = -7.4; x < -0.8; x += 0.42) box(root, 0.025, 3.5, 0.028, m.darkWood, x, 1.8, -2.83, 0);
  box(root, 2.25, 2.65, 0.08, m.darkWood, -2.65, 1.33, -2.75, 0.015);
  for (let x = -3.68; x < -1.5; x += 0.24) box(root, 0.028, 2.6, 0.03, m.wood, x, 1.33, -2.69, 0);
  for (const x of [-3.88, -1.43]) box(root, 0.16, 2.9, 0.15, m.cream, x, 1.45, -2.65, 0.015);
  box(root, 2.6, 0.14, 0.15, m.cream, -2.65, 2.85, -2.65, 0.015);
  box(root, 1.25, 1.05, 0.07, m.cream, -5.9, 2.1, -2.75, 0.025);
  box(root, 1.05, 0.85, 0.04, m.glass, -5.9, 2.1, -2.7, 0.01);
  box(root, 0.045, 0.85, 0.03, m.cream, -5.9, 2.1, -2.66, 0);
  box(root, 1.05, 0.045, 0.03, m.cream, -5.9, 2.1, -2.66, 0);
  const roofMat = new THREE.MeshStandardMaterial({ color: '#3a5049', roughness: 0.76, metalness: 0.1 });
  const roof = box(root, 7.2, 0.18, 3.65, roofMat, -4.2, 3.98, -4.1, 0.035); roof.rotation.x = -0.12;
  if (nativeBuild) {
    for (let x = -7.65; x < -.65; x += .56) {
      const seam = box(root, .045, .07, 3.64, m.silver, x, 4.1, -4.1, .01); seam.rotation.x = -.12;
    }
    // Warm siding, sill and door lintel read as a timber workshop at phone scale.
    box(root, 6.8, .22, .18, m.wood, -4.2, .4, -2.67, .025);
    box(root, 2.6, .18, .24, m.wood, -2.65, 2.99, -2.57, .025);
    for (const x of [-7.35, -.95]) box(root, .17, 3.8, .16, m.wood, x, 1.9, -2.7, .025);
  }
  box(root, 7.2, 0.22, 0.16, m.cream, -4.2, 3.9, -2.32, 0.015);
  box(root, 2.8, 0.95, 0.13, new THREE.MeshBasicMaterial({ map: signTexture('OVERLOAD', 'MOUNTAIN DISPATCH') }), -4.2, 3.31, -2.61, 0.025);
  for (const x of [-6.8, -1.3]) {
    box(root, 0.13, 0.34, 0.18, m.brass, x, 2.9, -2.6, 0.035);
    const lamp = new THREE.MeshStandardMaterial({ color: '#ffe4a0', emissive: '#e8b05a', emissiveIntensity: 0.6 });
    box(root, 0.11, 0.17, 0.2, lamp, x, 2.87, -2.49, 0.02);
  }
  // Physical loading surface is y=.87; the detailed planks share that exact top.
  for (let i = 0; i < 6; i++) box(root, 0.756, 0.28, 1.8, m.wood, -4.12 + i * 0.765, 0.73, 0, 0.02);
  for (const x of [-4.25, -0.25]) {
    box(root, 0.24, 0.6, 1.55, m.darkWood, x, 0.3, 0, 0.015);
    box(root, 0.3, 0.11, 1.95, m.steel, x, 0.1, 0, 0.02);
  }
  return root;
}

function scatter(profile: TerrainProfile): THREE.Group {
  const terrainHeight = profile.heightAt, ROAD_END = profile.endX;
  const root = new THREE.Group();
  const rng = random(613), dummy = new THREE.Object3D(), color = new THREE.Color();
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#a49a78', roughness: 1, flatShading: true }), 280);
  const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.08, 0.26, 3), new THREE.MeshStandardMaterial({ color: '#788049', roughness: 1, flatShading: true }), 450);
  for (let i = 0; i < 280; i++) {
    const x = ROAD_START + rng() * (ROAD_END - ROAD_START);
    const front = rng() > 0.3;
    dummy.position.set(x, (profile.isGap(x) && front ? -4 : terrainHeight(x)) - (front ? 0.18 + rng() * 1.3 : -0.02), front ? 2.24 : -1.9);
    dummy.scale.set(0.07 + rng() * 0.18, 0.04 + rng() * 0.12, 0.06 + rng() * 0.13);
    dummy.rotation.set(rng(), rng(), rng()); dummy.updateMatrix(); rocks.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.1, 0.12, 0.3 + rng() * 0.25); rocks.setColorAt(i, color);
  }
  for (let i = 0; i < 450; i++) {
    const x = ROAD_START + rng() * (ROAD_END - ROAD_START), size = 0.5 + rng();
    dummy.position.set(x, profile.isGap(x) ? -20 : terrainHeight(x) + size * 0.1, rng() > 0.5 ? 2.1 : -1.85);
    dummy.scale.set(size, size, size); dummy.rotation.set(0, rng() * 7, rng() * 0.25); dummy.updateMatrix(); tufts.setMatrixAt(i, dummy.matrix);
  }
  root.add(rocks, tufts);
  const fence = new THREE.Group();
  for (let x = 9; x < ROAD_END; x += 4) {
    if (profile.isGap(x) || profile.isGap(x + 4)) continue;
    const y = terrainHeight(x);
    box(fence, 0.1, 0.9, 0.1, m.wood, x, y + 0.4, -1.8, 0);
    const beam = box(fence, 3.9, 0.08, 0.07, m.wood, x + 1.9, y + 0.7, -1.8, 0);
    beam.rotation.z = Math.atan2(terrainHeight(x + 4) - y, 4);
  }
  root.add(fence); return root;
}

export function createEnvironment(host: THREE.Scene, profile: TerrainRuntime, theme: StageConfig['theme']) {
  const scene = new THREE.Group();
  const terrainHeight = profile.heightAt;
  const colors = {
    meadow: ['#8cb8af', '#d5dbc0', '#f6e4b8', '#a7bead', '#849f89'],
    farm: ['#9db7ad', '#e1dcb8', '#f1deaf', '#bcc2a0', '#91a17c'],
    canyon: ['#a3bac0', '#d9cbb3', '#edd3aa', '#c4b39b', '#a89178'],
    construction: ['#9cbbba', '#d9d3ad', '#efdbab', '#b7b69c', '#9c9f82'],
    sunset: ['#a49bb4', '#e8b9a3', '#f8d8a0', '#c1a5a0', '#a69292'],
  }[theme]!;
  if (nativeBuild && theme !== 'sunset') {
    colors.splice(0, 5, '#5daee9', '#c6e7f1', '#f6edcf', '#9cc4cf', '#77a9a2');
  }
  if (host.fog instanceof THREE.Fog) host.fog.color.set(colors[1]!);
  const distant = mountainLayer(5, colors[3]!, -38, -5);
  const middle = mountainLayer(16, colors[4]!, -22, -3);
  scene.add(distant, middle, forest(profile));
  if (nativeBuild) scene.add(clouds(), flowers(profile));
  const road = new THREE.Mesh(ribbon(profile, -1.6, 1.6, 0), new THREE.MeshStandardMaterial({ color: nativeBuild ? '#e9c69a' : '#aa9872', map: grainTexture('road'), roughness: 1, side: THREE.DoubleSide }));
  const grass = new THREE.Mesh(ribbon(profile, -3, 2.2, -0.035), new THREE.MeshStandardMaterial({ color: nativeBuild ? '#91a94e' : '#76854d', roughness: 1, side: THREE.DoubleSide }));
  if (nativeBuild) {
    const verge = new THREE.Mesh(ribbon(profile, 2.21, 24, -.06), new THREE.MeshStandardMaterial({ color: '#87a54c', roughness: 1, side: THREE.DoubleSide }));
    verge.receiveShadow = true; scene.add(verge);
  }
  const meadowGeometry = ribbon(profile, -25, -2.99, -0.07, true);
  const meadowPositions = meadowGeometry.getAttribute('position');
  for (let i = 0; i < meadowPositions.count; i += 2) {
    const x = meadowPositions.getX(i);
    meadowPositions.setY(i, terrainHeight(x) - 2.8 + Math.sin(x * 0.2) * 0.65);
  }
  meadowGeometry.computeVertexNormals();
  const meadow = new THREE.Mesh(meadowGeometry, new THREE.MeshStandardMaterial({ color: nativeBuild ? '#99ba65' : '#809574', roughness: 1, side: THREE.DoubleSide }));
  meadow.receiveShadow = true;
  road.receiveShadow = grass.receiveShadow = true;
  scene.add(earth(profile), meadow, grass, road, depot(), scatter(profile));
  const moving = profile.movingSurfaces.map((surface) => {
    const root = new THREE.Group();
    box(root, surface.width, surface.height, surface.kind === 'seesaw' ? 2.6 : 3.2, m.wood, 0, 0, 0, 0.015);
    for (const z of [-1.2, 1.2]) box(root, surface.width * 0.95, 0.035, 0.045, m.steel, 0, 0.02, z, 0.004);
    scene.add(root);
    if (surface.kind === 'seesaw') {
      const pivot = surface.body.getPosition();
      const stand = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.8, 4), m.steel);
      stand.position.set(pivot.x, -2, 0); scene.add(stand);
    }
    return { root, body: surface.body };
  });
  for (const segment of profile.segments) {
    if (segment.config.type === 'low_tunnel') {
      const roofY = (segment.config.clearanceY ?? 3.4) + 0.2;
      box(scene, segment.config.length - 10, 0.4, 4, m.steel, (segment.start + segment.end) / 2, roofY, 0, 0.03);
      for (const x of [segment.start + 5.2, segment.end - 5.2]) for (const z of [-1.85, 1.85]) {
        box(scene, 0.22, roofY, 0.22, m.wood, x, roofY / 2, z, 0.02);
      }
      box(scene, 1.4, 0.6, 0.08, new THREE.MeshBasicMaterial({ map: signTexture(`${(segment.config.clearanceY ?? 3.4).toFixed(1)}m`, 'LOW CLEARANCE', '#d2a654', '#263e3a') }), segment.start + 5.2, roofY + 0.6, 1.95, 0.015);
    }
    if (segment.config.type === 'mud_pit') {
      const mudPoints = profile.points.filter((point) => point.x >= segment.start && point.x <= segment.end);
      const mudProfile = { ...profile, points: mudPoints };
      const mud = new THREE.Mesh(ribbon(mudProfile, -1.59, 1.59, 0.009), new THREE.MeshStandardMaterial({ color: '#554632', roughness: 0.18, metalness: 0.1, side: THREE.DoubleSide }));
      mud.receiveShadow = true; scene.add(mud);
    }
  }
  for (const z of [-1.8, 1.8]) box(scene, 0.16, 4.4, 0.16, m.cream, profile.finishX, 2.2, z, 0.02);
  box(scene, 0.2, 0.7, 4, new THREE.MeshBasicMaterial({ map: signTexture('FINISH', 'OVERLOAD DELIVERY', '#eee1b8', '#284a39') }), profile.finishX, 4.15, 0, 0.015);
  // A low-contrast sky texture is generated locally and never fetched at runtime.
  if (host.background instanceof THREE.Texture) host.background.dispose();
  host.background = canvasTexture(4, 256, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, colors[0]!); gradient.addColorStop(0.55, colors[1]!); gradient.addColorStop(1, colors[2]!);
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 4, 256);
  });
  host.add(scene);
  return { root: scene, distant, middle, moving };
}
