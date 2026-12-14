'use server'

import { exigerLeDroitSurLEtablissement, exigerUnProfilConnecte } from '../../autorisations'
import { supprimerUnInventaireRepository, isLeNomInventaireUtiliseRepository } from '../../repositories/inventairesRepository'
import { nomEtablissementSchema, nomInventaireSchema } from '../../validation'

export async function supprimerInventaireAction(nomEtablissement: string, nomInventaire: string): Promise<void> {
  await exigerLeDroitSurLEtablissement(nomEtablissement)

  await supprimerUnInventaireRepository(nomEtablissementSchema.parse(nomEtablissement), nomInventaireSchema.parse(nomInventaire))
}

export async function isLeNomInventaireExisteAction(nomInventaire: string): Promise<boolean> {
  await exigerUnProfilConnecte()

  return isLeNomInventaireUtiliseRepository(nomInventaireSchema.parse(nomInventaire))
}
