import { push, trackAppRouter } from '@socialgouv/matomo-next'
import { act, screen } from '@testing-library/react'
import { usePathname } from 'next/navigation'

import { renderComponent } from '../../testShared'
import Cgu from '../Cgu/Cgu'
import { recupererConfigurationMatomo } from './configurationMatomo'
import MesureAudience from './MesureAudience'
import { choisirLaMesureAudience } from './useMesureAudience'

vi.mock('@socialgouv/matomo-next', () => ({ push: vi.fn<typeof push>(), trackAppRouter: vi.fn<typeof trackAppRouter>() }))
vi.mock('next/server', () => ({ connection: vi.fn<() => Promise<void>>() }))

const configuration = { siteId: '1', url: 'https://matomo.test' }

describe('mesure d’audience', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.mocked(usePathname).mockReturnValue('/inventaire')
    vi.mocked(trackAppRouter).mockClear()
  })

  it.each([
    { siteId: undefined, url: undefined },
    { siteId: '1', url: '' },
    { siteId: '', url: 'https://matomo.test' },
  ])('quand il manque une variable Matomo ($siteId, $url) alors la mesure est désactivée', async ({ siteId, url }) => {
    // GIVEN
    vi.stubEnv('MATOMO_SITE_ID', siteId)
    vi.stubEnv('MATOMO_URL', url)

    // WHEN
    const resultat = await recupererConfigurationMatomo()

    // THEN
    expect(resultat).toBeNull()
  })

  it('quand les deux variables Matomo sont présentes alors la mesure est activée', async () => {
    // GIVEN
    vi.stubEnv('MATOMO_SITE_ID', '1')
    vi.stubEnv('MATOMO_URL', 'https://matomo.test')

    // WHEN
    const resultat = await recupererConfigurationMatomo()

    // THEN
    expect(resultat).toStrictEqual(configuration)
  })

  it('quand j’affiche une page alors elle est mesurée et la provenance perd ses paramètres', () => {
    // GIVEN
    vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://esante.gouv.fr/outils?nom=secret#ancre')

    // WHEN
    renderComponent(<MesureAudience configuration={configuration} />)

    // THEN
    expect(trackAppRouter).toHaveBeenCalledOnce()
    const reglages = vi.mocked(trackAppRouter).mock.calls[0][0]
    expect(reglages).toMatchObject({ ...configuration, cleanUrl: true, pathname: 'http://localhost:3000/inventaire' })
    reglages.onInitialization?.()
    expect(push).toHaveBeenCalledWith(['setReferrerUrl', 'https://esante.gouv.fr/outils'])
  })

  it('quand la mesure démarre alors le suivi des liens est retiré, il enverrait le nom des inventaires', () => {
    // GIVEN
    renderComponent(<MesureAudience configuration={configuration} />)
    window._paq = [['enableLinkTracking'], ['setSiteId', '1']]

    // WHEN
    vi.mocked(trackAppRouter).mock.calls[0][0].onInitialization?.()

    // THEN
    expect(window._paq).toStrictEqual([['setSiteId', '1']])
  })

  it('quand je refuse la mesure avant le chargement de Matomo alors la page vue en attente ne part pas et les cookies sont supprimés', () => {
    // GIVEN
    renderComponent(<MesureAudience configuration={configuration} />)
    window._paq = [['setSiteId', '1'], ['trackPageView']]
    document.cookie = '_pk_id.1.test=visiteur; Path=/'

    // WHEN
    act(() => {
      choisirLaMesureAudience(false)
    })

    // THEN
    expect(window._paq).toStrictEqual([['setSiteId', '1'], ['disableCookies']])
    expect(document.cookie).not.toContain('_pk_')
  })

  it('quand j’ai refusé la mesure alors aucune page n’est mesurée', () => {
    // GIVEN
    window.localStorage.setItem('mesure-audience', 'refusee')

    // WHEN
    renderComponent(<MesureAudience configuration={configuration} />)

    // THEN
    expect(trackAppRouter).not.toHaveBeenCalled()
  })

  it('quand le navigateur bloque le stockage alors aucune page n’est mesurée', () => {
    // GIVEN
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })

    // WHEN
    renderComponent(<MesureAudience configuration={configuration} />)

    // THEN
    expect(trackAppRouter).not.toHaveBeenCalled()
  })

  it('quand je décoche puis recoche la case des CGU alors mon choix est retenu', async () => {
    // GIVEN
    const { user } = renderComponent(<Cgu />)
    const choix = screen.getByRole('checkbox', { name: 'Autoriser les cookies de mesure d’audience' })
    expect(choix).toBeChecked()

    // WHEN
    await user.click(choix)

    // THEN
    expect(choix).not.toBeChecked()
    expect(window.localStorage.getItem('mesure-audience')).toBe('refusee')

    await user.click(choix)
    expect(choix).toBeChecked()
  })
})
