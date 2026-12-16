import { Metadata } from 'next'
import { ReactElement } from 'react'

import { getProfilAtih } from '../../../authentification'
import PlanDuSite from '../../../components/PlanDuSite/PlanDuSite'

const title = 'Plan du site'
export const metadata: Metadata = {
  title,
}

export default async function Page(): Promise<ReactElement> {
  return <PlanDuSite profil={await getProfilAtih()} />
}
