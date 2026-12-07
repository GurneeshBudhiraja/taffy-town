import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { devvit } from '@devvit/start/vite';

export default defineConfig({
  plugins: [react(), tailwind(), devvit()],
  // Pictures stay separate files (cached, loaded in parallel) instead of being baked into the script.
  build: { assetsInlineLimit: 0 },
});
