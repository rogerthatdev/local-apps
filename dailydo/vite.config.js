import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// viteSingleFile inlines everything into dist/index.html,
// so the built app opens straight from Finder with no server.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
});
