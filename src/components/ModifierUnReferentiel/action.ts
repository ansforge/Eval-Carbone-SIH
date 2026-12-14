'use server'

import { exigerUnAdmin } from '../../autorisations'
import { modifierUnReferentielRepository } from '../../repositories/referentielsRepository'
import { fichierReferentielSchema } from '../../validation'

export async function modifierUnReferentielAction(fichierReferentiel: FormData): Promise<void> {
  await exigerUnAdmin()

  await modifierUnReferentielRepository(fichierReferentielSchema.parse(fichierReferentiel.get('fichierReferentiel')))
}
