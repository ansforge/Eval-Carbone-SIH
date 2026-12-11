import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    coverage: {
      // Everything under src/ counts unless listed here: a file left out of the report is a file nobody sees untested.
      exclude: ['src/**/*.test.{ts,tsx}', 'src/testShared.ts', 'src/generated/**'],
      include: ['src/**/*.{ts,tsx}'],
      provider: 'istanbul',
      // Floor: raise it when coverage goes up, never lower it to make CI pass
      thresholds: { branches: 78, functions: 84, lines: 88, statements: 88 },
    },
    environment: 'jsdom',
    // Les tests Playwright (*.spec.ts) tournent avec pnpm test:e2e
    exclude: [...configDefaults.exclude, 'e2e/**'],
    globals: true,
    restoreMocks: true,
    sequence: { shuffle: true },
    setupFiles: ['vitest.setup.ts'],
    unstubEnvs: true,
    unstubGlobals: true,
  },
})
