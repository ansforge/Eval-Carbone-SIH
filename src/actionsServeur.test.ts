import { getServerSession } from 'next-auth'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'

import { AccesRefuseError } from './autorisations'

// Ce test découvre seul toutes les server actions de src/ : une action ajoutée demain est couverte sans écrire de test.
// Il échoue si une action atteint la base, NumEcoEval ou son repository sans avoir d'abord appelé un contrôle de
// src/autorisations.ts.

vi.mock('next-auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next-auth')>()),
  getServerSession: vi.fn<typeof import('next-auth').getServerSession>(),
}))

vi.mock('./repositories/database', () => ({
  default: new Proxy(
    {},
    {
      get(): never {
        throw new Error('Accès à la base sans contrôle d’accès préalable')
      },
    },
  ),
}))

// Actions sans paramètre d'établissement qu'un utilisateur d'établissement a le droit d'appeler. Toute autre action
// sans paramètre d'établissement doit être réservée aux admins. Y ajouter une action est un choix de sécurité : il se
// justifie en revue.
const actionsOuvertesATousLesConnectes = new Set(['isLeNomInventaireExisteAction'])

// Un paramètre qui désigne un établissement porte « etablissement » dans son nom (nomEtablissement) : c'est ainsi que
// ce test sait quel argument le contrôle doit vérifier.
const parametreDEtablissement = /etablissement/i

const etablissementDeLUtilisateur = 'Hopital de Paris$$00000001K'
const autreEtablissement = 'Un autre hopital$$99999999X'

type Action = Readonly<{
  appeler: (...args: ReadonlyArray<string>) => Promise<unknown>
  fichier: string
  nom: string
  parametres: ReadonlyArray<string>
}>

const dossierSrc = __dirname

// Saute les blancs et les commentaires de tête, puis regarde si la première instruction est la directive. Un parcours
// plutôt qu'une regex : une regex qui enchaîne des commentaires bloc repart en arrière de façon exponentielle.
function commenceParUseServer(source: string): boolean {
  let reste = source.trimStart()

  while (reste.startsWith('//') || reste.startsWith('/*')) {
    const fermeture = reste.startsWith('//') ? '\n' : '*/'
    const debutDeLaFermeture = reste.indexOf(fermeture, '/*'.length)

    if (debutDeLaFermeture === -1) {
      return false
    }

    reste = reste.slice(debutDeLaFermeture + fermeture.length).trimStart()
  }

  return /^['"]use server['"]/.test(reste)
}

function fichiersSources(): ReadonlyArray<string> {
  return readdirSync(dossierSrc, { encoding: 'utf8', recursive: true })
    .filter((chemin) => /\.tsx?$/.test(chemin) && !/\.test\.tsx?$/.test(chemin))
    .map((chemin) => join(dossierSrc, chemin))
}

// La directive seule sur sa ligne, où qu'elle soit dans le fichier : en tête ou dans le corps d'une fonction.
const directiveUseServer = /^\s*['"]use server['"];?\s*$/m
const fichiersAvecUseServer = fichiersSources().filter((fichier) => directiveUseServer.test(readFileSync(fichier, 'utf8')))

function nomsDesParametres(fonction: (...args: ReadonlyArray<never>) => unknown): ReadonlyArray<string> {
  const listeDesParametres = /\(([^)]*)\)/.exec(fonction.toString())?.[1] ?? ''

  return listeDesParametres
    .split(',')
    .map((parametre) => parametre.replace(/=[\s\S]*$/, '').trim())
    .filter((parametre) => parametre !== '')
}

async function decouvrirLesActions(): Promise<ReadonlyArray<Action>> {
  const actions: Array<Action> = []

  for (const fichier of fichiersAvecUseServer) {
    const moduleActions = (await import(fichier)) as Record<string, unknown>

    for (const [nom, valeur] of Object.entries(moduleActions)) {
      if (typeof valeur === 'function') {
        const appeler = valeur as Action['appeler']
        actions.push({ appeler, fichier: relative(dossierSrc, fichier), nom, parametres: nomsDesParametres(appeler) })
      }
    }
  }

  return actions
}

function prendUnEtablissement(action: Action): boolean {
  return action.parametres.some((parametre) => parametreDEtablissement.test(parametre))
}

// Chaque paramètre d'établissement reçoit valeurEtablissement, tous les autres une valeur distincte : un contrôle
// branché sur le mauvais argument ne peut pas passer par hasard.
function argumentsPour(action: Action, valeurEtablissement: string): ReadonlyArray<string> {
  return action.parametres.map((parametre, index) => (parametreDEtablissement.test(parametre) ? valeurEtablissement : `valeur-${index}`))
}

async function isRefusee(action: Action, args: ReadonlyArray<string>): Promise<boolean> {
  try {
    await action.appeler(...args)

    return false
  } catch (error) {
    return error instanceof AccesRefuseError
  }
}

async function actionsQui(
  attendu: 'acceptent' | 'refusent',
  actions: ReadonlyArray<Action>,
  args: (action: Action) => ReadonlyArray<string>,
): Promise<ReadonlyArray<string>> {
  const fautives: Array<string> = []

  for (const action of actions) {
    const refusee = await isRefusee(action, args(action))

    if (refusee === (attendu === 'refusent')) {
      fautives.push(`${action.fichier} › ${action.nom}(${args(action).join(', ')})`)
    }
  }

  return fautives
}

function sessionDUnUtilisateur(): void {
  vi.mocked(getServerSession).mockResolvedValue({
    expires: '2999-01-01',
    user: { profile_atih: { entite: { finess: '00000001K', libelle: 'Hopital de Paris' }, niveau: 'ETABLISSEMENT' } },
  })
}

function sessionDUnAdmin(): void {
  vi.mocked(getServerSession).mockResolvedValue({
    expires: '2999-01-01',
    user: { profile_atih: { entite: { libelle: 'ATIH' }, niveau: 'NATIONAL' } },
  })
}

describe('server actions', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', () => {
      throw new Error('Appel à NumEcoEval sans contrôle d’accès préalable')
    })
  })

  it('sont toutes déclarées dans un fichier dont "use server" est la première instruction', () => {
    // Une action déclarée en ligne dans un composant serveur échapperait à ce test : on l'interdit.
    const fichiersFautifs = fichiersAvecUseServer
      .filter((fichier) => !commenceParUseServer(readFileSync(fichier, 'utf8')))
      .map((fichier) => relative(dossierSrc, fichier))

    expect(fichiersFautifs).toStrictEqual([])
  })

  it('sont découvertes par ce test, avec leurs paramètres', async () => {
    const actions = await decouvrirLesActions()

    expect(actions.length).toBeGreaterThan(0)
    expect(actions.filter((action) => action.parametres.length === 0).map((action) => action.nom)).toStrictEqual([])
  })

  it('refusent toutes un visiteur non connecté', async () => {
    // GIVEN
    vi.mocked(getServerSession).mockResolvedValue(null)
    const actions = await decouvrirLesActions()

    // WHEN
    const fautives = await actionsQui('acceptent', actions, (action) => argumentsPour(action, etablissementDeLUtilisateur))

    // THEN
    expect(fautives).toStrictEqual([])
  })

  it('refusent un utilisateur qui vise un autre établissement que le sien', async () => {
    // GIVEN
    sessionDUnUtilisateur()
    const actions = (await decouvrirLesActions()).filter(prendUnEtablissement)

    // WHEN
    const fautives = await actionsQui('acceptent', actions, (action) => argumentsPour(action, autreEtablissement))

    // THEN
    expect(fautives).toStrictEqual([])
  })

  it('laissent passer le contrôle à un utilisateur qui vise son propre établissement', async () => {
    // GIVEN
    sessionDUnUtilisateur()
    const actions = (await decouvrirLesActions()).filter(prendUnEtablissement)

    // WHEN
    const fautives = await actionsQui('refusent', actions, (action) => argumentsPour(action, etablissementDeLUtilisateur))

    // THEN
    expect(fautives).toStrictEqual([])
  })

  it('laissent passer le contrôle à un admin qui vise un établissement autre que le sien', async () => {
    // GIVEN
    sessionDUnAdmin()
    const actions = (await decouvrirLesActions()).filter(prendUnEtablissement)

    // WHEN
    const fautives = await actionsQui('refusent', actions, (action) => argumentsPour(action, autreEtablissement))

    // THEN
    expect(fautives).toStrictEqual([])
  })

  it('laissent passer le contrôle à un admin quand elles ne visent aucun établissement', async () => {
    // GIVEN
    sessionDUnAdmin()
    const actions = (await decouvrirLesActions()).filter((action) => !prendUnEtablissement(action))

    // WHEN
    const fautives = await actionsQui('refusent', actions, (action) => argumentsPour(action, etablissementDeLUtilisateur))

    // THEN
    expect(fautives).toStrictEqual([])
  })

  it('sont réservées aux admins quand elles ne visent aucun établissement, sauf exception déclarée', async () => {
    // GIVEN
    sessionDUnUtilisateur()
    const actions = (await decouvrirLesActions()).filter((action) => !prendUnEtablissement(action) && !actionsOuvertesATousLesConnectes.has(action.nom))

    // WHEN
    const fautives = await actionsQui('acceptent', actions, (action) => argumentsPour(action, etablissementDeLUtilisateur))

    // THEN
    expect(fautives).toStrictEqual([])
  })
})
