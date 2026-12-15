import { stubFetch } from '../testShared'
import prisma from './database'
import { recupererLesReferentielsTypesEquipementsRepository } from './typesEquipementsRepository'

vi.mock('./database', async () => ({ default: (await import('../testShared')).fauxPrisma() }))

describe('référentiel des types d’équipements', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('REFERENTIELS_URL', 'http://numecoeval.test')
  })

  it('quand NumEcoEval renvoie les types alors seuls ceux du référentiel commun sont gardés, avec leurs modèles', async () => {
    // GIVEN
    const fetchMock = stubFetch(
      Response.json([
        { dureeVieDefaut: 5, nomOrganisation: '', type: 'Ordinateur portable' },
        { dureeVieDefaut: 7, nomOrganisation: '', type: 'Écran' },
        { dureeVieDefaut: 3, nomOrganisation: 'Hopital de Paris', type: 'Ordinateur portable' },
      ]),
    )
    vi.mocked(prisma.correspondanceTypeEquipementModeleModel.findMany).mockResolvedValueOnce([
      { relationModeles: { nom: 'Laptop 13 pouces' }, typeEquipementId: 'Ordinateur portable' },
      { relationModeles: { nom: 'Laptop 15 pouces' }, typeEquipementId: 'Ordinateur portable' },
    ] as never)

    // WHEN
    const types = await recupererLesReferentielsTypesEquipementsRepository()

    // THEN
    expect(fetchMock.mock.calls[0][0]).toBe('http://numecoeval.test/referentiel/typesItem')
    expect(fetchMock.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal)
    expect(types).toStrictEqual([
      {
        dureeDeVie: 5,
        modeles: [{ relationModeles: { nom: 'Laptop 13 pouces' } }, { relationModeles: { nom: 'Laptop 15 pouces' } }],
        type: 'Ordinateur portable',
      },
      { dureeDeVie: 7, modeles: [], type: 'Écran' },
    ])
  })

  it('quand NumEcoEval plante alors l’erreur remonte', async () => {
    // GIVEN
    stubFetch(Response.json({ message: 'Erreur interne' }, { status: 500 }))
    vi.mocked(prisma.correspondanceTypeEquipementModeleModel.findMany).mockResolvedValueOnce([])

    // WHEN
    const types = recupererLesReferentielsTypesEquipementsRepository()

    // THEN
    await expect(types).rejects.toThrow('Status: 500, Status text: Erreur interne')
  })
})
