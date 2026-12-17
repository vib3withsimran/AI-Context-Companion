import { defineConfig } from 'vitest/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    environment: 'happy-dom',
    globals: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
      // wxt's #imports virtual module: resolved to a test stand-in.
      '#imports': path.resolve(__dirname, './tests/mocks/wxt-imports.ts'),
    },
  },
});
