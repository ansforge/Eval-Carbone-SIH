import { AxeBuilder } from '@axe-core/playwright'
import { Page } from '@playwright/test'

import { expect, session, test } from './fixtures'

const pagesPubliques = ['/', '/faq', '/accessibilite', '/eco-conception', '/mentions-legales', '/cgu', '/plan-du-site']

// axe covers the automatable part of the RGAA through WCAG 2.1 A and AA: names, ARIA, contrast, language, titles...
async function violationsAxe(page: Page): Promise<ReadonlyArray<string>> {
  const resultats = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()

  return resultats.violations.map((violation) => `${violation.id} : ${violation.nodes.map((noeud) => noeud.target.join(' ')).join(', ')}`)
}

// Tabs through the page and returns every link or button whose focus is not drawn
async function elementsSansFocusVisible(page: Page): Promise<ReadonlyArray<string>> {
  const nombreDeTabulations = await page.locator('a[href], button:not([disabled]), input:not([type="hidden"])').count()
  const sansFocus: Array<string> = []

  for (let tabulation = 0; tabulation < nombreDeTabulations; tabulation++) {
    await page.keyboard.press('Tab')
    const description = await page.evaluate(() => {
      const element = document.activeElement
      if (element === null || !['A', 'BUTTON'].includes(element.tagName)) {
        return null
      }
      const style = getComputedStyle(element)

      return style.outlineStyle === 'none' && style.boxShadow === 'none' ? element.outerHTML.slice(0, 120) : null
    })
    if (description !== null) {
      sansFocus.push(description)
    }
  }

  return sansFocus
}

test.describe('visiteur anonyme', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  for (const chemin of pagesPubliques) {
    test(`${chemin} passe axe, a un titre suffixé et se lit à 320 px de large`, async ({ page }) => {
      await page.setViewportSize({ height: 640, width: 320 })
      await page.goto(chemin)

      await expect(page).toHaveTitle(/ - EvalCarbone SIH$/)
      expect(await violationsAxe(page)).toStrictEqual([])
      const defilementHorizontal = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
      expect(defilementHorizontal).toBe(false)
    })
  }

  test('le lien d’évitement mène au contenu', async ({ page }) => {
    await page.goto('/')

    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeFocused()
    await page.keyboard.press('Enter')

    await expect(page.locator('#main')).toBeFocused()
  })

  test('le focus clavier est visible sur chaque lien et bouton', async ({ page }) => {
    await page.goto('/plan-du-site')

    expect(await elementsSansFocusVisible(page)).toStrictEqual([])
  })

  test('un accordéon s’ouvre et se ferme au clavier', async ({ page }) => {
    await page.goto('/faq')
    const accordeon = page.getByRole('button', { name: 'Qu’est-ce que l’équivalent CO2 ?' })

    await accordeon.focus()
    await page.keyboard.press('Enter')
    await expect(accordeon).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Space')

    await expect(accordeon).toHaveAttribute('aria-expanded', 'false')
  })
})

test.describe('utilisateur d’un établissement', () => {
  test.use({ storageState: session.utilisateur })

  for (const chemin of ['/inventaires', '/creer-un-inventaire']) {
    test(`${chemin} passe axe`, async ({ page }) => {
      await page.goto(chemin)

      expect(await violationsAxe(page)).toStrictEqual([])
    })
  }

  test('une infobulle s’affiche au focus, nommée d’après son champ, et se ferme avec Échap', async ({ page }) => {
    await page.goto('/creer-un-inventaire')
    const aide = page.getByRole('button', { name: 'Aide : Nom de l’inventaire' })

    await aide.focus()
    await expect(page.getByRole('tooltip')).toBeVisible()
    await page.keyboard.press('Escape')

    await expect(page.getByRole('tooltip')).toBeHidden()
  })

  // Le parcours traverse NumEcoEval (import CSV, calcul SYNC), comme inventaire.spec.ts
  test('un inventaire calculé : graphiques nommés, onglets, modale au clavier', async ({ nomInventaire, page }) => {
    await page.goto('/creer-un-inventaire')
    await page.getByRole('textbox', { name: /Nom de l’inventaire/ }).fill(nomInventaire)
    await page.getByRole('button', { name: 'Continuer' }).click()
    const premierEquipement = page.getByRole('group').first()
    await premierEquipement.getByRole('button').first().click()
    await premierEquipement
      .getByLabel(/^Quantité/)
      .first()
      .fill('10')
    await page.getByRole('button', { name: 'Calculer l’empreinte' }).first().click()

    await expect(page.getByRole('heading', { name: 'Empreinte carbone par an' })).toBeVisible()
    await expect(page.getByRole('img', { name: /^Histogramme/ })).toHaveCount(2)
    await expect(page.getByRole('img', { name: /^Camembert/ })).toHaveCount(4)
    await expect(page.getByRole('link', { name: 'Indicateurs clés' })).toHaveAttribute('aria-current', 'page')
    expect(await violationsAxe(page)).toStrictEqual([])

    await page.getByRole('link', { name: 'Liste d’équipements' }).click()
    await expect(page.getByRole('link', { name: 'Liste d’équipements' })).toHaveAttribute('aria-current', 'page')
    expect(await violationsAxe(page)).toStrictEqual([])

    await page.goto('/inventaires')
    const supprimer = page.getByRole('row', { name: nomInventaire }).getByRole('button', { name: 'Supprimer l’inventaire' })
    await supprimer.focus()
    await page.keyboard.press('Enter')
    const modale = page.getByRole('dialog')
    await expect(modale).toBeVisible()
    expect(await violationsAxe(page)).toStrictEqual([])
    await page.keyboard.press('Escape')
    await expect(modale).toBeHidden()
    await expect(supprimer).toBeFocused()

    await supprimer.click()
    await modale.getByRole('button', { exact: true, name: 'Supprimer l’inventaire' }).click()
    await expect(page.getByRole('row', { name: nomInventaire })).toBeHidden()
  })
})

test.describe('admin', () => {
  test.use({ storageState: session.admin })

  for (const chemin of ['/inventaires', '/modifier-un-referentiel']) {
    test(`${chemin} passe axe`, async ({ page }) => {
      await page.goto(chemin)

      expect(await violationsAxe(page)).toStrictEqual([])
    })
  }

  test('le focus clavier est visible sur la liste des inventaires, pagination comprise', async ({ page }) => {
    await page.goto('/inventaires')

    expect(await elementsSansFocusVisible(page)).toStrictEqual([])
  })
})
