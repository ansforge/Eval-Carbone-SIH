import { useRouter } from 'next/navigation'
import { Dispatch, SetStateAction, SyntheticEvent, useEffect, useState } from 'react'

import { tempsAlerte } from '../../configuration'
import { creerUnInventaireAction, enregistrerUnInventaireNonCalculeAction } from './action'
import { modelesSelectionnes } from './modeleStore'

type UseInventaire = Readonly<{
  enregistrerUnInventaire: (event: SyntheticEvent<HTMLFormElement, SubmitEvent>) => Promise<void>
  isErreur: boolean
  isInventaireEnregistre: boolean
  quantiteGlobale: number
  setQuantiteGlobale: Dispatch<SetStateAction<number>>
}>

export function useInventaire(nomEtablissement: string, nomInventaire: string): UseInventaire {
  const router = useRouter()
  const [quantiteGlobale, setQuantiteGlobale] = useState(0)
  const [isInventaireEnregistre, setIsInventaireEnregistre] = useState(false)
  const [isErreur, setIsErreur] = useState(false)

  const enregistrerUnInventaireNonCalcule = async () => {
    await enregistrerUnInventaireNonCalculeAction(nomEtablissement, nomInventaire, modelesSelectionnes())

    setIsInventaireEnregistre(true)
    setTimeout(() => {
      setIsInventaireEnregistre(false)
    }, tempsAlerte)
    router.refresh()
  }

  const lancerLeCalcul = async () => {
    setQuantiteGlobale(0)
    await creerUnInventaireAction(nomEtablissement, nomInventaire, modelesSelectionnes())

    const url = new URL('/indicateurs-cles', document.location.href)
    url.searchParams.append('nomEtablissement', nomEtablissement)
    url.searchParams.append('nomInventaire', nomInventaire)
    router.push(url.toString())
    router.refresh()
  }

  const enregistrerUnInventaire = async (event: SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    event.preventDefault()
    const quantiteAvantEnvoi = quantiteGlobale
    setIsErreur(false)

    try {
      // @ts-expect-error
      if (event.nativeEvent.submitter?.name === 'enregistrer') {
        await enregistrerUnInventaireNonCalcule()
      } else {
        await lancerLeCalcul()
      }
    } catch {
      // lancerLeCalcul() a désactivé le bouton de calcul : on le réactive pour permettre de réessayer.
      setQuantiteGlobale(quantiteAvantEnvoi)
      setIsErreur(true)
    }
  }

  useEffect(() => {
    const quantiteGlobale = modelesSelectionnes().reduce((quantiteAccumulee, modele): number => quantiteAccumulee + modele.quantite, 0)
    setQuantiteGlobale(quantiteGlobale)
  }, [])

  return {
    enregistrerUnInventaire,
    isErreur,
    isInventaireEnregistre,
    quantiteGlobale,
    setQuantiteGlobale,
  }
}
