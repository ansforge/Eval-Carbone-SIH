'use server'

import { exigerLeDroitSurLEtablissement } from '../../autorisations'
import { dupliquerUnInventaireRepository } from '../../repositories/inventairesRepository'

export async function dupliquerUnInventaireAction(nomEtablissement: string, ancienNomInventaire: string, nouveauNomInventaire: string): Promise<void> {
  await exigerLeDroitSurLEtablissement(nomEtablissement)

  await dupliquerUnInventaireRepository(nomEtablissement, ancienNomInventaire, nouveauNomInventaire)
}
