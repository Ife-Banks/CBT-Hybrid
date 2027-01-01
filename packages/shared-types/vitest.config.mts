import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      thresholds: { statements: 95, branches: 90, functions: 90, lines: 95 },
    },
  },
});
