import { FrozenDate, nomEtablissementFake, stubFetch } from '../testShared'
import prisma from './database'
import { calculerEmpreinteRepository, enregistrerLesModelesRepository, Modele } from './modelesRepository'

vi.mock('./database', async () => ({ default: (await import('../testShared')).fauxPrisma() }))

// The client fauxPrisma hands to $transaction callbacks: a write expected inside a transaction is asserted here, never on `prisma`
const { transaction } = prisma as unknown as { transaction: typeof prisma }

// Réponses relevées sur un NumEcoEval 2.2.1 réel (POST /entrees/csv), avec un CSV construit comme le fait ce repository.
describe('enregistrer les modèles dans NumEcoEval', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('EXPOSITION_DONNEES_ENTREES_URL', 'http://numecoeval')
  })

  it('quand NumEcoEval importe toutes les lignes sans erreur alors l’enregistrement réussit', async () => {
    // GIVEN
    repondre(200, [{ avertissements: [], erreurs: [], fichier: 'EquipementPhysique.csv', nbrLignesImportees: 2 }])

    // WHEN
    const enregistrement = enregistrer(deuxModeles)

    // THEN
    await expect(enregistrement).resolves.toBeUndefined()
  })

  it('quand NumEcoEval ne renvoie que des avertissements alors l’enregistrement réussit', async () => {
    // GIVEN
    repondre(200, [
      {
        avertissements: ['L’impact de l’item de référence x ne pourra pas être calculé'],
        erreurs: [],
        fichier: 'EquipementPhysique.csv',
        nbrLignesImportees: 2,
      },
    ])

    // WHEN
    const enregistrement = enregistrer(deuxModeles)

    // THEN
    await expect(enregistrement).resolves.toBeUndefined()
  })

  it('quand NumEcoEval saute une ligne au type inconnu tout en répondant 200 alors l’enregistrement échoue', async () => {
    // GIVEN
    const erreur = 'Le type d’item Type inexistant correspondant à l’item null n’existe pas dans la table des références ref_type_item'
    repondre(200, [{ avertissements: [], erreurs: [erreur], fichier: 'EquipementPhysique.csv', nbrLignesImportees: 1 }])

    // WHEN
    const enregistrement = enregistrer(deuxModeles)

    // THEN
    await expect(enregistrement).rejects.toThrow(`NumEcoEval a importé 1 équipement(s) sur 2 : ${erreur}`)
  })

  it('quand NumEcoEval enregistre une ligne qu’il déclare en erreur alors l’enregistrement échoue', async () => {
    // GIVEN
    const erreur = 'La durée d’usage interne de l’équipement null est négative ou nulle donc invalide'
    repondre(200, [{ avertissements: [], erreurs: [erreur], fichier: 'EquipementPhysique.csv', nbrLignesImportees: 2 }])

    // WHEN
    const enregistrement = enregistrer(deuxModeles)

    // THEN
    await expect(enregistrement).rejects.toThrow(`NumEcoEval a importé 2 équipement(s) sur 2 : ${erreur}`)
  })

  it('quand NumEcoEval n’arrive pas à lire le fichier tout en répondant 200 alors l’enregistrement échoue', async () => {
    // GIVEN
    const erreur = 'Le fichier CSV des équipements physiques n’est pas lisible par le système.'
    repondre(200, [{ avertissements: null, erreurs: [erreur], fichier: null, nbrLignesImportees: 0 }])

    // WHEN
    const enregistrement = enregistrer(deuxModeles)

    // THEN
    await expect(enregistrement).rejects.toThrow(`NumEcoEval a importé 0 équipement(s) sur 2 : ${erreur}`)
  })

  it('quand NumEcoEval importe moins de lignes que de modèles sans signaler d’erreur alors l’enregistrement échoue', async () => {
    // GIVEN
    repondre(200, [{ avertissements: [], erreurs: [], fichier: 'EquipementPhysique.csv', nbrLignesImportees: 1 }])

    // WHEN
    const enregistrement = enregistrer(deuxModeles)

    // THEN
    await expect(enregistrement).rejects.toThrow('NumEcoEval a importé 1 équipement(s) sur 2 : ')
  })

  it('quand NumEcoEval refuse la requête alors l’erreur reprend le détail de son ProblemDetail', async () => {
    // GIVEN
    repondre(400, {
      detail: 'La date du lot doit avoir le format yyyy-MM-dd',
      instance: '/entrees/csv',
      status: 400,
      title: 'Bad Request',
      type: 'about:blank',
    })

    // WHEN
    const enregistrement = enregistrer(deuxModeles)

    // THEN
    await expect(enregistrement).rejects.toThrow('Status: 400, Status text: La date du lot doit avoir le format yyyy-MM-dd')
  })

  it('quand NumEcoEval plante alors l’erreur reprend le message de son ErreurRest', async () => {
    // GIVEN
    repondre(500, { code: '500', message: 'Erreur interne de traitement lors du traitement de la requête', status: 500, timestamp: '2026-12-08T10:00:00Z' })

    // WHEN
    const enregistrement = enregistrer(deuxModeles)

    // THEN
    await expect(enregistrement).rejects.toThrow('Status: 500, Status text: Erreur interne de traitement lors du traitement de la requête')
  })

  it('quand j’enregistre des modèles alors le CSV envoyé à NumEcoEval porte une ligne par modèle', async () => {
    // GIVEN
    vi.stubGlobal('Date', FrozenDate)
    const fetchMock = stubFetch(Response.json([{ avertissements: [], erreurs: [], fichier: 'EquipementPhysique.csv', nbrLignesImportees: 2 }]))

    // WHEN
    await enregistrerLesModelesRepository(new Date(), nomEtablissementFake, 'mon inventaire', [
      { dureeDeVie: 5, heureUtilisation: 12, modele: 'Ecran 24 pouces', quantite: 3, type: 'Ecran' },
      { dureeDeVie: 1, heureUtilisation: 24, modele: 'Laptop', quantite: 1, type: 'Ordinateur portable' },
    ])

    // THEN
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit]
    expect(url.toString()).toBe('http://numecoeval/entrees/csv?nomLot=mon+inventaire&nomOrganisation=Hopital+de+Paris&dateLot=1996-04-15')
    expect(init.method).toBe('POST')

    const csv = await ((init.body as FormData).get('csvEquipementPhysique') as File).text()
    expect(csv.split('\n')).toStrictEqual([
      'nomEquipementPhysique;modele;quantite;nomCourtDatacenter;dateAchat;dateRetrait;dureeUsageInterne;type;statut;paysDUtilisation;consoElecAnnuelle;utilisateur;nomSourceDonnee;nomEntite;nbCoeur;modeUtilisation;tauxUtilisation',
      ';Ecran 24 pouces;3;;1991-04-15;1996-04-15;5;Ecran;;France;;;;;;;0.5',
      ';Laptop;1;;1995-04-15;1996-04-15;1;Ordinateur portable;;France;;;;;;;1',
    ])
  })
})

describe('lancer le calcul NumEcoEval', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('EXPOSITION_DONNEES_ENTREES_URL', 'http://numecoeval')
  })

  it('quand le calcul réussit alors l’inventaire passe à TRAITE', async () => {
    // GIVEN
    const fetchMock = stubFetch(new Response())

    // WHEN
    await calculerEmpreinteRepository(nomEtablissementFake, 'mon inventaire')

    // THEN
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit]
    expect(url.toString()).toBe('http://numecoeval/entrees/calculs/soumission?mode=SYNC&nomOrganisation=Hopital+de+Paris')
    expect(init.body).toBe(JSON.stringify({ nomLot: 'mon inventaire' }))

    expect(prisma.$transaction).toHaveBeenCalledOnce()
    expect(transaction.inventaireModel.updateMany).toHaveBeenCalledWith({
      data: { statut: 'TRAITE' },
      where: { nomEtablissement: nomEtablissementFake, nomInventaire: 'mon inventaire' },
    })
  })

  it('quand NumEcoEval refuse la requête alors l’erreur reprend le détail de son ProblemDetail et l’inventaire ne passe pas à TRAITE', async () => {
    // GIVEN
    stubFetch(Response.json({ detail: 'Content type not supported', status: 415, title: 'Unsupported Media Type' }, { status: 415 }))

    // WHEN
    const calcul = calculerEmpreinteRepository(nomEtablissementFake, 'mon inventaire')

    // THEN
    await expect(calcul).rejects.toThrow('Status: 415, Status text: Content type not supported')
    expect(transaction.inventaireModel.updateMany).not.toHaveBeenCalled()
  })

  it('quand NumEcoEval plante alors l’erreur reprend le message de son ErreurRest et l’inventaire ne passe pas à TRAITE', async () => {
    // GIVEN
    stubFetch(Response.json({ code: '500', message: 'Erreur interne', status: 500 }, { status: 500 }))

    // WHEN
    const calcul = calculerEmpreinteRepository(nomEtablissementFake, 'mon inventaire')

    // THEN
    await expect(calcul).rejects.toThrow('Status: 500, Status text: Erreur interne')
    expect(transaction.inventaireModel.updateMany).not.toHaveBeenCalled()
  })
})

const deuxModeles: ReadonlyArray<Modele> = [
  { dureeDeVie: 5, heureUtilisation: 8, modele: 'ordinateur-portable-1', quantite: 3, type: 'Ordinateur portable' },
  { dureeDeVie: 6, heureUtilisation: 8, modele: 'ordinateur-fixe-1', quantite: 1, type: 'Ordinateur fixe sans ecran' },
]

async function enregistrer(modeles: ReadonlyArray<Modele>): Promise<void> {
  await enregistrerLesModelesRepository(new Date('2026-12-08'), 'Centre hospitalier', 'Inventaire', modeles)
}

function repondre(status: number, corps: unknown): void {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(corps), { status })))
}
