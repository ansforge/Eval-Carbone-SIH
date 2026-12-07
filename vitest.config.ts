import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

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
    globals: true,
    restoreMocks: true,
    sequence: { shuffle: true },
    setupFiles: ['vitest.setup.ts'],
    unstubEnvs: true,
    unstubGlobals: true,
  },
})
