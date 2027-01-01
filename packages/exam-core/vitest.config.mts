import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      thresholds: { statements: 85, branches: 70, functions: 89, lines: 87 },
    },
  },
});
