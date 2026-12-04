'use client'

import { useRouter } from 'next/navigation'
import { ReactElement, useState } from 'react'

import { supprimerInventaireAction } from '../sharedComponents/action'
import AlerteErreur from '../sharedComponents/AlerteErreur'
import Modale from '../sharedComponents/Modale'

type SupprimerUnInventaireProps = Readonly<{
  fermerLaModale: () => void
  isOpen: boolean
  nomEtablissement: string
  nomInventaire: string
}>

export default function SupprimerUnInventaire({ fermerLaModale, isOpen, nomInventaire, nomEtablissement }: SupprimerUnInventaireProps): ReactElement {
  const router = useRouter()
  const [isErreur, setIsErreur] = useState(false)

  const supprimerInventaire = async () => {
    setIsErreur(false)

    try {
      await supprimerInventaireAction(nomEtablissement, nomInventaire)
    } catch {
      setIsErreur(true)
      return
    }

    router.push('/inventaires')
    router.refresh()
    fermerLaModale()
  }

  const fermerLaModaleSansErreur = () => {
    setIsErreur(false)
    fermerLaModale()
  }

  return (
    <Modale fermerLaModale={fermerLaModaleSansErreur} isOpen={isOpen} titre={'Supprimer l’inventaire'} validerLaModale={supprimerInventaire}>
      {isErreur ? (
        <AlerteErreur marge={12}>
          <p>L’inventaire n’a pas pu être supprimé. Veuillez réessayer.</p>
        </AlerteErreur>
      ) : null}
      <p>Si vous supprimez l’inventaire, celui-ci sera définitivement effacé et ne sera plus accessible dans la liste des inventaires.</p>
    </Modale>
  )
}
