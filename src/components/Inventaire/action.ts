'use server'

import { exigerLeDroitSurLEtablissement } from '../../autorisations'
import { creerUnInventaireRepository, enregistrerUnInventaireNonCalculeRepository } from '../../repositories/inventairesRepository'
import { Modele } from '../../repositories/modelesRepository'

export async function enregistrerUnInventaireNonCalculeAction(nomEtablissement: string, nomInventaire: string, modeles: ReadonlyArray<Modele>): Promise<void> {
  await exigerLeDroitSurLEtablissement(nomEtablissement)

  await enregistrerUnInventaireNonCalculeRepository(nomEtablissement, nomInventaire, modeles)
}

export async function creerUnInventaireAction(nomEtablissement: string, nomInventaire: string, modeles: ReadonlyArray<Modele>): Promise<void> {
  await exigerLeDroitSurLEtablissement(nomEtablissement)

  await creerUnInventaireRepository(nomEtablissement, nomInventaire, modeles)
}
