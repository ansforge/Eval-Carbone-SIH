import prisma from './database'
import { enregistrerUnInventaireNonCalculeRepository, supprimerUnInventaireRepository } from './inventairesRepository'

vi.mock('./database', () => ({
  default: {
    $transaction: vi.fn<() => unknown>(),
    indicateurImpactEquipementModel: { deleteMany: vi.fn<() => unknown>() },
    inventaireModel: { deleteMany: vi.fn<() => unknown>(), findMany: vi.fn<() => unknown>() },
    modeleModel: { deleteMany: vi.fn<() => unknown>(), findMany: vi.fn<() => unknown>() },
  },
}))

const nomEtablissement = 'Hopital de Paris$$00000001K'
const nomInventaire = 'Centre hospitalier'
const modeles = [{ dureeDeVie: 5, heureUtilisation: 24, modele: 'Standard - bureautique - 13 pouces', quantite: 1, type: 'Ordinateur portable' }]

describe('inventaires repository', () => {
  beforeEach(() => {
    vi.stubEnv('EXPOSITION_DONNEES_ENTREES_URL', 'http://localhost:18081')
    vi.mocked(prisma.inventaireModel.findMany).mockResolvedValue([{ dateInventaire: new Date('2024-01-31'), id: 1 }] as never)
    vi.mocked(prisma.modeleModel.findMany).mockResolvedValue([{ id: 10 }, { id: 11 }] as never)
    vi.mocked(prisma.inventaireModel.deleteMany).mockReturnValue('suppression inventaire' as never)
    vi.mocked(prisma.modeleModel.deleteMany).mockReturnValue('suppression modèles' as never)
    vi.mocked(prisma.indicateurImpactEquipementModel.deleteMany).mockReturnValue('suppression indicateurs' as never)
  })

  it('quand NumEcoEval refuse le nouvel inventaire alors l’ancien n’est pas supprimé', async () => {
    // GIVEN
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ message: 'refusé' }, { status: 400 })))

    // WHEN
    const enregistrer = enregistrerUnInventaireNonCalculeRepository(nomEtablissement, nomInventaire, modeles)

    // THEN
    await expect(enregistrer).rejects.toThrow('Status: 400, Status text: refusé')
    expect(prisma.$transaction).not.toHaveBeenCalled()
    expect(prisma.inventaireModel.deleteMany).not.toHaveBeenCalled()
    expect(prisma.modeleModel.deleteMany).not.toHaveBeenCalled()
    expect(prisma.indicateurImpactEquipementModel.deleteMany).not.toHaveBeenCalled()
  })

  it('quand NumEcoEval accepte le nouvel inventaire alors seul l’ancien est supprimé, en une seule transaction', async () => {
    // GIVEN
    const fetch = vi.fn<(url: URL) => Promise<Response>>().mockResolvedValue(new Response())
    vi.stubGlobal('fetch', fetch)

    // WHEN
    await enregistrerUnInventaireNonCalculeRepository(nomEtablissement, nomInventaire, modeles)

    // THEN
    expect(fetch.mock.calls[0][0].searchParams.get('dateLot')).toBe('2024-01-31')
    expect(fetch.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(prisma.$transaction).mock.invocationCallOrder[0])
    expect(prisma.inventaireModel.deleteMany).toHaveBeenCalledWith({ where: { id: { in: [1] } } })
    expect(prisma.modeleModel.deleteMany).toHaveBeenCalledWith({ where: { id: { in: [10, 11] } } })
    expect(prisma.indicateurImpactEquipementModel.deleteMany).toHaveBeenCalledWith({ where: { nomEtablissement, nomInventaire } })
    expect(prisma.$transaction).toHaveBeenCalledExactlyOnceWith(['suppression inventaire', 'suppression modèles', 'suppression indicateurs'])
  })

  it('quand je supprime un inventaire alors ses trois tables sont vidées en une seule transaction', async () => {
    // WHEN
    await supprimerUnInventaireRepository(nomEtablissement, nomInventaire)

    // THEN
    const where = { where: { nomEtablissement, nomInventaire } }
    expect(prisma.inventaireModel.deleteMany).toHaveBeenCalledWith(where)
    expect(prisma.modeleModel.deleteMany).toHaveBeenCalledWith(where)
    expect(prisma.indicateurImpactEquipementModel.deleteMany).toHaveBeenCalledWith(where)
    expect(prisma.$transaction).toHaveBeenCalledExactlyOnceWith(['suppression inventaire', 'suppression modèles', 'suppression indicateurs'])
  })
})
