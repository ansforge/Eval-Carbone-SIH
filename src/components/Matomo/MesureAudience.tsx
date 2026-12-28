'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { ConfigurationMatomo } from './configurationMatomo'
import { arreterLaMesure, mesurerLaPage } from './matomo'
import { useMesureAudience } from './useMesureAudience'

type MesureAudienceProps = Readonly<{
  configuration: ConfigurationMatomo
}>

export default function MesureAudience({ configuration }: MesureAudienceProps): null {
  const chemin = usePathname()
  const isAutorisee = useMesureAudience()
  const etaitAutorisee = useRef(false)

  useEffect(() => {
    if (isAutorisee) {
      mesurerLaPage(configuration, chemin)
    } else if (etaitAutorisee.current) {
      arreterLaMesure()
    }
    etaitAutorisee.current = isAutorisee
  }, [chemin, configuration, isAutorisee])

  return null
}
