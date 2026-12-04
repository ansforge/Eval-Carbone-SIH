import { inventairesParPage } from '../configuration'
import { inventaireModel } from '../generated/prisma/client'
import { calculerLaDureeDeVie, convertirLeTauxUtilisationEnHeureUtilisation } from '../presenters/sharedPresenter'
import prisma from './database'
import { Modele, calculerEmpreinteRepository, enregistrerLesModelesRepository, recupererLesModelesRepository } from './modelesRepository'

export async function recupererLeTotalInventairesRepository(): Promise<number> {
  return prisma.inventaireModel.count()
}

export async function recupererLesInventairesRepository(nomEtablissement: string): Promise<ReadonlyArray<inventaireModel>> {
  return prisma.inventaireModel.findMany({ orderBy: { dateInventaire: 'desc' }, where: { nomEtablissement } })
}

export async function recupererLesInventairesPaginesRepository(pageCourante: number): Promise<ReadonlyArray<inventaireModel>> {
  return prisma.inventaireModel.findMany({
    orderBy: { dateInventaire: 'desc' },
    skip: inventairesParPage * pageCourante,
    take: inventairesParPage,
  })
}

async function recupererUnInventaireRepository(nomEtablissement: string, nomInventaire: string): Promise<inventaireModel | null> {
  return prisma.inventaireModel.findFirst({ where: { nomEtablissement, nomInventaire } })
}

// NumEcoEval 2.x identifie un inventaire par son seul nom_lot (findByNomLot) : un nom doit être unique tous établissements confondus
export async function isLeNomInventaireUtiliseRepository(nomInventaire: string): Promise<boolean> {
  return (await prisma.inventaireModel.count({ where: { nomInventaire } })) > 0
}

export async function enregistrerUnInventaireNonCalculeRepository(
  nomEtablissement: string,
  nomInventaire: string,
  modeles: ReadonlyArray<Modele>,
): Promise<void> {
  const where = { nomEtablissement, nomInventaire }
  const [anciensInventaires, anciensModeles] = await Promise.all([
    prisma.inventaireModel.findMany({ select: { dateInventaire: true, id: true }, where }),
    prisma.modeleModel.findMany({ select: { id: true }, where }),
  ])

  // NumEcoEval écrit le nouvel inventaire avec ses propres connexions, hors de toute transaction d’ici :
  // l’ancien n’est supprimé qu’une fois le nouveau accepté, sinon un refus le perdrait. Les deux coexistent
  // le temps de la suppression, d’où une suppression par identifiant et non par nom.
  await enregistrerLesModelesRepository(anciensInventaires.at(0)?.dateInventaire ?? new Date(), nomEtablissement, nomInventaire, modeles)

  await prisma.$transaction([
    prisma.inventaireModel.deleteMany({ where: { id: { in: anciensInventaires.map(({ id }) => id) } } }),
    prisma.modeleModel.deleteMany({ where: { id: { in: anciensModeles.map(({ id }) => id) } } }),
    prisma.indicateurImpactEquipementModel.deleteMany({ where }),
  ])
}

export async function creerUnInventaireRepository(nomEtablissement: string, nomInventaire: string, modeles: ReadonlyArray<Modele>): Promise<void> {
  await enregistrerUnInventaireNonCalculeRepository(nomEtablissement, nomInventaire, modeles)
  await calculerEmpreinteRepository(nomEtablissement, nomInventaire)
}

export async function dupliquerUnInventaireRepository(nomEtablissement: string, ancienNomInventaire: string, nouveauNomInventaire: string): Promise<void> {
  const modeles = await recupererLesModelesRepository(nomEtablissement, ancienNomInventaire)
  const modelesDupliques = modeles.map((modele): Modele => {
    return {
      dureeDeVie: calculerLaDureeDeVie(modele.dateAchat),
      heureUtilisation: convertirLeTauxUtilisationEnHeureUtilisation(modele.tauxUtilisation),
      modele: modele.nom,
      quantite: modele.quantite,
      type: modele.type,
    }
  })

  const inventaire = await recupererUnInventaireRepository(nomEtablissement, ancienNomInventaire)

  if (inventaire?.statut === 'EN_ATTENTE') {
    await enregistrerUnInventaireNonCalculeRepository(nomEtablissement, nouveauNomInventaire, modelesDupliques)
  } else {
    await creerUnInventaireRepository(nomEtablissement, nouveauNomInventaire, modelesDupliques)
  }
}

export async function passerATraiteUnInventaireRepository(nomEtablissement: string, nomInventaire: string): Promise<void> {
  await prisma.$transaction(async (prisma) => {
    await prisma.inventaireModel.updateMany({
      data: {
        statut: 'TRAITE',
      },
      where: {
        nomEtablissement,
        nomInventaire,
      },
    })
  })
}

export async function modifierLeNomInventaireRepository(nomEtablissement: string, ancienNomInventaire: string, nouveauNomInventaire: string): Promise<void> {
  await prisma.$transaction(async (prisma) => {
    await prisma.inventaireModel.updateMany({
      data: {
        nomInventaire: nouveauNomInventaire,
      },
      where: {
        nomEtablissement,
        nomInventaire: ancienNomInventaire,
      },
    })

    await prisma.modeleModel.updateMany({
      data: {
        nomInventaire: nouveauNomInventaire,
      },
      where: {
        nomEtablissement,
        nomInventaire: ancienNomInventaire,
      },
    })

    await prisma.indicateurImpactEquipementModel.updateMany({
      data: {
        nomInventaire: nouveauNomInventaire,
      },
      where: {
        nomEtablissement,
        nomInventaire: ancienNomInventaire,
      },
    })
  })
}

export async function supprimerUnInventaireRepository(nomEtablissement: string, nomInventaire: string): Promise<void> {
  const where = { nomEtablissement, nomInventaire }

  await prisma.$transaction([
    prisma.inventaireModel.deleteMany({ where }),
    prisma.modeleModel.deleteMany({ where }),
    prisma.indicateurImpactEquipementModel.deleteMany({ where }),
  ])
}
