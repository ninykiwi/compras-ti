import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'node',
    env: { DATABASE_FILE: ':memory:' },
    setupFiles: ['./src/test/setup.ts'],
    passWithNoTests: true,
  },
});