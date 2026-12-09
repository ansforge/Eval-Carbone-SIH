'use server'

import { exigerUnAdmin } from '../../autorisations'
import { modifierUnReferentielRepository } from '../../repositories/referentielsRepository'

export async function modifierUnReferentielAction(fichierReferentiel: FormData): Promise<void> {
  await exigerUnAdmin()

  await modifierUnReferentielRepository(fichierReferentiel)
}
