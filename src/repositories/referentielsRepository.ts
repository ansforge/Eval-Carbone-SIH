import { correspondanceTypeEquipementModeleModel } from '../generated/prisma/client'
import prisma from './database'
import { erreurNumEcoEval } from './sharedRepository'

// The file name must already be validated: it picks the NumEcoEval endpoint
export async function modifierUnReferentielRepository(fichierReferentiel: File): Promise<void> {
  if (fichierReferentiel.name === 'correspondanceTypeEquipement.csv') {
    const correspondancesTypeEquipement = (await fichierReferentiel.text())
      .split(/\r\n|\r|\n/)
      .slice(1)
      .filter((correspondance): boolean => correspondance !== '')
      .map((ligne): correspondanceTypeEquipementModeleModel => {
        const splittedLigne = ligne.split(';')

        return {
          modeleId: splittedLigne[1],
          typeEquipementId: splittedLigne[0],
        }
      })
    await enregistrerCorrespondancesTypeEquipementRepository(correspondancesTypeEquipement)
  } else {
    const formData = new FormData()
    formData.append('file', fichierReferentiel)

    const url = new URL(`${process.env.REFERENTIELS_URL}/referentiel/${fichierReferentiel.name.replace('.csv', '')}/csv`)

    const responseCalculs = await fetch(url, {
      body: formData,
      method: 'POST',
    })

    if (!responseCalculs.ok) {
      throw await erreurNumEcoEval(responseCalculs)
    }
  }
}

async function enregistrerCorrespondancesTypeEquipementRepository(
  correspondancesTypeEquipement: Array<correspondanceTypeEquipementModeleModel>,
): Promise<void> {
  if (correspondancesTypeEquipement.length === 0) return

  await prisma.$transaction(async (prisma) => {
    await prisma.correspondanceTypeEquipementModeleModel.deleteMany({})

    await prisma.correspondanceTypeEquipementModeleModel.createMany({
      data: correspondancesTypeEquipement,
    })
  })
}
