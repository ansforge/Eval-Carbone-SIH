'use server'

import { exigerLeDroitSurLEtablissement } from '../../autorisations'
import { modifierLeNomInventaireRepository } from '../../repositories/inventairesRepository'
import { nomEtablissementSchema, nomInventaireSchema, nouveauNomInventaireSchema } from '../../validation'

export async function modifierLeNomInventaireAction(ancienNomInventaire: string, nouveauNomInventaire: string, nomEtablissement: string): Promise<void> {
  await exigerLeDroitSurLEtablissement(nomEtablissement)

  await modifierLeNomInventaireRepository(
    nomEtablissementSchema.parse(nomEtablissement),
    nomInventaireSchema.parse(ancienNomInventaire),
    nouveauNomInventaireSchema.parse(nouveauNomInventaire),
  )
}
