import { Mock } from 'vitest'

import { FrozenDate, inventaireModelFactory, modeleModelFactory, nomEtablissementFake, stubFetch } from '../testShared'
import prisma from './database'
import {
  creerUnInventaireRepository,
  dupliquerUnInventaireRepository,
  enregistrerUnInventaireNonCalculeRepository,
  isLeNomInventaireUtiliseRepository,
  modifierLeNomInventaireRepository,
  recupererLeStatutInventaireRepository,
  recupererLesInventairesPaginesRepository,
  recupererLesInventairesRepository,
  supprimerUnInventaireRepository,
} from './inventairesRepository'

vi.mock('./database', async () => ({ default: (await import('../testShared')).fauxPrisma() }))

// The client fauxPrisma hands to $transaction callbacks: a write expected inside a transaction is asserted here, never on `prisma`
const { transaction } = prisma as unknown as { transaction: typeof prisma }

const urlNumEcoEval = 'http://numecoeval.test'
const nomEtablissement = nomEtablissementFake
const nomInventaire = 'mon inventaire'
const inventaire = { nomEtablissement, nomInventaire }
const nomImport = 'import-00000000-0000-4000-8000-000000000000'
const modeles = [{ dureeDeVie: 5, heureUtilisation: 12, modele: 'Laptop', quantite: 2, type: 'Ordinateur portable' }]

type Requete = Readonly<{ where: Readonly<{ nomInventaire: string }> }>

function urlsAppelees(fetchMock: Mock<typeof fetch>): ReadonlyArray<string> {
  return fetchMock.mock.calls.map(([url]) => new URL(url as URL).pathname)
}

function rapportImport(nbrLignesImportees: number): Response {
  return Response.json([{ avertissements: [], erreurs: [], fichier: 'EquipementPhysique.csv', nbrLignesImportees }])
}

describe('inventairesRepository', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('EXPOSITION_DONNEES_ENTREES_URL', urlNumEcoEval)
    vi.spyOn(crypto, 'randomUUID').mockReturnValue(nomImport.replace('import-', ''))
    vi.mocked(prisma.inventaireModel.findFirst).mockResolvedValue({ dateInventaire: new Date('2024-01-31') } as never)
    // Chaque requête renvoie une étiquette qui la décrit, pour vérifier le contenu et l’ordre de chaque transaction.
    vi.mocked(prisma.inventaireModel.deleteMany).mockImplementation((({ where }: Requete) => `supprimer inventaire ${where.nomInventaire}`) as never)
    vi.mocked(prisma.modeleModel.deleteMany).mockImplementation((({ where }: Requete) => `supprimer modèles ${where.nomInventaire}`) as never)
    vi.mocked(prisma.indicateurImpactEquipementModel.deleteMany).mockImplementation(
      (({ where }: Requete) => `supprimer indicateurs ${where.nomInventaire}`) as never,
    )
    vi.mocked(prisma.inventaireModel.updateMany).mockImplementation((({ where }: Requete) => `renommer inventaire ${where.nomInventaire}`) as never)
    vi.mocked(prisma.modeleModel.updateMany).mockImplementation((({ where }: Requete) => `renommer modèles ${where.nomInventaire}`) as never)
  })

  describe('enregistrer un inventaire', () => {
    it('quand NumEcoEval refuse le nouvel inventaire alors l’inventaire réel est intact et le lot temporaire est supprimé', async () => {
      // GIVEN
      stubFetch(Response.json({ message: 'refusé' }, { status: 400 }))

      // WHEN
      const enregistrer = enregistrerUnInventaireNonCalculeRepository(nomEtablissement, nomInventaire, modeles)

      // THEN
      await expect(enregistrer).rejects.toThrow('Status: 400, Status text: refusé')
      expect(prisma.$transaction).toHaveBeenCalledExactlyOnceWith([
        `supprimer inventaire ${nomImport}`,
        `supprimer modèles ${nomImport}`,
        `supprimer indicateurs ${nomImport}`,
      ])
    })

    it('quand NumEcoEval répond 200 mais rejette des lignes alors l’inventaire réel est intact et ce qu’il a enregistré est supprimé', async () => {
      // GIVEN
      const erreur = 'Le type d’item Ordinateur portable correspondant à l’item null n’existe pas dans la table des références ref_type_item'
      stubFetch(Response.json([{ avertissements: [], erreurs: [erreur], fichier: 'EquipementPhysique.csv', nbrLignesImportees: 0 }]))

      // WHEN
      const enregistrer = enregistrerUnInventaireNonCalculeRepository(nomEtablissement, nomInventaire, modeles)

      // THEN
      await expect(enregistrer).rejects.toThrow(`NumEcoEval a importé 0 équipement(s) sur 1 : ${erreur}`)
      expect(prisma.$transaction).toHaveBeenCalledExactlyOnceWith([
        `supprimer inventaire ${nomImport}`,
        `supprimer modèles ${nomImport}`,
        `supprimer indicateurs ${nomImport}`,
      ])
    })

    it('quand le nettoyage du lot temporaire échoue aussi alors c’est l’erreur de NumEcoEval qui remonte', async () => {
      // GIVEN
      stubFetch(Response.json({ message: 'refusé' }, { status: 400 }))
      vi.mocked(prisma.$transaction).mockRejectedValueOnce(new Error('base injoignable'))

      // WHEN
      const enregistrer = enregistrerUnInventaireNonCalculeRepository(nomEtablissement, nomInventaire, modeles)

      // THEN
      await expect(enregistrer).rejects.toThrow('Status: 400, Status text: refusé')
    })

    it('quand NumEcoEval accepte le nouvel inventaire alors l’ancien est supprimé puis le lot temporaire prend son nom, en une seule transaction', async () => {
      // GIVEN
      const fetchMock = stubFetch(rapportImport(modeles.length))

      // WHEN
      await enregistrerUnInventaireNonCalculeRepository(nomEtablissement, nomInventaire, modeles)

      // THEN
      const urlImport = new URL(fetchMock.mock.calls[0][0] as URL)
      expect(urlImport.searchParams.get('nomLot')).toBe(nomImport)
      expect(urlImport.searchParams.get('dateLot')).toBe('2024-01-31')
      expect(fetchMock.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(prisma.$transaction).mock.invocationCallOrder[0])
      expect(prisma.inventaireModel.updateMany).toHaveBeenCalledWith({ data: { nomInventaire }, where: { nomEtablissement, nomInventaire: nomImport } })
      expect(prisma.modeleModel.updateMany).toHaveBeenCalledWith({ data: { nomInventaire }, where: { nomEtablissement, nomInventaire: nomImport } })
      expect(prisma.$transaction).toHaveBeenCalledExactlyOnceWith([
        `supprimer inventaire ${nomInventaire}`,
        `supprimer modèles ${nomInventaire}`,
        `supprimer indicateurs ${nomInventaire}`,
        `renommer inventaire ${nomImport}`,
        `renommer modèles ${nomImport}`,
      ])
    })

    it('quand j’enregistre un inventaire non calculé alors il est envoyé à NumEcoEval sans être calculé', async () => {
      // GIVEN
      const fetchMock = stubFetch(rapportImport(modeles.length))

      // WHEN
      await enregistrerUnInventaireNonCalculeRepository(nomEtablissement, nomInventaire, modeles)

      // THEN
      expect(urlsAppelees(fetchMock)).toStrictEqual(['/entrees/csv'])
      expect(transaction.inventaireModel.updateMany).not.toHaveBeenCalled()
    })
  })

  describe('créer un inventaire', () => {
    it('quand je crée un inventaire alors il est importé à sa date d’origine, prend son nom, puis est calculé', async () => {
      // GIVEN
      vi.mocked(prisma.inventaireModel.findFirst).mockResolvedValueOnce(inventaireModelFactory({ dateInventaire: new Date('2024-01-02') }))
      const fetchMock = stubFetch(rapportImport(modeles.length), new Response())

      // WHEN
      await creerUnInventaireRepository(nomEtablissement, nomInventaire, modeles)

      // THEN
      expect(urlsAppelees(fetchMock)).toStrictEqual(['/entrees/csv', '/entrees/calculs/soumission'])
      expect(new URL(fetchMock.mock.calls[0][0] as URL).searchParams.get('dateLot')).toBe('2024-01-02')
      expect(fetchMock.mock.calls[1][1]?.body).toBe(JSON.stringify({ nomLot: nomInventaire }))
      expect(vi.mocked(prisma.$transaction).mock.invocationCallOrder[0]).toBeLessThan(fetchMock.mock.invocationCallOrder[1])
      // Le statut appartient à NumEcoEval : seul le renommage du lot temporaire écrit dans en_donnees_entrees
      expect(prisma.inventaireModel.updateMany).toHaveBeenCalledOnce()
      expect(transaction.inventaireModel.updateMany).not.toHaveBeenCalled()
    })

    it('quand l’envoi du CSV échoue alors le calcul n’est pas lancé et l’erreur remonte', async () => {
      // GIVEN
      const fetchMock = stubFetch(Response.json({ message: 'CSV invalide' }, { status: 400 }))

      // WHEN
      const creation = creerUnInventaireRepository(nomEtablissement, nomInventaire, modeles)

      // THEN
      await expect(creation).rejects.toThrow('Status: 400, Status text: CSV invalide')
      expect(urlsAppelees(fetchMock)).toStrictEqual(['/entrees/csv'])
      expect(transaction.inventaireModel.updateMany).not.toHaveBeenCalled()
    })
  })

  describe('dupliquer un inventaire', () => {
    it('quand je duplique un inventaire calculé alors la copie est envoyée avec les mêmes modèles puis calculée', async () => {
      // GIVEN
      vi.mocked(prisma.modeleModel.findMany).mockResolvedValueOnce([
        modeleModelFactory({ dateAchat: new Date('1991-01-01'), nom: 'Laptop', quantite: 2, tauxUtilisation: 0.5, type: 'Ordinateur portable' }),
      ])
      // FrozenDate ignores its arguments: freeze time only once the purchase date above is built
      vi.stubGlobal('Date', FrozenDate)
      const fetchMock = stubFetch(Response.json({ statut: 'TERMINE' }), rapportImport(1), new Response())

      // WHEN
      await dupliquerUnInventaireRepository(nomEtablissement, nomInventaire, 'ma copie')

      // THEN
      expect(prisma.modeleModel.findMany).toHaveBeenCalledWith({ where: inventaire })
      expect(urlsAppelees(fetchMock)).toStrictEqual(['/entrees/calculs/statut', '/entrees/csv', '/entrees/calculs/soumission'])
      expect(fetchMock.mock.calls[2][1]?.body).toBe(JSON.stringify({ nomLot: 'ma copie' }))

      const csv = (fetchMock.mock.calls[1][1]?.body as FormData).get('csvEquipementPhysique') as File
      expect((await csv.text()).split('\n')[1]).toBe(';Laptop;2;;1991-04-15;1996-04-15;5;Ordinateur portable;;France;;;;;;;0.5')
    })

    it('quand je duplique un inventaire en attente alors la copie n’est pas calculée', async () => {
      // GIVEN
      vi.mocked(prisma.modeleModel.findMany).mockResolvedValueOnce([modeleModelFactory()])
      const fetchMock = stubFetch(Response.json({ statut: 'EN_COURS' }), rapportImport(1))

      // WHEN
      await dupliquerUnInventaireRepository(nomEtablissement, nomInventaire, 'ma copie')

      // THEN
      expect(urlsAppelees(fetchMock)).toStrictEqual(['/entrees/calculs/statut', '/entrees/csv'])
    })
  })

  describe('supprimer un inventaire', () => {
    it('quand je supprime un inventaire alors ses trois tables sont vidées en une seule transaction', async () => {
      // WHEN
      await supprimerUnInventaireRepository(nomEtablissement, nomInventaire)

      // THEN
      const where = { where: inventaire }
      expect(prisma.inventaireModel.deleteMany).toHaveBeenCalledWith(where)
      expect(prisma.modeleModel.deleteMany).toHaveBeenCalledWith(where)
      expect(prisma.indicateurImpactEquipementModel.deleteMany).toHaveBeenCalledWith(where)
      expect(prisma.$transaction).toHaveBeenCalledExactlyOnceWith([
        `supprimer inventaire ${nomInventaire}`,
        `supprimer modèles ${nomInventaire}`,
        `supprimer indicateurs ${nomInventaire}`,
      ])
    })
  })

  describe('renommer un inventaire', () => {
    it('quand je renomme un inventaire alors l’inventaire, ses modèles et ses indicateurs sont renommés dans une transaction', async () => {
      // WHEN
      await modifierLeNomInventaireRepository(nomEtablissement, nomInventaire, 'nouveau nom')

      // THEN
      expect(prisma.$transaction).toHaveBeenCalledOnce()
      for (const table of [transaction.inventaireModel, transaction.modeleModel, transaction.indicateurImpactEquipementModel]) {
        expect(table.updateMany).toHaveBeenCalledWith({ data: { nomInventaire: 'nouveau nom' }, where: inventaire })
      }
    })

    it('quand un renommage échoue alors l’erreur remonte et les tables suivantes ne sont pas touchées', async () => {
      // GIVEN
      vi.mocked(transaction.modeleModel.updateMany).mockRejectedValueOnce(new Error('contrainte violée'))

      // WHEN
      const renommage = modifierLeNomInventaireRepository(nomEtablissement, nomInventaire, 'nouveau nom')

      // THEN
      await expect(renommage).rejects.toThrow('contrainte violée')
      expect(transaction.indicateurImpactEquipementModel.updateMany).not.toHaveBeenCalled()
    })
  })

  describe('vérifier qu’un nom d’inventaire est libre', () => {
    it('quand un inventaire porte déjà ce nom, tous établissements confondus, alors le nom est utilisé', async () => {
      // GIVEN
      vi.mocked(prisma.inventaireModel.count).mockResolvedValueOnce(1)

      // WHEN
      const isUtilise = await isLeNomInventaireUtiliseRepository('mon inventaire')

      // THEN
      expect(isUtilise).toBe(true)
      expect(prisma.inventaireModel.count).toHaveBeenCalledWith({ where: { nomInventaire: 'mon inventaire' } })
    })

    it('quand aucun inventaire ne porte ce nom alors le nom est libre', async () => {
      // GIVEN
      vi.mocked(prisma.inventaireModel.count).mockResolvedValueOnce(0)

      // WHEN
      const isUtilise = await isLeNomInventaireUtiliseRepository('mon inventaire')

      // THEN
      expect(isUtilise).toBe(false)
    })
  })

  describe('paginer les inventaires', () => {
    it('quand je demande la troisième page alors les deux premières sont sautées', async () => {
      // GIVEN
      vi.mocked(prisma.inventaireModel.findMany).mockResolvedValueOnce([])

      // WHEN
      await recupererLesInventairesPaginesRepository(2)

      // THEN
      expect(prisma.inventaireModel.findMany).toHaveBeenCalledWith({ orderBy: { dateInventaire: 'desc' }, skip: 30, take: 15 })
    })
  })

  describe('statut d’un inventaire', () => {
    it.each([
      ['TERMINE', 'TRAITE'],
      ['EN_COURS', 'EN_ATTENTE'],
    ])('quand NumEcoEval répond %s alors l’inventaire est %s', async (statutNumEcoEval, statut) => {
      // GIVEN
      const fetchMock = stubFetch(Response.json({ etat: '100%', statut: statutNumEcoEval }))

      // WHEN
      const resultat = await recupererLeStatutInventaireRepository(nomEtablissement, nomInventaire)

      // THEN
      expect(resultat).toBe(statut)
      expect((fetchMock.mock.calls[0][0] as URL).toString()).toBe(
        'http://numecoeval.test/entrees/calculs/statut?nomLot=mon+inventaire&nomOrganisation=Hopital+de+Paris',
      )
      expect(fetchMock.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal)
    })

    it('quand l’inventaire n’a aucun équipement alors NumEcoEval répond 404 et l’inventaire est en attente', async () => {
      // GIVEN
      stubFetch(Response.json({ code: '404' }, { status: 404 }))

      // WHEN
      const resultat = await recupererLeStatutInventaireRepository(nomEtablissement, nomInventaire)

      // THEN
      expect(resultat).toBe('EN_ATTENTE')
    })

    it('quand NumEcoEval plante alors l’erreur remonte', async () => {
      // GIVEN
      stubFetch(Response.json({ message: 'Erreur interne' }, { status: 500 }))

      // WHEN
      const statut = recupererLeStatutInventaireRepository(nomEtablissement, nomInventaire)

      // THEN
      await expect(statut).rejects.toThrow('Status: 500, Status text: Erreur interne')
    })

    it('quand je liste les inventaires alors chacun porte le statut que NumEcoEval lui donne', async () => {
      // GIVEN
      vi.mocked(prisma.inventaireModel.findMany).mockResolvedValueOnce([
        inventaireModelFactory({ nomInventaire: 'calculé' }),
        inventaireModelFactory({ nomInventaire: 'en attente' }),
      ])
      stubFetch(Response.json({ statut: 'TERMINE' }), Response.json({ statut: 'EN_COURS' }))

      // WHEN
      const inventaires = await recupererLesInventairesRepository(nomEtablissement)

      // THEN
      expect(inventaires.map(({ nomInventaire, statut }) => [nomInventaire, statut])).toStrictEqual([
        ['calculé', 'TRAITE'],
        ['en attente', 'EN_ATTENTE'],
      ])
    })
  })
})
