'use server'

import { exigerLeDroitSurLEtablissement } from '../../autorisations'
import {
  creerUnInventaireRepository,
  enregistrerUnInventaireNonCalculeRepository,
  isLeNomInventaireUtiliseRepository,
} from '../../repositories/inventairesRepository'
import { Modele } from '../../repositories/modelesRepository'
import { modelesSchema, nomEtablissementSchema, nomInventaireSchema, nouveauNomInventaireSchema } from '../../validation'

export async function enregistrerUnInventaireNonCalculeAction(nomEtablissement: string, nomInventaire: string, modeles: ReadonlyArray<Modele>): Promise<void> {
  await exigerLeDroitSurLEtablissement(nomEtablissement)

  await enregistrerUnInventaireNonCalculeRepository(
    nomEtablissementSchema.parse(nomEtablissement),
    await validerLeNomInventaire(nomInventaire),
    modelesSchema.parse(modeles),
  )
}

export async function creerUnInventaireAction(nomEtablissement: string, nomInventaire: string, modeles: ReadonlyArray<Modele>): Promise<void> {
  await exigerLeDroitSurLEtablissement(nomEtablissement)

  await creerUnInventaireRepository(nomEtablissementSchema.parse(nomEtablissement), await validerLeNomInventaire(nomInventaire), modelesSchema.parse(modeles))
}

// These actions both create an inventory and re-save an existing one: only a new name has to meet the minimum length
async function validerLeNomInventaire(nomInventaire: string): Promise<string> {
  const nom = nomInventaireSchema.parse(nomInventaire)

  return (await isLeNomInventaireUtiliseRepository(nom)) ? nom : nouveauNomInventaireSchema.parse(nom)
}
