import Link from 'next/link'
import { ReactElement } from 'react'

import { ProfilAtih } from '../../authentification'

type PlanDuSiteProps = Readonly<{
  profil: ProfilAtih
}>

// Inventory pages need the inventory in the URL: they are reached from the inventory list.
export default function PlanDuSite({ profil }: PlanDuSiteProps): ReactElement {
  return (
    <>
      <h1 className="fw-bold">Plan du site</h1>
      <ul>
        <li>
          <Link href="/">Accueil</Link>
        </li>
        {profil.isConnected ? (
          <li>
            <Link href="/inventaires">Inventaires</Link>
            {profil.isAdmin ? null : (
              <ul>
                <li>
                  <Link href="/creer-un-inventaire">Créer un inventaire</Link>
                </li>
              </ul>
            )}
          </li>
        ) : null}
        {profil.isAdmin ? (
          <li>
            <Link href="/modifier-un-referentiel">Référentiels</Link>
          </li>
        ) : null}
        <li>
          <Link href="/faq">Foire aux questions</Link>
        </li>
        <li>
          <Link href="/accessibilite">Déclaration d’accessibilité</Link>
        </li>
        <li>
          <Link href="/eco-conception">Éco-conception</Link>
        </li>
        <li>
          <Link href="/mentions-legales">Mentions légales</Link>
        </li>
        <li>
          <Link href="/cgu">Conditions générales d’utilisation</Link>
        </li>
      </ul>
    </>
  )
}
