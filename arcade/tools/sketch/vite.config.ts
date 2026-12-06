// Dev server for the art samples and the Lunch Bunch redesign (not part of the Reddit build).
// Game API calls are forwarded to the local test server on port 5199 (npm run local -- 5199).
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('../../src/client', import.meta.url)),
  publicDir: fileURLToPath(new URL('../../public', import.meta.url)),
  server: { port: 5230, strictPort: true, proxy: { '/api': 'http://localhost:5199' } },
});
