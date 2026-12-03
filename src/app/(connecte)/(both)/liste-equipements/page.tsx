import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ReactElement } from 'react'

import { getProfilAtih } from '../../../../authentification'
import ListeEquipements from '../../../../components/ListeEquipements/ListeEquipements'
import Breadcrumb from '../../../../components/sharedComponents/Breadcrumb'
import { listeEquipementsPresenter } from '../../../../presenters/listeEquipementsPresenter'
import { recupererLesModelesRepository } from '../../../../repositories/modelesRepository'
import { recupererLesReferentielsTypesEquipementsRepository } from '../../../../repositories/typesEquipementsRepository'

const title = 'Liste d’équipements'
export const metadata: Metadata = {
  title,
}

type PageProps = Readonly<{
  searchParams: Promise<
    Readonly<{
      nomEtablissement?: string
      nomInventaire?: string
    }>
  >
}>

export default async function PageListeEquipements({ searchParams: searchParamsPromise }: PageProps): Promise<ReactElement> {
  const searchParams = await searchParamsPromise
  if (searchParams.nomEtablissement === undefined || searchParams.nomInventaire === undefined) {
    notFound()
  }

  const profil = await getProfilAtih()

  if (!profil.isAdmin && profil.nomEtablissement !== searchParams.nomEtablissement) {
    notFound()
  }

  const modelesModel = await recupererLesModelesRepository(searchParams.nomEtablissement, searchParams.nomInventaire)

  if (modelesModel.length === 0) {
    notFound()
  }

  const referentielsTypesEquipementsModel = await recupererLesReferentielsTypesEquipementsRepository()

  return (
    <>
      <Breadcrumb label={title} />
      <ListeEquipements
        nomEtablissement={searchParams.nomEtablissement}
        nomInventaire={searchParams.nomInventaire}
        presenter={listeEquipementsPresenter(referentielsTypesEquipementsModel, modelesModel)}
      />
    </>
  )
}
