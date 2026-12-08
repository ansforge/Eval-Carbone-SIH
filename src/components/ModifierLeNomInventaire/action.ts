'use server'

import { exigerLeDroitSurLEtablissement } from '../../autorisations'
import { modifierLeNomInventaireRepository } from '../../repositories/inventairesRepository'

export async function modifierLeNomInventaireAction(ancienNomInventaire: string, nouveauNomInventaire: string, nomEtablissement: string): Promise<void> {
  await exigerLeDroitSurLEtablissement(nomEtablissement)

  await modifierLeNomInventaireRepository(nomEtablissement, ancienNomInventaire, nouveauNomInventaire)
}
