'use server'

import { exigerLeDroitSurLEtablissement, exigerUnProfilConnecte } from '../../autorisations'
import { supprimerUnInventaireRepository, isLeNomInventaireUtiliseRepository } from '../../repositories/inventairesRepository'

export async function supprimerInventaireAction(nomEtablissement: string, nomInventaire: string): Promise<void> {
  await exigerLeDroitSurLEtablissement(nomEtablissement)

  await supprimerUnInventaireRepository(nomEtablissement, nomInventaire)
}

export async function isLeNomInventaireExisteAction(nomInventaire: string): Promise<boolean> {
  await exigerUnProfilConnecte()

  return isLeNomInventaireUtiliseRepository(nomInventaire)
}
