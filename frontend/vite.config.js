import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Only VITE_-prefixed variables are exposed to client code (import.meta.env.VITE_*).
// HTTPS / SSL_CRT_FILE / SSL_KEY_FILE are read here, in Node, for local dev HTTPS only;
// they are never bundled. Do not set them in Render.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const https =
    env.HTTPS === 'true' && env.SSL_CRT_FILE && env.SSL_KEY_FILE
      ? { cert: readFileSync(env.SSL_CRT_FILE), key: readFileSync(env.SSL_KEY_FILE) }
      : undefined;

  return {
    plugins: [react()],
    server: {
      port: 3000, // same port CRA used, so local backend CORS_ORIGIN keeps working
      strictPort: true,
      https,
    },
    preview: { port: 3000, strictPort: true },
    build: {
      outDir: 'build', // Render staticPublishPath is `build`
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/setupTests.js',
    },
  };
});
