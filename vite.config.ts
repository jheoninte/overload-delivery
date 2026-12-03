import { defineConfig } from 'vite';

export default defineConfig({
  optimizeDeps: {
    include: ['planck', 'three', 'three/addons/geometries/RoundedBoxGeometry.js', 'three/addons/capabilities/WebGL.js', 'three/addons/utils/BufferGeometryUtils.js'],
  },
  build: {
    // The local graphics engine is larger than Vite's generic 500KB app-chunk budget.
    chunkSizeWarningLimit: 750,
    rollupOptions: { output: { manualChunks: { graphics: ['three'], physics: ['planck'] } } },
  },
});
