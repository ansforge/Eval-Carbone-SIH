import { useRouter } from 'next/navigation'
import { ChangeEvent, SubmitEvent, useState } from 'react'

import { isLeNomInventaireExisteAction } from '../sharedComponents/action'
import { useModifierNouveauNomInventaire } from '../sharedComponents/useModifierNouveauNomInventaire'

type UseCreerUnInventaire = Readonly<{
  creerInventaire: (event: SubmitEvent<HTMLFormElement>) => Promise<void>
  isDisabled: boolean
  isErreur: boolean
  isInvalid: boolean
  modifierNouveauNomInventaire: (event: ChangeEvent<HTMLInputElement>) => void
  nouveauNomInventaire: string
}>

export function useCreerUnInventaire(): UseCreerUnInventaire {
  const router = useRouter()
  const { modifierNouveauNomInventaire, setState, state } = useModifierNouveauNomInventaire('')
  const [isErreur, setIsErreur] = useState(false)

  const creerInventaire = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsErreur(false)

    try {
      const formData = new FormData(event.currentTarget)
      const nomEtablissement = formData.get('nomEtablissement') as string
      const nomInventaire = formData.get('nouveauNomInventaire') as string

      const nomInventaireExiste = await isLeNomInventaireExisteAction(nomInventaire)

      if (!nomInventaireExiste) {
        const url = new URL('/inventaire', document.location.href)
        url.searchParams.append('nomEtablissement', nomEtablissement)
        url.searchParams.append('nomInventaire', nomInventaire)

        router.push(url.toString())
      } else {
        setState({
          isDisabled: true,
          isInvalid: true,
          nouveauNomInventaire: state.nouveauNomInventaire,
        })
      }
    } catch {
      setIsErreur(true)
    }
  }

  return {
    creerInventaire,
    isDisabled: state.isDisabled,
    isErreur,
    isInvalid: state.isInvalid,
    modifierNouveauNomInventaire,
    nouveauNomInventaire: state.nouveauNomInventaire,
  }
}
