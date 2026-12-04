'use client'

import { ReactElement } from 'react'

import { formaterLeNomEtablissement } from '../../presenters/sharedPresenter'
import AlerteErreur from '../sharedComponents/AlerteErreur'
import NomInventaire from '../sharedComponents/NomInventaire'
import { useModifierLeNomInventaire } from './useModifierLeNomInventaire'

type ModifierLeNomInventaireProps = Readonly<{
  ancienNomInventaire: string
  nomEtablissement: string
}>

export default function ModifierLeNomInventaire({ ancienNomInventaire, nomEtablissement }: ModifierLeNomInventaireProps): ReactElement {
  const { isDisabled, isErreur, isInvalid, modifierLeNomInventaire, modifierNouveauNomInventaire, nouveauNomInventaire } =
    useModifierLeNomInventaire(ancienNomInventaire)

  return (
    <div className="row justify-content-center">
      <div className="col-md-6 text-center">
        <h1 className="fw-bold">Modifier le nom d’inventaire</h1>
        <p className="fw-bold">Nom de l’inventaire actuel : {formaterLeNomEtablissement(ancienNomInventaire)}</p>
        {isErreur ? (
          <AlerteErreur marge={12}>
            <p>Le nom de l’inventaire n’a pas pu être modifié. Veuillez réessayer.</p>
          </AlerteErreur>
        ) : null}
        <form action="/inventaire" onSubmit={modifierLeNomInventaire}>
          <NomInventaire
            hasAsterisque={false}
            isInvalid={isInvalid}
            modifierNouveauNomInventaire={modifierNouveauNomInventaire}
            nomEtablissement={nomEtablissement}
            nouveauNomInventaire={nouveauNomInventaire}
          />
          <button className="btn btn--plain btn--primary" disabled={isDisabled} type="submit">
            Modifier
          </button>
        </form>
      </div>
    </div>
  )
}
