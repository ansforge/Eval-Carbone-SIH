import { screen } from '@testing-library/react'
import * as navigation from 'next/navigation'

import PageInventaire from '../../app/(connecte)/(both)/inventaire/page'
import * as repositoryInventaires from '../../repositories/inventairesRepository'
import * as repositoryModeles from '../../repositories/modelesRepository'
import * as repositoryTypesEquipements from '../../repositories/typesEquipementsRepository'
import {
  FrozenDate,
  jeSuisUnUtilisateur,
  modeleModelFactory,
  referentielTypeEquipementModelFactory,
  renderComponent,
  spyNextNavigation,
} from '../../testShared'

describe('page inventaires', () => {
  describe('en tant qu’utilisateur', () => {
    it('quand le nom d’établissement n’est pas le même que le mien dans l’URL alors je n’y ai pas accès', async () => {
      // GIVEN
      jeSuisUnUtilisateur()

      const queryParams = {
        searchParams: Promise.resolve({
          nomEtablissement: 'Hopital de Bordeaux$$00000001J',
          nomInventaire: 'Centre hospitalier',
        }),
      }

      // WHEN
      const page = async () => renderComponent(await PageInventaire(queryParams))

      // THEN
      await expect(page).rejects.toThrow('NEXT_NOT_FOUND')
    })

    it('quand j’affiche la page alors j’affiche le formulaire', async () => {
      // GIVEN
      jeSuisUnUtilisateur()

      vi.stubGlobal('Date', FrozenDate)
      vi.spyOn(repositoryModeles, 'recupererLesModelesRepository').mockResolvedValueOnce([modeleModelFactory()])
      vi.spyOn(repositoryTypesEquipements, 'recupererLesReferentielsTypesEquipementsRepository').mockResolvedValueOnce([
        referentielTypeEquipementModelFactory(),
      ])

      // WHEN
      renderComponent(await PageInventaire(queryParams()))

      // THEN
      const titre = screen.getByRole('heading', { level: 2, name: 'Renseigner les équipements' })
      expect(titre).toBeInTheDocument()
    })

    it('quand j’affiche la page alors les heures d’utilisation sont obligatoires', async () => {
      // GIVEN
      jeSuisUnUtilisateur()

      vi.stubGlobal('Date', FrozenDate)
      vi.spyOn(repositoryModeles, 'recupererLesModelesRepository').mockResolvedValueOnce([modeleModelFactory()])
      vi.spyOn(repositoryTypesEquipements, 'recupererLesReferentielsTypesEquipementsRepository').mockResolvedValueOnce([
        referentielTypeEquipementModelFactory(),
      ])

      // WHEN
      renderComponent(await PageInventaire(queryParams()))

      // THEN
      const champHeure = screen.getByLabelText(/^Heures d’utilisation par jour \*/)
      expect(champHeure).toBeRequired()
    })

    it('quand le calcul échoue alors une alerte d’erreur apparaît, sans quitter la page, et je peux réessayer', async () => {
      // GIVEN
      jeSuisUnUtilisateur()

      // Acheté il y a plusieurs années : une durée de vie de 0 an bloquerait l’envoi du formulaire (min="1").
      vi.spyOn(repositoryModeles, 'recupererLesModelesRepository').mockResolvedValueOnce([modeleModelFactory({ dateAchat: new Date('2020-01-01') })])
      vi.spyOn(repositoryTypesEquipements, 'recupererLesReferentielsTypesEquipementsRepository').mockResolvedValueOnce([
        referentielTypeEquipementModelFactory(),
      ])
      vi.spyOn(navigation, 'useRouter').mockReturnValue(spyNextNavigation.useRouter)
      vi.spyOn(repositoryInventaires, 'creerUnInventaireRepository').mockRejectedValueOnce(new Error('Status: 500, Status text: NumEcoEval indisponible'))

      const { user } = renderComponent(await PageInventaire(queryParams()))

      // WHEN
      const [boutonCalculer] = screen.getAllByRole('button', { name: 'Calculer l’empreinte' })
      await user.click(boutonCalculer)

      // THEN
      const alerteErreur = await screen.findByRole('alert')
      expect(alerteErreur).toHaveTextContent('Une erreur est survenue')
      expect(alerteErreur).toHaveTextContent('L’inventaire n’a pas pu être enregistré ou calculé.')
      expect(spyNextNavigation.useRouter.push).not.toHaveBeenCalled()
      expect(boutonCalculer).toBeEnabled()
    })
  })

  it('quand il n’y a pas le nom d’inventaire dans l’URL alors je n’y ai pas accès', async () => {
    // GIVEN
    const queryParams = {
      searchParams: Promise.resolve({
        nomEtablissement: 'Hopital de Paris$$00000001K',
      }),
    }

    // WHEN
    const page = async () => renderComponent(await PageInventaire(queryParams))

    // THEN
    await expect(page).rejects.toThrow('NEXT_NOT_FOUND')
  })

  it('quand il n’y a pas le nom d’établissement dans l’URL alors je n’y ai pas accès', async () => {
    // GIVEN
    const queryParams = {
      searchParams: Promise.resolve({
        nomInventaire: 'Centre hospitalier',
      }),
    }

    // WHEN
    const page = async () => renderComponent(await PageInventaire(queryParams))

    // THEN
    await expect(page).rejects.toThrow('NEXT_NOT_FOUND')
  })
})

function queryParams(): { searchParams: Promise<{ nomEtablissement: string; nomInventaire: string }> } {
  return {
    searchParams: Promise.resolve({
      nomEtablissement: 'Hopital de Paris$$00000001K',
      nomInventaire: 'Centre hospitalier',
    }),
  }
}
