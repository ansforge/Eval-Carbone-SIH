import { PropsWithChildren, ReactElement } from 'react'

import { recupererConfigurationMatomo } from '../components/Matomo/configurationMatomo'
import MesureAudience from '../components/Matomo/MesureAudience'

import '../../public/style/style-ans.css'
import '../components/override.css'

export default async function Layout({ children }: PropsWithChildren): Promise<ReactElement> {
  const configurationMatomo = await recupererConfigurationMatomo()

  return (
    <html dir="ltr" lang="fr">
      <head>
        <meta content="IE=edge" httpEquiv="X-UA-Compatible" />
        <meta content="width=device-width,initial-scale=1" name="viewport" />
        <link href="./img/favicon.ico" rel="shortcut icon" type="image/x-icon" />
      </head>
      <body>
        <div className="body-wrapper">{children}</div>
        {configurationMatomo ? <MesureAudience configuration={configurationMatomo} /> : null}
      </body>
    </html>
  )
}
