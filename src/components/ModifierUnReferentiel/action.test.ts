import { ZodError } from 'zod'

// Le contrôle d'accès est couvert par src/actionsServeur.test.ts : ici on ne teste que la validation
vi.mock('../../autorisations')

import * as repositoryReferentiels from '../../repositories/referentielsRepository'
import { modifierUnReferentielAction } from './action'

function formulaire(fichier: File): FormData {
  const formData = new FormData()
  formData.append('fichierReferentiel', fichier)

  return formData
}

describe('action modifier un référentiel', () => {
  it('quand le fichier est un référentiel connu en CSV alors il est transmis au repository', async () => {
    // GIVEN
    const spy = vi.spyOn(repositoryReferentiels, 'modifierUnReferentielRepository').mockResolvedValueOnce()
    const fichier = new File(['cle;source;valeur'], 'hypotheses.csv', { type: 'text/csv' })

    // WHEN
    await modifierUnReferentielAction(formulaire(fichier))

    // THEN
    expect(spy).toHaveBeenCalledWith(fichier)
  })

  it.each([
    ['un nom de référentiel inconnu', new File(['a'], '../admin.csv', { type: 'text/csv' })],
    ['un type qui n’est pas du CSV', new File(['a'], 'hypotheses.csv', { type: 'application/x-msdownload' })],
    ['une taille de plus d’1 Mo', new File(['a'.repeat(1024 * 1024 + 1)], 'hypotheses.csv', { type: 'text/csv' })],
  ])('quand le fichier a %s alors il est refusé sans appel au repository', async (_, fichier) => {
    // GIVEN
    const spy = vi.spyOn(repositoryReferentiels, 'modifierUnReferentielRepository')

    // WHEN
    const modification = modifierUnReferentielAction(formulaire(fichier))

    // THEN
    await expect(modification).rejects.toThrow(ZodError)
    expect(spy).not.toHaveBeenCalled()
  })

  it('quand il n’y a pas de fichier alors la modification est refusée', async () => {
    // GIVEN
    const spy = vi.spyOn(repositoryReferentiels, 'modifierUnReferentielRepository')

    // WHEN
    const modification = modifierUnReferentielAction(new FormData())

    // THEN
    await expect(modification).rejects.toThrow(ZodError)
    expect(spy).not.toHaveBeenCalled()
  })
})
