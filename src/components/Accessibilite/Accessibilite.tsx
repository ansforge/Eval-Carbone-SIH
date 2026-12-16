import Link from 'next/link'
import { ReactElement } from 'react'

// To complete with the audit results once the RGAA audit is done.
export default function Accessibilite(): ReactElement {
  return (
    <>
      <h1 className="fw-bold">Déclaration d’accessibilité</h1>
      <p>
        L’Agence du Numérique en Santé s’engage à rendre ses services numériques accessibles, conformément à l’article 47 de la loi n° 2005-102 du 11 février
        2005.
      </p>
      <p>Cette déclaration d’accessibilité s’applique au service EvalCarbone SIH.</p>

      <h2>État de conformité</h2>
      <p>
        EvalCarbone SIH est <strong>non conforme</strong> avec le RGAA 4.1.2 (référentiel général d’amélioration de l’accessibilité). Le service n’a encore fait
        l’objet d’aucun audit de conformité.
      </p>

      <h2>Résultats des tests</h2>
      <p>
        En l’absence d’audit, aucun taux de conformité ne peut être publié. Un audit RGAA sera réalisé et cette déclaration sera mise à jour avec ses résultats.
      </p>

      <h2>Contenus non accessibles</h2>
      <p>
        La liste des contenus non accessibles sera établie par l’audit. Le service s’appuie sur le design system de l’Agence du Numérique en Santé, conçu pour
        être accessible, sans que cela garantisse à lui seul la conformité.
      </p>

      <h2>Établissement de cette déclaration d’accessibilité</h2>
      <p>Cette déclaration a été établie le 15 décembre 2026.</p>

      <h2>Retour d’information et contact</h2>
      <p>
        Si vous n’arrivez pas à accéder à un contenu ou à un service, vous pouvez{' '}
        <Link className="external-link" href="mailto:eval-carbone-sih@esante.gouv.fr">
          nous contacter
        </Link>{' '}
        pour être orienté vers une alternative accessible ou obtenir le contenu sous une autre forme.
      </p>

      <h2>Voies de recours</h2>
      <p>
        Si vous avez signalé un défaut d’accessibilité qui vous empêche d’accéder à un contenu ou à un service et que vous n’avez pas obtenu de réponse
        satisfaisante, vous êtes en droit de faire parvenir vos doléances ou une demande de saisine au Défenseur des droits. Plusieurs moyens sont à votre
        disposition :
      </p>
      <ul>
        <li>
          écrire un message au Défenseur des droits via son{' '}
          <a
            className="external-link"
            href="https://formulaire.defenseurdesdroits.fr/"
            rel="external noopener noreferrer"
            target="_blank"
            title="formulaire en ligne du Défenseur des droits (nouvelle fenêtre)"
          >
            formulaire en ligne
          </a>{' '}
          ;
        </li>
        <li>
          contacter{' '}
          <a
            className="external-link"
            href="https://www.defenseurdesdroits.fr/carte-des-delegues"
            rel="external noopener noreferrer"
            target="_blank"
            title="le délégué du Défenseur des droits dans votre région (nouvelle fenêtre)"
          >
            le délégué du Défenseur des droits dans votre région
          </a>{' '}
          ;
        </li>
        <li>envoyer un courrier par la poste (gratuit, ne pas mettre de timbre) : Défenseur des droits, Libre réponse 71120, 75342 Paris CEDEX 07.</li>
      </ul>
    </>
  )
}
