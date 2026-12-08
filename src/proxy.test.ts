import { getRedirectUrl, unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { readdirSync } from 'node:fs'
import { basename, dirname, join, sep } from 'node:path'

import { config, proxy, routesPubliques } from './proxy'

vi.mock('next-auth/jwt', () => ({ getToken: vi.fn<typeof import('next-auth/jwt').getToken>() }))

const statutNonAutorise = 401

function requete(chemin: string, method = 'GET', headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`http://localhost:3000${chemin}`, { headers, method })
}

const enTeteDAction = { 'next-action': 'identifiant-de-l-action' }
const enTeteDeFormulaire = { 'content-type': 'multipart/form-data; boundary=----frontiere' }

function jeSuisAnonyme(): void {
  vi.mocked(getToken).mockResolvedValue(null)
}

function jeSuisConnecte(): void {
  vi.mocked(getToken).mockResolvedValue({ name: 'utilisateur' })
}

// Les pages du route group (both) à la racine de app/ : les seules pages publiques de l'application.
function pagesDuGroupePublic(): ReadonlyArray<string> {
  const dossierPublic = join(__dirname, 'app', '(both)')

  return readdirSync(dossierPublic, { encoding: 'utf8', recursive: true })
    .filter((chemin) => basename(chemin) === 'page.tsx')
    .map((chemin) => `/${dirname(chemin).split(sep).join('/')}`.replace(/^\/\.$/, '/'))
    .sort()
}

describe('proxy d’authentification', () => {
  it('liste exactement les pages du route group public (both), ni plus ni moins', () => {
    expect([...routesPubliques].sort()).toStrictEqual(pagesDuGroupePublic())
  })

  it.each([
    ['GET', '/'],
    ['GET', '/faq'],
    ['HEAD', '/faq'],
    ['GET', '/api/auth/session'],
    ['POST', '/api/auth/callback/pasrel'],
  ])('laisse passer un visiteur non connecté en %s sur %s', async (methode, chemin) => {
    // GIVEN
    jeSuisAnonyme()

    // WHEN
    const reponse = await proxy(requete(chemin, methode))

    // THEN
    expect(reponse.headers.get('x-middleware-next')).toBe('1')
  })

  it.each(['/inventaires', '/modifier-un-referentiel', '/une-page-ajoutee-demain'])('renvoie un visiteur non connecté de %s vers l’accueil', async (chemin) => {
    // GIVEN
    jeSuisAnonyme()

    // WHEN
    const reponse = await proxy(requete(chemin))

    // THEN
    expect(getRedirectUrl(reponse)).toBe('http://localhost:3000/')
  })

  it('refuse un visiteur non connecté sur une route d’API', async () => {
    // GIVEN
    jeSuisAnonyme()

    // WHEN
    const reponse = await proxy(requete('/api/exporter-les-inventaires'))

    // THEN
    expect(reponse.status).toBe(statutNonAutorise)
  })

  it.each([
    ['une server action', '/', enTeteDAction],
    ['une server action', '/inventaires', enTeteDAction],
    ['un envoi de formulaire sans en-tête next-action', '/', enTeteDeFormulaire],
    ['un envoi de formulaire sans en-tête next-action', '/faq', enTeteDeFormulaire],
  ])('refuse %s envoyée sans session à %s', async (_, chemin, headers) => {
    // GIVEN
    jeSuisAnonyme()

    // WHEN
    const reponse = await proxy(requete(chemin, 'POST', headers))

    // THEN
    expect(reponse.status).toBe(statutNonAutorise)
  })

  it('laisse passer un utilisateur connecté, server actions comprises', async () => {
    // GIVEN
    jeSuisConnecte()

    // WHEN
    const reponse = await proxy(requete('/inventaires', 'POST', enTeteDAction))

    // THEN
    expect(reponse.headers.get('x-middleware-next')).toBe('1')
  })

  it.each(['/', '/inventaires', '/api/exporter-les-inventaires', '/api/auth/session'])('s’exécute sur %s', (url) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true)
  })

  it.each(['/_next/static/chunks/main.js', '/img/logo.svg', '/svg-icons/icon-sprite.svg', '/style/dsfr.min.css'])(
    'ne s’exécute pas sur le fichier statique %s',
    (url) => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false)
    },
  )
})
