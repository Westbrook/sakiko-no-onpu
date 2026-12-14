import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'packages/*/tests/**/*.test.ts',
      'packages/*/src/**/*.test.ts',
      'apps/*/tests/unit/**/*.test.ts',
    ],
    exclude: ['**/node_modules/**', '**/dist/**', '**/vendor/**', '**/*.spec.ts'],
    environment: 'node',
    passWithNoTests: true,
  },
});
