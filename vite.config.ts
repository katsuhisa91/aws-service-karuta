import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Amplify Gen 3 injects the backend's address without a public prefix, and Vite only exposes
// VITE_* to browser code. Both values are safe to publish: row level security guards the data.
for (const name of ['AMPLIFY_BACKEND_URL', 'AMPLIFY_BACKEND_PUBLISHABLE_KEY']) {
  const injected = process.env[name];
  if (injected && !process.env[`VITE_${name}`]) process.env[`VITE_${name}`] = injected;
}

export default defineConfig({
  plugins: [react()],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
