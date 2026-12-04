import { useRouter } from 'next/navigation'
import { ChangeEvent, SubmitEvent, useState } from 'react'

import { isLeNomInventaireExisteAction } from '../sharedComponents/action'
import { useModifierNouveauNomInventaire } from '../sharedComponents/useModifierNouveauNomInventaire'
import { dupliquerUnInventaireAction } from './action'

type UseCreerUneSimulation = Readonly<{
  creerUneSimulation: (event: SubmitEvent<HTMLFormElement>) => Promise<void>
  isDisabled: boolean
  isErreur: boolean
  isInvalid: boolean
  modifierNouveauNomInventaire: (event: ChangeEvent<HTMLInputElement>) => void
  nouveauNomInventaire: string
}>

export function useDupliquerUnInventaire(ancienNomInventaire: string): UseCreerUneSimulation {
  const date = new Date()
  const router = useRouter()
  const { modifierNouveauNomInventaire, setState, state } = useModifierNouveauNomInventaire(
    `${ancienNomInventaire} - duplication ${date.toLocaleString('fr-FR')}`,
    false,
  )
  const [isErreur, setIsErreur] = useState(false)

  const creerUneSimulation = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsErreur(false)

    try {
      const formData = new FormData(event.currentTarget)
      const nouveauNomInventaire = formData.get('nouveauNomInventaire') as string
      const nomEtablissement = formData.get('nomEtablissement') as string

      const nomInventaireExiste = await isLeNomInventaireExisteAction(nouveauNomInventaire)

      if (!nomInventaireExiste) {
        await dupliquerUnInventaireAction(nomEtablissement, ancienNomInventaire, nouveauNomInventaire)

        router.push('/inventaires')
        router.refresh()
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
    creerUneSimulation,
    isDisabled: state.isDisabled,
    isErreur,
    isInvalid: state.isInvalid,
    modifierNouveauNomInventaire,
    nouveauNomInventaire: state.nouveauNomInventaire,
  }
}
