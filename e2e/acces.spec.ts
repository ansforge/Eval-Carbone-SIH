import { expect, session, test } from './fixtures'

test.describe('visiteur anonyme', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('est renvoyé vers l’accueil depuis une page connectée', async ({ page }) => {
    await page.goto('/inventaires')

    await expect(page).toHaveURL('/')
    await expect(page.getByRole('heading', { name: 'Bienvenue sur EvalCarbone SIH' })).toBeVisible()
  })
})

test.describe('utilisateur d’un établissement', () => {
  test.use({ storageState: session.utilisateur })

  test('ne voit pas la page admin des référentiels', async ({ page }) => {
    await page.goto('/modifier-un-referentiel')

    await expect(page.getByRole('heading', { name: 'Page non trouvée' })).toBeVisible()
  })
})

test.describe('admin', () => {
  test.use({ storageState: session.admin })

  test('ne crée pas d’inventaire, réservé aux établissements', async ({ page }) => {
    await page.goto('/creer-un-inventaire')

    await expect(page.getByRole('heading', { name: 'Page non trouvée' })).toBeVisible()
  })
})
