import { delaiLectureNumEcoEval, inventairesParPage } from '../configuration'
import { inventaireModel } from '../generated/prisma/client'
import { calculerLaDureeDeVie, convertirLeTauxUtilisationEnHeureUtilisation } from '../presenters/sharedPresenter'
import prisma from './database'
import { Modele, calculerEmpreinteRepository, enregistrerLesModelesRepository, recupererLesModelesRepository } from './modelesRepository'
import { erreurNumEcoEval } from './sharedRepository'

type StatutInventaire = 'EN_ATTENTE' | 'TRAITE'

export type Inventaire = inventaireModel & Readonly<{ statut: StatutInventaire }>

export async function recupererLeTotalInventairesRepository(): Promise<number> {
  return prisma.inventaireModel.count()
}

export async function recupererLesInventairesRepository(nomEtablissement: string): Promise<ReadonlyArray<Inventaire>> {
  return avecLeStatut(await prisma.inventaireModel.findMany({ orderBy: { dateInventaire: 'desc' }, where: { nomEtablissement } }))
}

export async function recupererLesInventairesPaginesRepository(pageCourante: number): Promise<ReadonlyArray<Inventaire>> {
  return avecLeStatut(
    await prisma.inventaireModel.findMany({
      orderBy: { dateInventaire: 'desc' },
      skip: inventairesParPage * pageCourante,
      take: inventairesParPage,
    }),
  )
}

async function avecLeStatut(inventaires: ReadonlyArray<inventaireModel>): Promise<ReadonlyArray<Inventaire>> {
  return Promise.all(
    inventaires.map(async (inventaire): Promise<Inventaire> => ({
      ...inventaire,
      statut: await recupererLeStatutInventaireRepository(inventaire.nomEtablissement, inventaire.nomInventaire),
    })),
  )
}

// NumEcoEval passe chaque équipement à TRAITE une fois calculé, mais jamais le lot lui-même (en_donnees_entrees) : le statut du lot se
// déduit de ses équipements. Sans équipement, NumEcoEval répond 404. Il met cette réponse en cache 10 s (caching.spring.statutDesCalculs).
// ponytail: un appel par inventaire, une route qui liste les lots avec leur statut est à demander à NumEcoEval
export async function recupererLeStatutInventaireRepository(nomEtablissement: string, nomInventaire: string): Promise<StatutInventaire> {
  const url = new URL(`${process.env.EXPOSITION_DONNEES_ENTREES_URL}/entrees/calculs/statut`)
  url.searchParams.append('nomLot', nomInventaire)
  url.searchParams.append('nomOrganisation', nomEtablissement)

  const response = await fetch(url, { signal: AbortSignal.timeout(delaiLectureNumEcoEval) })

  if (response.status === 404) return 'EN_ATTENTE'
  if (!response.ok) throw await erreurNumEcoEval(response)

  const { statut } = (await response.json()) as Readonly<{ statut: 'EN_COURS' | 'TERMINE' }>
  return statut === 'TERMINE' ? 'TRAITE' : 'EN_ATTENTE'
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
  const ancienInventaire = await prisma.inventaireModel.findFirst({ select: { dateInventaire: true }, where })

  // NumEcoEval écrit avec ses propres connexions, hors de toute transaction d’ici, et enregistre une partie des lignes même
  // quand il rejette l’import. Il écrit donc sous un nom de lot temporaire, que l’utilisateur ne consulte pas : l’inventaire
  // réel ne change qu’une fois l’import accepté. Nom court et unique : nom_lot fait 255 caractères au plus et NumEcoEval
  // identifie un lot par ce seul nom, tous établissements confondus.
  const nomImport = `import-${crypto.randomUUID()}`
  try {
    await enregistrerLesModelesRepository(ancienInventaire?.dateInventaire ?? new Date(), nomEtablissement, nomImport, modeles)
  } catch (error) {
    // Si ce nettoyage échoue aussi, l’erreur de NumEcoEval reste celle qui remonte ; le lot temporaire apparaît alors dans
    // la liste des inventaires, d’où l’utilisateur peut le supprimer, et l’inventaire réel est intact.
    await supprimerUnInventaireRepository(nomEtablissement, nomImport).catch(() => undefined)
    throw error
  }

  // Suppression puis renommage, dans cet ordre : renommer d’abord ferait supprimer le nouvel inventaire avec l’ancien.
  const lotImporte = { nomEtablissement, nomInventaire: nomImport }
  await prisma.$transaction([
    prisma.inventaireModel.deleteMany({ where }),
    prisma.modeleModel.deleteMany({ where }),
    prisma.indicateurImpactEquipementModel.deleteMany({ where }),
    prisma.inventaireModel.updateMany({ data: { nomInventaire }, where: lotImporte }),
    prisma.modeleModel.updateMany({ data: { nomInventaire }, where: lotImporte }),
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

  if ((await recupererLeStatutInventaireRepository(nomEtablissement, ancienNomInventaire)) === 'EN_ATTENTE') {
    await enregistrerUnInventaireNonCalculeRepository(nomEtablissement, nouveauNomInventaire, modelesDupliques)
  } else {
    await creerUnInventaireRepository(nomEtablissement, nouveauNomInventaire, modelesDupliques)
  }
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
