import { BrowserContext } from '@playwright/test'

import { expect, test } from './fixtures'

test.use({ storageState: { cookies: [], origins: [] } })

// Remplace matomo.js : applique la file _paq, pose un cookie et envoie une requête par page vue
const fauxMatomo = `
  const etat = { urlref: document.referrer }
  const appliquer = ([commande, valeur]) => {
    if (commande === 'setCustomUrl') etat.url = valeur
    if (commande === 'setReferrerUrl') etat.urlref = valeur
    if (commande === 'enableLinkTracking') fetch('https://matomo.test/matomo.php?url=suivi-des-liens', { mode: 'no-cors' })
    if (commande === 'trackPageView') {
      document.cookie = '_pk_id.1.test=visiteur; Path=/; Max-Age=1000'
      fetch('https://matomo.test/matomo.php?' + new URLSearchParams(etat), { mode: 'no-cors' })
    }
  }
  const file = window._paq
  window._paq = { push: appliquer }
  file.forEach(appliquer)
`

async function intercepterMatomo(context: BrowserContext): Promise<Array<URL>> {
  const requetes: Array<URL> = []
  await context.route('https://matomo.test/**', async (route) => {
    const url = new URL(route.request().url())
    requetes.push(url)
    await route.fulfill(url.pathname === '/matomo.js' ? { body: fauxMatomo, contentType: 'text/javascript' } : { status: 204 })
  })

  return requetes
}

const pagesVues = (requetes: ReadonlyArray<URL>): ReadonlyArray<string | null> =>
  requetes.filter(({ pathname }) => pathname === '/matomo.php').map(({ searchParams }) => searchParams.get('url'))

async function cookiesMatomo(context: BrowserContext): Promise<ReadonlyArray<string>> {
  return (await context.cookies()).map(({ name }) => name).filter((name) => name.startsWith('_pk_'))
}

test('chaque page est comptée une fois, avec sa provenance et sans paramètre d’URL', async ({ baseURL, context, page }) => {
  const requetes = await intercepterMatomo(context)

  await page.goto('/faq?nomEtablissement=Secret', { referer: 'https://esante.gouv.fr/outils?nom=Secret' })
  await expect.poll(() => pagesVues(requetes)).toStrictEqual([`${baseURL}/faq`])
  expect(requetes.at(-1)?.searchParams.get('urlref')).toBe('https://esante.gouv.fr/outils')

  await page.getByRole('link', { name: 'Éco-conception' }).click()
  await expect.poll(() => pagesVues(requetes)).toStrictEqual([`${baseURL}/faq`, `${baseURL}/eco-conception`])
  expect(requetes.map(String).join()).not.toContain('Secret')
})

test('après un refus, plus rien ne part vers Matomo et ses cookies sont supprimés', async ({ context, page }) => {
  const requetes = await intercepterMatomo(context)
  await page.goto('/cgu')
  await expect.poll(() => pagesVues(requetes)).toHaveLength(1)
  expect(await cookiesMatomo(context)).toHaveLength(1)
  let rechargements = 0
  page.on('load', () => rechargements++)

  await page.getByRole('checkbox', { name: 'Autoriser les cookies de mesure d’audience' }).click()
  // Un rechargement ferait perdre la saisie en cours dans les autres onglets
  await expect.poll(async () => cookiesMatomo(context)).toHaveLength(0)
  expect(rechargements).toBe(0)
  requetes.length = 0
  await page.getByRole('link', { name: 'Éco-conception' }).click()
  await expect(page.getByRole('heading', { name: 'Éco-conception' })).toBeVisible()
  await page.goto('/cgu')

  await expect(page.getByRole('checkbox', { name: 'Autoriser les cookies de mesure d’audience' })).not.toBeChecked()
  expect(requetes).toHaveLength(0)
  expect(await cookiesMatomo(context)).toHaveLength(0)
})
