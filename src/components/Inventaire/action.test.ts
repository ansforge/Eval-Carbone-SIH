import { ZodError } from 'zod'

// Le contrôle d'accès est couvert par src/actionsServeur.test.ts : ici on ne teste que la validation
vi.mock('../../autorisations')

import * as repositoryInventaires from '../../repositories/inventairesRepository'
import { creerUnInventaireAction } from './action'

const modeles = [{ dureeDeVie: 5, heureUtilisation: 8, modele: 'Dell XPS', quantite: 15, type: 'Ordinateur portable' }]

describe('action créer un inventaire', () => {
  it('quand le nom est nouveau et trop court alors l’inventaire n’est pas créé', async () => {
    // GIVEN
    vi.spyOn(repositoryInventaires, 'isLeNomInventaireUtiliseRepository').mockResolvedValueOnce(false)
    const spy = vi.spyOn(repositoryInventaires, 'creerUnInventaireRepository')

    // WHEN
    const creation = creerUnInventaireAction('Hôpital$$000000000', 'abc', modeles)

    // THEN
    await expect(creation).rejects.toThrow(ZodError)
    expect(spy).not.toHaveBeenCalled()
  })

  it('quand le nom court est celui d’un inventaire existant alors il est recalculé', async () => {
    // GIVEN
    vi.spyOn(repositoryInventaires, 'isLeNomInventaireUtiliseRepository').mockResolvedValueOnce(true)
    const spy = vi.spyOn(repositoryInventaires, 'creerUnInventaireRepository').mockResolvedValueOnce()

    // WHEN
    await creerUnInventaireAction('Hôpital$$000000000', 'abc', modeles)

    // THEN
    expect(spy).toHaveBeenCalledWith('Hôpital$$000000000', 'abc', modeles)
  })
})
