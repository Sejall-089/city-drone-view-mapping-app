import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the built site works from any folder or sub-path.
  base: './',
  build: { chunkSizeWarningLimit: 6000 },
});
