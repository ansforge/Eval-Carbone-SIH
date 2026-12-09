import prisma from './database'
import { enregistrerUnInventaireNonCalculeRepository, supprimerUnInventaireRepository } from './inventairesRepository'

vi.mock('./database', () => ({
  default: {
    $transaction: vi.fn<() => unknown>(),
    indicateurImpactEquipementModel: { deleteMany: vi.fn<() => unknown>() },
    inventaireModel: { deleteMany: vi.fn<() => unknown>(), findFirst: vi.fn<() => unknown>(), updateMany: vi.fn<() => unknown>() },
    modeleModel: { deleteMany: vi.fn<() => unknown>(), updateMany: vi.fn<() => unknown>() },
  },
}))

const nomEtablissement = 'Hopital de Paris$$00000001K'
const nomInventaire = 'Centre hospitalier'
const nomImport = 'import-00000000-0000-4000-8000-000000000000'
const modeles = [{ dureeDeVie: 5, heureUtilisation: 24, modele: 'Standard - bureautique - 13 pouces', quantite: 1, type: 'Ordinateur portable' }]

type Requete = Readonly<{ where: Readonly<{ nomInventaire: string }> }>

describe('inventaires repository', () => {
  beforeEach(() => {
    vi.stubEnv('EXPOSITION_DONNEES_ENTREES_URL', 'http://localhost:18081')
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

  it('quand NumEcoEval refuse le nouvel inventaire alors l’inventaire réel est intact et le lot temporaire est supprimé', async () => {
    // GIVEN
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ message: 'refusé' }, { status: 400 })))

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
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json([{ avertissements: [], erreurs: [erreur], fichier: 'EquipementPhysique.csv', nbrLignesImportees: 0 }])),
    )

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
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ message: 'refusé' }, { status: 400 })))
    vi.mocked(prisma.$transaction).mockRejectedValueOnce(new Error('base injoignable'))

    // WHEN
    const enregistrer = enregistrerUnInventaireNonCalculeRepository(nomEtablissement, nomInventaire, modeles)

    // THEN
    await expect(enregistrer).rejects.toThrow('Status: 400, Status text: refusé')
  })

  it('quand NumEcoEval accepte le nouvel inventaire alors l’ancien est supprimé puis le lot temporaire prend son nom, en une seule transaction', async () => {
    // GIVEN
    const rapport = [{ avertissements: [], erreurs: [], fichier: 'EquipementPhysique.csv', nbrLignesImportees: modeles.length }]
    const fetch = vi.fn<(url: URL) => Promise<Response>>().mockResolvedValue(Response.json(rapport))
    vi.stubGlobal('fetch', fetch)

    // WHEN
    await enregistrerUnInventaireNonCalculeRepository(nomEtablissement, nomInventaire, modeles)

    // THEN
    expect(fetch.mock.calls[0][0].searchParams.get('nomLot')).toBe(nomImport)
    expect(fetch.mock.calls[0][0].searchParams.get('dateLot')).toBe('2024-01-31')
    expect(fetch.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(prisma.$transaction).mock.invocationCallOrder[0])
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

  it('quand je supprime un inventaire alors ses trois tables sont vidées en une seule transaction', async () => {
    // WHEN
    await supprimerUnInventaireRepository(nomEtablissement, nomInventaire)

    // THEN
    const where = { where: { nomEtablissement, nomInventaire } }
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
