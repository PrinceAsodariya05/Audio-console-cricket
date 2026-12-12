import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';

function readPort(value, name, fallback) {
  const port = value ? Number(value) : fallback;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be a whole number between 1 and 65535.`);
  }
  return port;
}

function readBoolean(value, name, fallback) {
  if (value === undefined || value === '') return fallback;
  if (value.toLowerCase() === 'true') return true;
  if (value.toLowerCase() === 'false') return false;
  throw new Error(`${name} must be either "true" or "false".`);
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const host = env.APP_HOST || '127.0.0.1';

  return {
    plugins: [react()],
    server: {
      host,
      port: readPort(env.APP_PORT, 'APP_PORT', 5173),
      strictPort: readBoolean(env.APP_STRICT_PORT, 'APP_STRICT_PORT', true),
    },
    preview: {
      host,
      port: readPort(env.APP_PREVIEW_PORT, 'APP_PREVIEW_PORT', 4173),
      strictPort: readBoolean(env.APP_STRICT_PORT, 'APP_STRICT_PORT', true),
    },
  };
});
