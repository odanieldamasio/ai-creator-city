import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

/**
 * Unit tests (research R12): framework-free domain rules and small NestJS units.
 * SWC compiles the sources so decorator metadata, which NestJS dependency injection needs,
 * is emitted the same way as in the build.
 */
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['tests/unit/**/*.test.ts', 'src/**/*.test.ts'],
    environment: 'node',
    passWithNoTests: true,
  },
});
