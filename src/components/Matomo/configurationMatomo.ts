import { connection } from 'next/server'

export type ConfigurationMatomo = Readonly<{
  siteId: string
  url: string
}>

// Lue à chaque requête et non au build : la même image Docker sert dev et prod. Sans ces deux variables, rien n'est mesuré.
export async function recupererConfigurationMatomo(): Promise<ConfigurationMatomo | null> {
  await connection()

  const siteId = process.env.MATOMO_SITE_ID ?? ''
  const url = process.env.MATOMO_URL ?? ''

  return siteId === '' || url === '' ? null : { siteId, url }
}
