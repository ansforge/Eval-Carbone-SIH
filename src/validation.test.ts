import { modelesSchema, nouveauNomInventaireSchema } from './validation'

describe('validation des paramètres des actions', () => {
  it('un nouveau nom d’inventaire doit avoir au moins 4 caractères', () => {
    expect(nouveauNomInventaireSchema.safeParse('abc').success).toBe(false)
    expect(nouveauNomInventaireSchema.safeParse('abcd').success).toBe(true)
  })

  const modele = { dureeDeVie: 5, heureUtilisation: 8, modele: 'Dell XPS', quantite: 15, type: 'Ordinateur portable' }

  it('un modèle saisi dans le formulaire est accepté', () => {
    expect(modelesSchema.safeParse([modele]).success).toBe(true)
  })

  it.each([
    { dureeDeVie: 0 },
    { heureUtilisation: 0 },
    { heureUtilisation: 25 },
    { quantite: 0 },
    { quantite: 1.5 },
    { modele: 'Dell;XPS' },
    { modele: 'Dell\nXPS' },
    { type: '' },
  ])('un modèle avec %o est refusé', (champ) => {
    expect(modelesSchema.safeParse([{ ...modele, ...champ }]).success).toBe(false)
  })
})
