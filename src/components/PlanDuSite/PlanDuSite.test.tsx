import { screen } from '@testing-library/react'

import PagePlanDuSite from '../../app/(both)/plan-du-site/page'
import * as authentification from '../../authentification'
import { jeSuisUnAdmin, jeSuisUnUtilisateur, renderComponent } from '../../testShared'

describe('page plan du site', () => {
  const liens = (): ReadonlyArray<string | null> => screen.getAllByRole('link').map((lien) => lien.getAttribute('href'))
  const pagesPubliques = ['/faq', '/accessibilite', '/eco-conception', '/mentions-legales', '/cgu']

  it('quand je suis déconnecté alors je ne vois que les pages publiques', async () => {
    // GIVEN
    vi.spyOn(authentification, 'getProfilAtih').mockResolvedValueOnce({ isAdmin: false, isConnected: false, nomEtablissement: '' })

    // WHEN
    renderComponent(await PagePlanDuSite())

    // THEN
    expect(screen.getByRole('heading', { level: 1, name: 'Plan du site' })).toBeInTheDocument()
    expect(liens()).toStrictEqual(['/', ...pagesPubliques])
  })

  it('quand je suis utilisateur alors je vois aussi mes inventaires et la création d’un inventaire', async () => {
    // GIVEN
    jeSuisUnUtilisateur()

    // WHEN
    renderComponent(await PagePlanDuSite())

    // THEN
    expect(liens()).toStrictEqual(['/', '/inventaires', '/creer-un-inventaire', ...pagesPubliques])
  })

  it('quand je suis admin alors je vois les inventaires et les référentiels, sans création d’inventaire', async () => {
    // GIVEN
    jeSuisUnAdmin()

    // WHEN
    renderComponent(await PagePlanDuSite())

    // THEN
    expect(liens()).toStrictEqual(['/', '/inventaires', '/modifier-un-referentiel', ...pagesPubliques])
  })
})
