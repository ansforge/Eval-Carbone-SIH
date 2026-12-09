import { modeleModel } from '../generated/prisma/client'
import prisma from './database'
import { passerATraiteUnInventaireRepository } from './inventairesRepository'
import { erreurNumEcoEval } from './sharedRepository'

export type Modele = Readonly<{
  dureeDeVie: number
  heureUtilisation: number
  modele: string
  quantite: number
  type: string
}>

export async function recupererLesModelesRepository(nomEtablissement: string, nomInventaire: string): Promise<ReadonlyArray<modeleModel>> {
  return prisma.modeleModel.findMany({ where: { nomEtablissement, nomInventaire } })
}

export async function enregistrerLesModelesRepository(
  dateInventaire: Readonly<Date>,
  nomEtablissement: string,
  nomInventaire: string,
  modeles: ReadonlyArray<Modele>,
): Promise<void> {
  const dateRetrait = new Date().toISOString().split('T')[0]
  const urlEntrees = new URL(`${process.env.EXPOSITION_DONNEES_ENTREES_URL}/entrees/csv`)
  urlEntrees.searchParams.append('nomLot', nomInventaire)
  urlEntrees.searchParams.append('nomOrganisation', nomEtablissement)
  urlEntrees.searchParams.append('dateLot', dateInventaire.toISOString().split('T')[0])

  // NumEcoEval calcule la durée de vie en mode FIXE (dureeUsageInterne) ; dateAchat ne sert qu'à relire la durée de vie côté front
  const data = [
    'nomEquipementPhysique;modele;quantite;nomCourtDatacenter;dateAchat;dateRetrait;dureeUsageInterne;type;statut;paysDUtilisation;consoElecAnnuelle;utilisateur;nomSourceDonnee;nomEntite;nbCoeur;modeUtilisation;tauxUtilisation',
  ]
  for (const modele of modeles) {
    const dateAchat = new Date()
    dateAchat.setFullYear(dateAchat.getFullYear() - modele.dureeDeVie)

    data.push(
      `;${modele.modele};${modele.quantite};;${dateAchat.toISOString().split('T')[0]};${dateRetrait};${modele.dureeDeVie};${modele.type};;France;;;;;;;${modele.heureUtilisation / 24}`,
    )
  }
  const fichierCsv = new File([data.join('\n')], 'EquipementPhysique.csv', { type: 'text/csv' })

  const formData = new FormData()
  formData.append('csvEquipementPhysique', fichierCsv)

  const responseEntrees = await fetch(urlEntrees, {
    body: formData,
    method: 'POST',
  })

  if (!responseEntrees.ok) {
    throw await erreurNumEcoEval(responseEntrees)
  }

  // NumEcoEval répond 200 même quand il rejette des données : il saute la ligne (type inconnu), tout le fichier (CSV illisible),
  // ou enregistre une ligne qu’il déclare pourtant en erreur (durée de vie nulle). Il faut donc un rapport sans erreur ET toutes
  // les lignes comptées. Les avertissements (facteur d’impact absent…) ne bloquent pas : ils concernent des modèles légitimes.
  // Angle mort : une quantité non numérique (NaN) est enregistrée à NULL sans erreur ni ligne manquante.
  const rapports = (await responseEntrees.json()) as ReadonlyArray<RapportImport>
  const erreurs = rapports.flatMap((rapport) => rapport.erreurs)
  const nbrLignesImportees = rapports.reduce((total, rapport) => total + rapport.nbrLignesImportees, 0)
  if (erreurs.length > 0 || nbrLignesImportees !== modeles.length) {
    throw new Error(`NumEcoEval a importé ${nbrLignesImportees} équipement(s) sur ${modeles.length} : ${erreurs.join(' ; ')}`)
  }
}

type RapportImport = Readonly<{
  erreurs: ReadonlyArray<string>
  nbrLignesImportees: number
}>

export async function calculerEmpreinteRepository(nomEtablissement: string, nomInventaire: string): Promise<void> {
  const urlCalcul = new URL(`${process.env.EXPOSITION_DONNEES_ENTREES_URL}/entrees/calculs/soumission`)
  urlCalcul.searchParams.append('mode', 'SYNC')
  // Depuis NumEcoEval 2.x, la soumission réécrit en_donnees_entrees.nom_organisation avec ce paramètre (vide si absent)
  urlCalcul.searchParams.append('nomOrganisation', nomEtablissement)

  const responseCalculs = await fetch(urlCalcul, {
    body: JSON.stringify({ nomLot: nomInventaire }),
    headers: {
      'Content-Type': 'application/json',
    },
    method: 'POST',
  })

  if (!responseCalculs.ok) {
    throw await erreurNumEcoEval(responseCalculs)
  }

  await passerATraiteUnInventaireRepository(nomEtablissement, nomInventaire)
}
