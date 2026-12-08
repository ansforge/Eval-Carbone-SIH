import { z } from 'zod'

import { caracteresMinimumPourUnNomInventaire } from './configuration'

// Server actions are public endpoints: every parameter is re-checked here, whatever the form already enforced

// Those values are written into the CSV sent to NumEcoEval, where a separator or a line break would shift or add columns
const champCsv = z
  .string()
  .min(1)
  .regex(/^[^;\r\n]*$/)

export const nomEtablissementSchema = z.string().min(1)

// An existing inventory keeps whatever name it was created with
export const nomInventaireSchema = z.string().min(1)

export const nouveauNomInventaireSchema = z.string().min(caracteresMinimumPourUnNomInventaire)

export const modelesSchema = z.array(
  z.object({
    dureeDeVie: z.int().min(1),
    heureUtilisation: z.int().min(1).max(24),
    modele: champCsv,
    quantite: z.int().positive(),
    type: champCsv,
  }),
)

const referentielsModifiables = ['correspondanceRefEquipement', 'correspondanceTypeEquipement', 'facteursCaracterisation', 'hypotheses', 'typeItem']

export const fichierReferentielSchema = z
  .file()
  .max(1024 * 1024)
  // Windows labels a .csv as application/vnd.ms-excel when Excel is installed
  .mime(['text/csv', 'application/vnd.ms-excel'])
  .refine((fichier) => referentielsModifiables.some((referentiel) => fichier.name === `${referentiel}.csv`), 'Référentiel inconnu')
