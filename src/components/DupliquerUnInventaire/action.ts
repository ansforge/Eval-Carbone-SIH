'use server'

import { exigerLeDroitSurLEtablissement } from '../../autorisations'
import { dupliquerUnInventaireRepository } from '../../repositories/inventairesRepository'
import { nomEtablissementSchema, nomInventaireSchema, nouveauNomInventaireSchema } from '../../validation'

export async function dupliquerUnInventaireAction(nomEtablissement: string, ancienNomInventaire: string, nouveauNomInventaire: string): Promise<void> {
  await exigerLeDroitSurLEtablissement(nomEtablissement)

  await dupliquerUnInventaireRepository(
    nomEtablissementSchema.parse(nomEtablissement),
    nomInventaireSchema.parse(ancienNomInventaire),
    nouveauNomInventaireSchema.parse(nouveauNomInventaire),
  )
}
