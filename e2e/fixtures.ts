import { test as base } from '@playwright/test'

export { expect } from '@playwright/test'

// Les deux profils Pasrel de l'application, sous la forme que le callback jwt de src/authentification.ts met dans le token
export const profils = {
  admin: { entite: { libelle: 'ATIH' }, niveau: 'NATIONAL' },
  utilisateur: { entite: { finess: '999999999', libelle: 'Hôpital E2E' }, niveau: 'ETABLISSEMENT' },
} as const

export const session = {
  admin: 'e2e/.auth/admin.json',
  utilisateur: 'e2e/.auth/utilisateur.json',
} satisfies Record<keyof typeof profils, string>

// NumEcoEval identifie un inventaire par son seul nom, tous établissements confondus : un nom neuf à chaque exécution garde les
// tests indépendants, en parallèle comme sur une base locale où un test échoué a laissé son inventaire.
export const test = base.extend<{ nomInventaire: string }>({
  // Le 2e argument s'appelle use dans la doc Playwright : renommé, react-hooks/rules-of-hooks le prendrait pour le hook React
  nomInventaire: async ({}, fournir) => {
    await fournir(`e2e-${crypto.randomUUID()}`)
  },
})
