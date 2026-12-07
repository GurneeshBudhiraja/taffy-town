// A stand-alone test page for the 3D farm (not part of the Reddit build).
//   npm run farm3d   ->  http://localhost:5211
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  server: { port: 5211, host: true, strictPort: true },
});
