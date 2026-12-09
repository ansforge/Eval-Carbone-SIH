import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    coverage: {
      exclude: [
        'src/app/(connecte)/layout.tsx',
        'src/app/(deconnecte)/layout.tsx',
        'src/components/Accessibilite',
        'src/components/Cgu',
        'src/components/EcoConception',
        'src/components/Faq',
        'src/components/MentionsLegales',
        'src/components/NousContacter',
      ],
      include: ['src/app/(connecte)/**/*', 'src/app/(deconnecte)/**/*', 'src/components/**/*', 'src/presenters/**/*'],
      provider: 'istanbul',
      skipFull: true,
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
