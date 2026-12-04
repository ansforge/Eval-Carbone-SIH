'use client'

import { ReactElement } from 'react'

import { formaterLeNomEtablissement } from '../../presenters/sharedPresenter'
import AlerteErreur from '../sharedComponents/AlerteErreur'
import NomInventaire from '../sharedComponents/NomInventaire'
import { useDupliquerUnInventaire } from './useDupliquerUnInventaire'

type DupliquerUnInventaireProps = Readonly<{
  ancienNomInventaire: string
  nomEtablissement: string
}>

export default function DupliquerUnInventaire({ ancienNomInventaire, nomEtablissement }: DupliquerUnInventaireProps): ReactElement {
  const { creerUneSimulation, isDisabled, isErreur, isInvalid, modifierNouveauNomInventaire, nouveauNomInventaire } =
    useDupliquerUnInventaire(ancienNomInventaire)

  return (
    <div className="row justify-content-center">
      <div className="col-md-6 text-center">
        <h1 className="fw-bold">Dupliquer un inventaire</h1>
        <p className="fw-bold">pour l’établissement {formaterLeNomEtablissement(nomEtablissement)}</p>
        <p>
          En dupliquant l’inventaire, une copie de l’inventaire initial sera créée avec les mêmes équipements. Vous pourrez modifier ces équipement à
          posteriori.
        </p>
        {isErreur ? (
          <AlerteErreur marge={12}>
            <p>La duplication n’a pas pu aboutir. Vérifiez la liste des inventaires avant de réessayer.</p>
          </AlerteErreur>
        ) : null}
        <form action="/inventaire" onSubmit={creerUneSimulation}>
          <NomInventaire
            hasAsterisque={false}
            isInvalid={isInvalid}
            modifierNouveauNomInventaire={modifierNouveauNomInventaire}
            nomEtablissement={nomEtablissement}
            nouveauNomInventaire={nouveauNomInventaire}
          />
          <button className="btn btn--plain btn--primary" disabled={isDisabled} type="submit">
            Dupliquer
          </button>
        </form>
      </div>
    </div>
  )
}
