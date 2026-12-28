import { defineConfig, devices } from '@playwright/test'
import { existsSync } from 'node:fs'

// Même .env que l'application : NEXTAUTH_SECRET sert à signer les sessions de test (e2e/auth.setup.ts)
if (existsSync('.env')) {
  process.loadEnvFile()
}

const baseURL = 'http://localhost:3000'
const isCI = process.env.CI !== undefined

export default defineConfig({
  forbidOnly: isCI,
  fullyParallel: true,
  projects: [
    { name: 'setup', testMatch: 'auth.setup.ts' },
    { dependencies: ['setup'], name: 'chromium', use: devices['Desktop Chrome'] },
  ],
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  retries: isCI ? 2 : 0,
  testDir: 'e2e',
  use: { baseURL, trace: 'on-first-retry' },
  // Le serveur standalone, celui que lance l'image Docker, avec les mêmes copies que le Dockerfile (next start ne gère pas
  // output: standalone). Build de production : MOCK_AUTH n'y est pas actif, la session vient de auth.setup.ts
  webServer: {
    command: 'pnpm build && cp -r public .next/standalone/ && cp -r .next/static .next/standalone/.next/ && node .next/standalone/server.js',
    // Hôte fictif, intercepté par e2e/matomo.spec.ts. Arrêter pnpm dev avant : un serveur déjà lancé est réutilisé sans ces variables
    env: { MATOMO_SITE_ID: '1', MATOMO_URL: 'https://matomo.test' },
    reuseExistingServer: !isCI,
    timeout: 300_000,
    url: baseURL,
  },
})
