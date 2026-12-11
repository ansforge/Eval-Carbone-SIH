import { RenderResult, render } from '@testing-library/react'
import { UserEvent, userEvent } from '@testing-library/user-event'
import { ClientSafeProvider } from 'next-auth/react'
import { ReactElement } from 'react'
import { Mock } from 'vitest'

import * as authentification from './authentification'
import { separator } from './configuration'
import { indicateurImpactEquipementModel, inventaireModel, modeleModel } from './generated/prisma/client'
import { EtapesAcv } from './presenters/sharedPresenter'
import { IndicateurImpactEquipementSommeModel } from './repositories/indicateursRepository'
import { ReferentielTypeEquipementModel } from './repositories/typesEquipementsRepository'

export function renderComponent(component: ReactElement): RenderResult & { user: UserEvent } {
  return {
    user: userEvent.setup(),
    ...render(component),
  }
}

export const textMatcher =
  (wording: string) =>
  (_: string, element: Element | null): boolean => {
    return element?.textContent === wording
  }

export const nomEtablissementFake = 'Hopital de Paris'

export function jeSuisUnAdmin(): string {
  const nomEtablissement = `${nomEtablissementFake}${separator}admin`

  stubProfil(true, nomEtablissement)

  return nomEtablissement
}

export function jeSuisUnUtilisateur(): string {
  const nomEtablissement = `${nomEtablissementFake}${separator}00000001K`

  stubProfil(false, nomEtablissement)

  return nomEtablissement
}

function stubProfil(isAdmin: boolean, nomEtablissement: string): void {
  vi.spyOn(authentification, 'getProfilAtih').mockResolvedValue({
    isAdmin,
    isConnected: true,
    nomEtablissement,
  })
}

export class FrozenDate extends Date {
  constructor() {
    super('1996-04-15T03:24:00')
  }
}

export const spyNextNavigation = {
  useRouter: {
    back: vi.fn(),
    bfcacheId: 'bfcache-id',
    forward: vi.fn(),
    prefetch: vi.fn(),
    push: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
  },
}

export const spyPasrel = {
  pasrel: {
    callbackUrl: 'http://localhost:3000/api/auth/callback/pasrel',
    id: 'pasrel',
    name: 'Pasrel',
    signinUrl: 'http://localhost:3000/api/auth/signin/pasrel',
    type: 'oauth',
  },
} as Record<'pasrel', ClientSafeProvider>

export function inventaireModelFactory(override?: Partial<inventaireModel>): inventaireModel {
  const date = new Date()

  return {
    dateCreation: date,
    dateInventaire: date,
    dateMiseAJour: date,
    id: 1,
    nomEtablissement: `${nomEtablissementFake}${separator}00000001K`,
    nomInventaire: 'mon super inventaire',
    statut: 'TRAITE',
    ...override,
  }
}

export function modeleModelFactory(override?: Partial<modeleModel>): modeleModel {
  const date = new Date()

  return {
    dateAchat: date,
    dateInventaire: date,
    id: 1,
    nom: 'Standard - bureautique - 13 pouces',
    nomEtablissement: 'Hopital de Bordeaux$$00000001J',
    nomInventaire: 'Centre hospitalier',
    quantite: 1,
    tauxUtilisation: 1,
    type: 'Ordinateur portable',
    ...override,
  }
}

export function referentielTypeEquipementModelFactory(override?: Partial<ReferentielTypeEquipementModel>): ReferentielTypeEquipementModel {
  return {
    dureeDeVie: 5,
    modeles: [
      {
        relationModeles: {
          nom: 'Standard - bureautique - 13 pouces',
        },
      },
    ],
    type: 'Ordinateur portable',
    ...override,
  }
}

export function indicateurImpactEquipementModelFactory(override?: Partial<indicateurImpactEquipementModel>): indicateurImpactEquipementModel {
  const date = new Date()

  return {
    conso_elec_moyenne: 1,
    critere: 'Climate change',
    dateInventaire: date,
    date_calcul: date,
    date_lot_discriminator: date,
    etapeAcv: EtapesAcv.distribution,
    impactUnitaire: 646.886,
    nomEtablissement: 'Hopital de Bordeaux$$00000001J',
    nomInventaire: 'Centre hospitalier',
    nom_entite: 'String',
    nom_entite_discriminator: 'String',
    nom_equipement: 'String',
    nom_organisation_discriminator: 'String',
    nom_source_donnee: 'String',
    nom_source_donnee_discriminator: 'String',
    quantite: 1,
    source: 'String',
    statutIndicateur: 'OK',
    statut_equipement_physique: 'String',
    trace: 'String',
    typeEquipement: 'Ordinateur portable',
    unite: 'String',
    version_calcul: 'String',
    ...override,
  }
}

export function indicateurImpactEquipementSommeModelFactory(override?: Partial<IndicateurImpactEquipementSommeModel>): IndicateurImpactEquipementSommeModel {
  return {
    _sum: {
      impactUnitaire: 646.886,
      quantite: 8,
    },
    etapeAcv: EtapesAcv.distribution,
    typeEquipement: 'Ordinateur portable',
    ...override,
  }
}

// Stands in for the Prisma client in repository tests: `vi.mock('./database', async () => ({ default: (await import('../testShared')).fauxPrisma() }))`.
// $transaction hands its callback a separate client, exposed as `transaction`, so a test can tell a write that ran inside the
// transaction from one that escaped it. Given an array of queries instead, it resolves them as Prisma does.
export function fauxPrisma(): object {
  const table = () => ({
    count: vi.fn(),
    createMany: vi.fn(),
    deleteMany: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    groupBy: vi.fn(),
    updateMany: vi.fn(),
  })
  const client = () => ({
    correspondanceTypeEquipementModeleModel: table(),
    indicateurImpactEquipementModel: table(),
    inventaireModel: table(),
    modeleModel: table(),
    referentielTypeEquipementModel: table(),
  })
  const transaction = client()

  return {
    ...client(),
    $transaction: vi.fn(async (requetes: ReadonlyArray<unknown> | ((client: unknown) => Promise<unknown>)) =>
      typeof requetes === 'function' ? requetes(transaction) : Promise.all(requetes),
    ),
    transaction,
  }
}

// Replaces the global fetch with a mock answering each call with the next response, in order.
export function stubFetch(...reponses: ReadonlyArray<Response>): Mock<typeof fetch> {
  const fetchMock = vi.fn<typeof fetch>()
  for (const reponse of reponses) fetchMock.mockResolvedValueOnce(reponse)
  vi.stubGlobal('fetch', fetchMock)

  return fetchMock
}
