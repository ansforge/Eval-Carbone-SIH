import { ProfilAtih } from '../authentification'
import { inventaireModel } from '../generated/prisma/client'
import { StatutsInventaire, formaterLaDateEnFrancais } from './sharedPresenter'

export type InventairePresenter = Readonly<{
  className: string
  dateInventaire: string
  id: number
  lienDupliquer: string
  lienIndicateursCles: string
  nomInventaire: string
  nomEtablissement: string
  statut: StatutsInventaire
}>

export type InventairesPresenter = Readonly<{
  isAdmin: boolean
  inventaires: ReadonlyArray<InventairePresenter>
  pageCourante: number
  totalInventaires: number
}>

export function inventairesPresenter(
  inventairesModel: ReadonlyArray<inventaireModel>,
  profil: ProfilAtih,
  pageCourante: number,
  totalInventaires: number,
): InventairesPresenter {
  const inventaires = inventairesModel.map((inventaireModel): InventairePresenter => {
    const statut = StatutsInventaire[inventaireModel.statut as keyof typeof StatutsInventaire]
    const path = statut === StatutsInventaire.EN_ATTENTE ? '/inventaire' : '/indicateurs-cles'
    const statusParam = statut === StatutsInventaire.EN_ATTENTE ? `&statut=${StatutsInventaire.EN_ATTENTE}` : ''
    const lienDupliquer = profil.isAdmin ? '/' : encodeURI(`/dupliquer-un-inventaire?nomInventaire=${inventaireModel.nomInventaire}`)

    return {
      className: statut.toLowerCase().replace(' ', '_'),
      dateInventaire: formaterLaDateEnFrancais(inventaireModel.dateInventaire),
      id: inventaireModel.id,
      lienDupliquer,
      lienIndicateursCles: encodeURI(
        `${path}?nomEtablissement=${inventaireModel.nomEtablissement}&nomInventaire=${inventaireModel.nomInventaire}${statusParam}`,
      ),
      nomEtablissement: inventaireModel.nomEtablissement,
      nomInventaire: inventaireModel.nomInventaire,
      statut,
    }
  })

  return {
    inventaires,
    isAdmin: profil.isAdmin,
    pageCourante,
    totalInventaires,
  }
}
