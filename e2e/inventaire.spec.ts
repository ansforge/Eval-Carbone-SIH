import { expect, session, test } from './fixtures'

test.use({ storageState: session.utilisateur })

// Le parcours complet traverse NumEcoEval (import CSV, calcul SYNC)
test('un utilisateur crée un inventaire, calcule son empreinte puis le supprime', async ({ nomInventaire, page }) => {
  await page.goto('/creer-un-inventaire')
  await page.getByRole('textbox', { name: /Nom de l’inventaire/ }).fill(nomInventaire)
  await page.getByRole('button', { name: 'Continuer' }).click()

  await expect(page.getByText(nomInventaire, { exact: true })).toBeVisible()
  const premierEquipement = page.getByRole('group').first()
  await premierEquipement.getByRole('button').first().click()
  await premierEquipement.getByLabel('Quantité', { exact: true }).first().fill('10')
  await page.getByRole('button', { name: 'Calculer l’empreinte' }).first().click()

  await expect(page.getByRole('heading', { name: 'Empreinte carbone par an' })).toBeVisible()

  await page.goto('/inventaires')
  const ligne = page.getByRole('row', { name: nomInventaire })
  await expect(ligne.getByText('CALCULÉ', { exact: true })).toBeVisible()
  await ligne.getByRole('button', { name: 'Supprimer l’inventaire' }).click()
  await page.getByRole('dialog').getByRole('button', { exact: true, name: 'Supprimer l’inventaire' }).click()

  await expect(ligne).toBeHidden()
})
