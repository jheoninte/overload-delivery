import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

export const PACKING_COLORS = {
  valid: { glow: '#21ff87', core: '#bdffd6', border: '#123f2b' },
  invalid: { glow: '#ff3c4e', core: '#ffd0bf', border: '#571b29' },
} as const;

/** Screen-space strokes stay readable at mobile zoom and on WebGL's 1px-line drivers. */
export function createCargoHighlight(outline: THREE.BufferGeometry) {
  const edges = new THREE.EdgesGeometry(outline, 30);
  const geometry = new LineSegmentsGeometry().fromEdgesGeometry(edges);
  edges.dispose();
  const root = new THREE.Group(); root.visible = false;
  const layers = [
    { width: 12, opacity: .16, role: 'glow' },
    { width: 5.8, opacity: .68, role: 'border' },
    { width: 4, opacity: .86, role: 'glow' },
    { width: 1.8, opacity: 1, role: 'core' },
  ] as const;
  const strokes = layers.map((layer, i) => {
    const material = new LineMaterial({ linewidth: layer.width, transparent: true, opacity: layer.opacity,
      depthTest: false, depthWrite: false, toneMapped: false });
    const line = new LineSegments2(geometry, material);
    line.renderOrder = 20 + i; line.frustumCulled = false; root.add(line);
    return material;
  });
  let lastValid: boolean | null = null, changedAt = 0;
  return {
    root,
    hide() { root.visible = false; lastValid = null; },
    update(valid: boolean, time: number, reducedMotion: boolean) {
      root.visible = true;
      if (lastValid !== valid) { lastValid = valid; changedAt = time; }
      const colors = PACKING_COLORS[valid ? 'valid' : 'invalid'];
      // One brief confirmation on state change, then a quiet 1.8s breathing halo.
      // Color always changes immediately: easing must not lie about drop validity.
      const confirm = reducedMotion ? 0 : Math.max(0, 1 - (time - changedAt) / .22) ** 2;
      const breath = reducedMotion ? 0 : (Math.sin(time * Math.PI * 2 / 1.8) + 1) * .5;
      strokes.forEach((material, i) => {
        const layer = layers[i]!;
        material.color.set(colors[layer.role]);
        material.linewidth = layer.width + confirm * (i === 0 ? 3 : i === 2 ? .8 : i === 3 ? .35 : 0);
        material.opacity = Math.min(1, layer.opacity + (i === 0 ? breath * .07 + confirm * .14 : i === 2 ? confirm * .1 : 0));
      });
    },
  };
}
