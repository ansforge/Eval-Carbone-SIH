import { stubFetch } from '../testShared'
import prisma from './database'
import { modifierUnReferentielRepository } from './referentielsRepository'

vi.mock('./database', async () => ({ default: (await import('../testShared')).fauxPrisma() }))

// The client fauxPrisma hands to $transaction callbacks: a write expected inside a transaction is asserted here, never on `prisma`
const { transaction } = prisma as unknown as { transaction: typeof prisma }

function formulaire(nomFichier: string, contenu: string): FormData {
  const formData = new FormData()
  formData.append('fichierReferentiel', new File([contenu], nomFichier, { type: 'text/csv' }))

  return formData
}

describe('referentielsRepository', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('REFERENTIELS_URL', 'http://referentiels.test')
  })

  describe('quand le fichier est la correspondance type d’équipement', () => {
    it('alors l’ancienne correspondance est remplacée en base dans une transaction, sans appel à NumEcoEval', async () => {
      // GIVEN
      const fetchMock = stubFetch()

      // WHEN
      await modifierUnReferentielRepository(formulaire('correspondanceTypeEquipement.csv', 'type;modele\r\nEcran;Ecran 24\r\n\r\nLaptop;Laptop 13\n'))

      // THEN
      expect(prisma.$transaction).toHaveBeenCalledOnce()
      expect(transaction.correspondanceTypeEquipementModeleModel.deleteMany).toHaveBeenCalledWith({})
      expect(transaction.correspondanceTypeEquipementModeleModel.createMany).toHaveBeenCalledWith({
        data: [
          { modeleId: 'Ecran 24', typeEquipementId: 'Ecran' },
          { modeleId: 'Laptop 13', typeEquipementId: 'Laptop' },
        ],
      })
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('alors un fichier sans ligne de données ne vide pas la correspondance existante', async () => {
      // WHEN
      await modifierUnReferentielRepository(formulaire('correspondanceTypeEquipement.csv', 'type;modele\n'))

      // THEN
      expect(transaction.correspondanceTypeEquipementModeleModel.deleteMany).not.toHaveBeenCalled()
      expect(transaction.correspondanceTypeEquipementModeleModel.createMany).not.toHaveBeenCalled()
    })

    it('alors si l’insertion échoue l’erreur remonte et la suppression est annulée avec elle', async () => {
      // GIVEN
      vi.mocked(transaction.correspondanceTypeEquipementModeleModel.createMany).mockRejectedValueOnce(new Error('clé étrangère'))

      // WHEN
      const modification = modifierUnReferentielRepository(formulaire('correspondanceTypeEquipement.csv', 'type;modele\nEcran;Inconnu\n'))

      // THEN
      await expect(modification).rejects.toThrow('clé étrangère')
      // The delete ran on the transaction client, so the database rolls it back with the failed insert
      expect(transaction.correspondanceTypeEquipementModeleModel.deleteMany).toHaveBeenCalledWith({})
      expect(prisma.correspondanceTypeEquipementModeleModel.deleteMany).not.toHaveBeenCalled()
    })
  })

  describe('quand le fichier est un autre référentiel', () => {
    it('alors il est envoyé au référentiel NumEcoEval du même nom', async () => {
      // GIVEN
      const fetchMock = stubFetch(new Response())

      // WHEN
      await modifierUnReferentielRepository(formulaire('hypotheses.csv', 'cle;source;valeur\nPUEParDefaut;SSG;1.75'))

      // THEN
      const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit]
      expect(url.toString()).toBe('http://referentiels.test/referentiel/hypotheses/csv')
      expect(((init.body as FormData).get('file') as File).name).toBe('hypotheses.csv')
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })

    it('alors une réponse 415 remonte avec son détail', async () => {
      // GIVEN
      stubFetch(Response.json({ detail: 'Content type not supported' }, { status: 415 }))

      // WHEN
      const modification = modifierUnReferentielRepository(formulaire('hypotheses.csv', ''))

      // THEN
      await expect(modification).rejects.toThrow('Status: 415, Status text: Content type not supported')
    })

    it('alors une autre erreur remonte avec son message', async () => {
      // GIVEN
      stubFetch(Response.json({ message: 'Colonne manquante' }, { status: 400 }))

      // WHEN
      const modification = modifierUnReferentielRepository(formulaire('hypotheses.csv', ''))

      // THEN
      await expect(modification).rejects.toThrow('Status: 400, Status text: Colonne manquante')
    })
  })
})
