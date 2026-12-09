import { test as setup } from '@playwright/test'
import { encode } from 'next-auth/jwt'

import { profils, session } from './fixtures'

// Pasrel (OIDC externe) n'est pas testable : on signe directement le JWT de session que next-auth aurait émis, avec le même
// profile_atih que le callback jwt de src/authentification.ts. getServerSession, proxy.ts et autorisations.ts le lisent pour de vrai.
for (const role of ['admin', 'utilisateur'] as const) {
  setup(`session ${role}`, async ({ context }) => {
    const secret = process.env.NEXTAUTH_SECRET
    if (secret === undefined) {
      throw new Error('NEXTAUTH_SECRET manquant : le définir dans .env')
    }

    const value = await encode({ secret, token: { profile_atih: profils[role], sub: `e2e-${role}` } })
    await context.addCookies([{ domain: 'localhost', name: 'next-auth.session-token', path: '/', value }])
    await context.storageState({ path: session[role] })
  })
}
