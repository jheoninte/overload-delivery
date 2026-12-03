import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  base: mode === 'ios' ? './' : '/',
  define: { 'import.meta.env.VITE_APP_TARGET': JSON.stringify(mode === 'ios' ? 'ios' : 'web') },
  optimizeDeps: {
    include: ['planck', 'three', 'three/addons/geometries/RoundedBoxGeometry.js', 'three/addons/capabilities/WebGL.js', 'three/addons/utils/BufferGeometryUtils.js'],
  },
  build: {
    outDir: mode === 'ios' ? 'dist-ios' : 'dist',
    // The local graphics engine is larger than Vite's generic 500KB app-chunk budget.
    chunkSizeWarningLimit: 750,
    rollupOptions: { output: { manualChunks: { graphics: ['three'], physics: ['planck'] } } },
  },
}));
