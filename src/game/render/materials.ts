import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { nativeBuild } from '../../platform/runtime';

export const PALETTE = {
  truck: '#e45c39', outline: '#263e3a', cargo: '#bd8d54', tape: '#ead6a8',
  grass: '#697f47', grassEdge: '#4c653a', soil: '#866448', sky: '#a6c7bb',
  skyBottom: '#f4dfac', glass: '#244f53', paper: '#fff4d6',
} as const;

export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
}

export function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}

export function grainTexture(kind: 'cardboard' | 'wood' | 'road'): THREE.CanvasTexture {
  const rng = random(kind === 'wood' ? 318 : kind === 'road' ? 719 : 41);
  const texture = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = kind === 'wood' ? '#ae9272' : kind === 'road' ? '#b4a087' : '#d6b98b';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5000; i++) {
      const value = 75 + rng() * 130;
      ctx.fillStyle = `rgba(${value},${value * 0.88},${value * 0.7},${kind === 'road' ? 0.3 : 0.13})`;
      ctx.fillRect(rng() * 256, rng() * 256, kind === 'wood' ? rng() * 70 : kind === 'road' ? 1 + rng() * 5 : 1, 1 + rng() * 2);
    }
    if (kind === 'wood') {
      ctx.strokeStyle = '#624d3833';
      for (let y = 15; y < 256; y += 21) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(70, y + 7, 150, y - 8, 256, y + 2); ctx.stroke();
      }
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function labelTexture(id: number): THREE.CanvasTexture {
  return canvasTexture(256, 176, (ctx) => {
    ctx.fillStyle = '#eee7ce'; ctx.fillRect(0, 0, 256, 176);
    ctx.fillStyle = '#344941'; ctx.font = '900 25px system-ui'; ctx.fillText('OVERLOAD', 15, 35);
    ctx.font = '600 13px system-ui'; ctx.fillText('MOUNTAIN COURIER', 15, 54);
    ctx.fillRect(15, 68, 226, 2);
    ctx.font = '800 32px system-ui'; ctx.fillText(`OD—0${id + 1}`, 15, 111);
    const rng = random(35 + id);
    for (let x = 16; x < 238; x += 3 + rng() * 4) ctx.fillRect(x, 124, 1 + rng() * 2, 30);
  });
}

export function signTexture(top: string, bottom: string, bg = '#234b43', ink = '#f0dcaa'): THREE.CanvasTexture {
  return canvasTexture(512, 256, (ctx) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = `${ink}70`; ctx.lineWidth = 3; ctx.strokeRect(13, 13, 486, 230);
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 66px system-ui'; ctx.fillText(top, 256, 103, 456);
    ctx.font = '600 26px system-ui'; ctx.fillText(bottom, 256, 174, 456);
  });
}

export const materials = {
  paint: new THREE.MeshStandardMaterial({ color: nativeBuild ? '#fa682e' : PALETTE.truck, roughness: nativeBuild ? .3 : .42, metalness: 0.12 }),
  paintDark: new THREE.MeshStandardMaterial({ color: '#ac3d2d', roughness: 0.55, metalness: 0.15 }),
  cream: new THREE.MeshStandardMaterial({ color: nativeBuild ? '#fff0cf' : '#ebd9b1', roughness: 0.55 }),
  // No environment map: keep enough diffuse light for shaded metal to read.
  steel: new THREE.MeshStandardMaterial({ color: '#536963', roughness: 0.55, metalness: 0.28 }),
  silver: new THREE.MeshStandardMaterial({ color: '#bbc4b4', roughness: 0.38, metalness: 0.35 }),
  brass: new THREE.MeshStandardMaterial({ color: '#d6a94e', roughness: 0.42, metalness: 0.3 }),
  tire: new THREE.MeshStandardMaterial({ color: '#273530', roughness: 0.98 }),
  tread: new THREE.MeshStandardMaterial({ color: '#33413a', roughness: 1 }),
  glass: new THREE.MeshStandardMaterial({ color: PALETTE.glass, roughness: 0.2, metalness: 0.25 }),
  wood: new THREE.MeshStandardMaterial({ color: '#886648', roughness: 0.96, map: grainTexture('wood') }),
  darkWood: new THREE.MeshStandardMaterial({ color: '#5a5140', roughness: 0.95, map: grainTexture('wood') }),
  cardboard: new THREE.MeshStandardMaterial({ color: '#d0ab72', roughness: 1, map: grainTexture('cardboard') }),
  tape: new THREE.MeshStandardMaterial({ color: '#e7d2a1', roughness: 0.6 }),
  tapeGreen: new THREE.MeshStandardMaterial({ color: '#567b68', roughness: 0.6 }),
};

export function box(parent: THREE.Object3D, w: number, h: number, d: number, material: THREE.Material,
  x = 0, y = 0, z = 0, radius = 0.025): THREE.Mesh {
  const geometry = radius ? new RoundedBoxGeometry(w, h, d, 1, Math.min(radius, w / 3, h / 3, d / 3)) : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh);
  return mesh;
}

export function cylinder(parent: THREE.Object3D, radius: number, length: number, material: THREE.Material,
  x: number, y: number, z: number, segments = 16): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, segments), material);
  mesh.position.set(x, y, z); mesh.rotation.x = Math.PI / 2;
  mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}

/** Release per-level GPU allocations, retaining shared truck/wood/cardboard resources. */
export function disposeTree(root: THREE.Object3D): void {
  const shared = new Set<THREE.Material>(Object.values(materials));
  const sharedMaps = new Set(Object.values(materials).map((material) => material.map).filter(Boolean));
  const disposed = new Set<THREE.Material>();
  root.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
      object.geometry.dispose();
      if (object instanceof THREE.InstancedMesh) object.dispose();
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (shared.has(material) || disposed.has(material)) continue;
        const map = (material as THREE.MeshStandardMaterial).map;
        if (map && !sharedMaps.has(map)) map.dispose();
        material.dispose(); disposed.add(material);
      }
    }
  });
}
