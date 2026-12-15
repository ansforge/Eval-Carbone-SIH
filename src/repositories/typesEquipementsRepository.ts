import { delaiLectureNumEcoEval } from '../configuration'
import prisma from './database'
import { erreurNumEcoEval } from './sharedRepository'

export type ReferentielTypeEquipementModel = Readonly<{
  dureeDeVie: number
  modeles: ReadonlyArray<{
    relationModeles: Readonly<{
      nom: string
    }>
  }>
  type: string
}>

type TypeItemNumEcoEval = Readonly<{
  dureeVieDefaut: number
  nomOrganisation: string
  type: string
}>

export async function recupererLesReferentielsTypesEquipementsRepository(): Promise<ReadonlyArray<ReferentielTypeEquipementModel>> {
  const [response, correspondances] = await Promise.all([
    fetch(`${process.env.REFERENTIELS_URL}/referentiel/typesItem`, { signal: AbortSignal.timeout(delaiLectureNumEcoEval) }),
    // ref_correspondance_type_equipement appartient à l'application : NumEcoEval n'a pas de route qui la remplace
    prisma.correspondanceTypeEquipementModeleModel.findMany({
      select: { relationModeles: { select: { nom: true } }, typeEquipementId: true },
    }),
  ])

  if (!response.ok) {
    throw await erreurNumEcoEval(response)
  }

  // NumEcoEval renvoie les types de toutes les organisations : seul le référentiel commun (nomOrganisation vide) sert ici
  const typesItem = ((await response.json()) as ReadonlyArray<TypeItemNumEcoEval>).filter((typeItem): boolean => typeItem.nomOrganisation === '')

  return typesItem.map((typeItem): ReferentielTypeEquipementModel => ({
    dureeDeVie: typeItem.dureeVieDefaut,
    modeles: correspondances
      .filter((correspondance): boolean => correspondance.typeEquipementId === typeItem.type)
      .map(({ relationModeles }) => ({ relationModeles })),
    type: typeItem.type,
  }))
}
