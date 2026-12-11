import { File } from 'node:buffer'

import * as repositoryIndicateurs from '../../../repositories/indicateursRepository'
import { indicateurImpactEquipementModelFactory, jeSuisUnAdmin, jeSuisUnUtilisateur } from '../../../testShared'
import { GET } from './route'

describe('route exporter les inventaires', () => {
  it('quand je ne suis pas admin alors la route n’existe pas et aucun indicateur n’est lu', async () => {
    // GIVEN
    jeSuisUnUtilisateur()
    const spy = vi.spyOn(repositoryIndicateurs, 'recupererTousLesIndicateursImpactsEquipementsRepository')

    // WHEN
    const reponse = GET()

    // THEN
    await expect(reponse).rejects.toThrow('NEXT_NOT_FOUND')
    expect(spy).not.toHaveBeenCalled()
  })

  it('quand je suis admin alors je télécharge tous les indicateurs en CSV', async () => {
    // GIVEN
    // The route runs on Node, whose Response reads a Node File; jsdom's File would serialize as "[object File]"
    vi.stubGlobal('File', File)
    jeSuisUnAdmin()
    vi.spyOn(repositoryIndicateurs, 'recupererTousLesIndicateursImpactsEquipementsRepository').mockResolvedValueOnce([
      indicateurImpactEquipementModelFactory({ impactUnitaire: 12.5, nomInventaire: 'Centre hospitalier', quantite: 3 }),
    ])

    // WHEN
    const reponse = await GET()

    // THEN
    expect(reponse.headers.get('content-disposition')).toMatch(/^attachment; filename="EvalCarboneSIH_Inventaires_.+\.csv"$/)

    const [entete, ligne, ...reste] = (await reponse.text()).split('\n')
    expect(entete.split(';')).toHaveLength(23)
    expect(ligne.split(';')).toHaveLength(23)
    expect(ligne.split(';').slice(2, 4)).toStrictEqual(['Centre hospitalier', 'DISTRIBUTION'])
    expect(ligne.split(';').slice(10, 12)).toStrictEqual(['12.5', '3'])
    expect(reste).toStrictEqual([])
  })

  it('quand un champ texte commence par une formule alors il est neutralisé et ne déborde pas sur les cellules suivantes', async () => {
    // GIVEN
    vi.stubGlobal('File', File)
    jeSuisUnAdmin()
    vi.spyOn(repositoryIndicateurs, 'recupererTousLesIndicateursImpactsEquipementsRepository').mockResolvedValueOnce([
      indicateurImpactEquipementModelFactory({ nomInventaire: '=HYPERLINK("http://x")', typeEquipement: 'Ecran;=1+1' }),
    ])

    // WHEN
    const reponse = await GET()

    // THEN
    const ligne = (await reponse.text()).split('\n')[1]
    expect(ligne).toContain(';"\'=HYPERLINK(""http://x"")";')
    expect(ligne).toContain(';"Ecran;=1+1";')
  })
})
