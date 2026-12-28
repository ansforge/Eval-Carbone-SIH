import { push, trackAppRouter } from '@socialgouv/matomo-next'

import { ConfigurationMatomo } from './configurationMatomo'

declare global {
  interface Window {
    _paq?: Array<ReadonlyArray<unknown>>
  }
}

// Seul fichier autorisé à importer @socialgouv/matomo-next (eslint.config.mjs).
// Les URL de l'application portent le nom de l'établissement et de l'inventaire : aucune query string ne part vers Matomo.
export function mesurerLaPage({ siteId, url }: ConfigurationMatomo, chemin: string): void {
  trackAppRouter({
    cleanUrl: true,
    onInitialization: () => {
      // Le suivi des liens enverrait l'URL entière d'un inventaire nommé « Parc.xlsx », pris pour un téléchargement
      retirerDeLaFile('enableLinkTracking')
      push(['setReferrerUrl', sansParametres(document.referrer)])
    },
    // URL absolue : Matomo peut rattacher un chemin seul au mauvais domaine
    pathname: window.location.origin + chemin,
    searchRoutes: [],
    siteId,
    url,
  })
}

// Sans rechargement : il ferait perdre la saisie en cours dans les autres onglets
export function arreterLaMesure(): void {
  // Refus avant le chargement de matomo.js : ni la page vue en attente, ni le cookie posé au chargement
  if (Array.isArray(window._paq)) {
    retirerDeLaFile('trackPageView')
    window._paq.push(['disableCookies'])
  }
  for (const cookie of document.cookie.split('; ')) {
    if (cookie.startsWith('_pk_')) {
      document.cookie = `${cookie.split('=')[0]}=; Max-Age=0; Path=/`
    }
  }
}

// La file est un tableau jusqu'au chargement de matomo.js, qui la remplace ensuite par son propre objet
function retirerDeLaFile(commandeRetiree: string): void {
  if (Array.isArray(window._paq)) {
    window._paq = window._paq.filter(([commande]) => commande !== commandeRetiree)
  }
}

function sansParametres(url: string): string {
  return url.split(/[?#]/)[0]
}
