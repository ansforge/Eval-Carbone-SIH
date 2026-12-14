import { notFound } from 'next/navigation'

import { getProfilAtih } from '../../../authentification'
import { indicateurImpactEquipementModel } from '../../../generated/prisma/client'
import { recupererTousLesIndicateursImpactsEquipementsRepository } from '../../../repositories/indicateursRepository'

export async function GET(): Promise<Response> {
  const profil = await getProfilAtih()

  if (!profil.isAdmin) {
    notFound()
  }

  const indicateurs = await recupererTousLesIndicateursImpactsEquipementsRepository()

  const fichierCsv = creerLeFichierAExporter(indicateurs)

  return new Response(fichierCsv, {
    headers: {
      'content-disposition': `attachment; filename="${fichierCsv.name}"`,
    },
  })
}

function creerLeFichierAExporter(indicateurs: ReadonlyArray<indicateurImpactEquipementModel>): File {
  const data = [
    'date_calcul;date_lot;nom_lot;etapeacv;critere;source;statut_indicateur;trace;version_calcul;conso_elec_moyenne;impact_unitaire;quantite;statut_equipement_physique;type_equipement;unite;nom_entite;nom_organisation;nom_source_donnee;nom_equipement;date_lot_discriminator;nom_organisation_discriminator;nom_entite_discriminator;nom_source_donnee_discriminator',
  ]

  for (const indicateur of indicateurs) {
    data.push(
      [
        indicateur.date_calcul?.toLocaleString('fr-FR'),
        indicateur.dateInventaire.toLocaleString('fr-FR'),
        cellule(indicateur.nomInventaire),
        cellule(indicateur.etapeAcv),
        cellule(indicateur.critere),
        cellule(indicateur.source),
        cellule(indicateur.statutIndicateur),
        cellule(indicateur.trace),
        cellule(indicateur.version_calcul),
        indicateur.conso_elec_moyenne,
        indicateur.impactUnitaire,
        indicateur.quantite,
        cellule(indicateur.statut_equipement_physique),
        cellule(indicateur.typeEquipement),
        cellule(indicateur.unite),
        cellule(indicateur.nom_entite),
        cellule(indicateur.nomEtablissement),
        cellule(indicateur.nom_source_donnee),
        cellule(indicateur.nom_equipement),
        indicateur.date_lot_discriminator?.toLocaleString('fr-FR'),
        cellule(indicateur.nom_organisation_discriminator),
        cellule(indicateur.nom_entite_discriminator),
        cellule(indicateur.nom_source_donnee_discriminator),
      ]
        // String() keeps the previous rendering of a missing value: 'null' or 'undefined', never an empty cell
        .map(String)
        .join(';'),
    )
  }

  return new File([data.join('\n')], `EvalCarboneSIH_Inventaires_${new Date().toLocaleDateString('fr-FR')}.csv`, { type: 'text/csv' })
}

// A text cell opening with one of these is run as a formula by spreadsheet software (CSV injection)
const debutDeFormule = /^[=+\-@\t\r]/

function cellule(valeur: string | null): string {
  if (valeur === null) return 'null'

  const texte = debutDeFormule.test(valeur) ? `'${valeur}` : valeur

  // Quoted so that a separator or a line break inside the value cannot open a new cell
  return /[;"\r\n]/.test(texte) ? `"${texte.replaceAll('"', '""')}"` : texte
}
