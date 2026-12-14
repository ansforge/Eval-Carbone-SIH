import * as navigation from 'next/navigation'
import { NextAuthOptions, Session, getServerSession } from 'next-auth'

import { checkIfNotConnected, getProfilAtih } from './authentification'

vi.mock('next-auth', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  default: vi.fn<() => unknown>(),
  getServerSession: vi.fn<() => Promise<Session | null>>(),
}))

// authOptions is not exported: read it from the NextAuth call made when the module loads, under the given environment
async function chargerLesOptions(env: Readonly<Record<string, string | undefined>>): Promise<NextAuthOptions> {
  vi.resetModules()
  for (const [cle, valeur] of Object.entries(env)) vi.stubEnv(cle, valeur)
  await import('./authentification')
  const { default: nextAuth } = await import('next-auth')

  return vi.mocked(nextAuth).mock.lastCall?.[0] as unknown as NextAuthOptions
}

function session(profileAtih: object): Session {
  return { expires: '', user: { profile_atih: profileAtih } } as Session
}

describe('authentification', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  describe('lire le profil ATIH', () => {
    it('quand je ne suis pas connecté alors mon profil est anonyme', async () => {
      // GIVEN
      vi.mocked(getServerSession).mockResolvedValueOnce(null)

      // WHEN
      const profil = await getProfilAtih()

      // THEN
      expect(profil).toStrictEqual({ isAdmin: false, isConnected: false, nomEtablissement: '' })
    })

    it('quand je suis connecté pour un établissement alors je ne suis pas admin et mon établissement porte son FINESS', async () => {
      // GIVEN
      vi.mocked(getServerSession).mockResolvedValueOnce(session({ entite: { finess: '00000001K', libelle: 'Hopital de Paris' }, niveau: 'ETABLISSEMENT' }))

      // WHEN
      const profil = await getProfilAtih()

      // THEN
      expect(profil).toStrictEqual({ isAdmin: false, isConnected: true, nomEtablissement: 'Hopital de Paris$$00000001K' })
    })

    it('quand je suis connecté au niveau national alors je suis admin', async () => {
      // GIVEN
      vi.mocked(getServerSession).mockResolvedValueOnce(session({ entite: { libelle: 'ATIH' }, niveau: 'NATIONAL' }))

      // WHEN
      const profil = await getProfilAtih()

      // THEN
      expect(profil).toStrictEqual({ isAdmin: true, isConnected: true, nomEtablissement: 'ATIH$$admin' })
    })

    it('quand je suis connecté à un niveau régional alors je ne suis pas admin', async () => {
      // GIVEN
      vi.mocked(getServerSession).mockResolvedValueOnce(session({ entite: { libelle: 'ARS' }, niveau: 'REGIONAL' }))

      // WHEN
      const profil = await getProfilAtih()

      // THEN
      expect(profil.isAdmin).toBe(false)
    })
  })

  describe('protéger une page connectée', () => {
    it('quand je ne suis pas connecté alors je suis redirigé vers l’accueil', async () => {
      // GIVEN
      vi.mocked(getServerSession).mockResolvedValueOnce(null)

      // WHEN
      await checkIfNotConnected()

      // THEN
      expect(navigation.redirect).toHaveBeenCalledWith('/')
    })

    it('quand je suis connecté alors je ne suis pas redirigé', async () => {
      // GIVEN
      vi.mocked(getServerSession).mockResolvedValueOnce(session({}))

      // WHEN
      await checkIfNotConnected()

      // THEN
      expect(navigation.redirect).not.toHaveBeenCalled()
    })
  })

  describe('callbacks', () => {
    it('quand je me connecte via Pasrel alors le jeton ne garde que l’établissement et le niveau du profil que j’ai sélectionné', async () => {
      // GIVEN
      const options = await chargerLesOptions({ MOCK_AUTH: undefined })
      const profilSelectionne = { autre: 'champ', entite: { finess: '2', libelle: 'B', ville: 'X' }, niveau: 'ETABLISSEMENT' }
      const profile = { profile_atih: { idProfilSelectionne: 1, profils: [{ entite: { finess: '1', libelle: 'A' } }, profilSelectionne] } }

      // WHEN
      // @ts-expect-error -- only the fields the callback reads
      const token = options.callbacks?.jwt?.({ profile, token: { email: undefined, name: undefined, picture: undefined, sub: 'id-pasrel' } })

      // THEN
      expect(token).toStrictEqual({ profile_atih: { entite: { finess: '2', libelle: 'B' }, niveau: 'ETABLISSEMENT' } })
    })

    it('quand je me connecte via le faux Pasrel alors le jeton garde le profil de l’utilisateur', async () => {
      // GIVEN
      const options = await chargerLesOptions({ MOCK_AUTH: undefined })
      const profilAtih = { entite: { libelle: 'ATIH' }, niveau: 'NATIONAL' }

      // WHEN
      // @ts-expect-error -- only the fields the callback reads
      const token = options.callbacks?.jwt?.({ token: { sub: 'mock-user' }, user: { id: 'mock-user', profile_atih: profilAtih } })

      // THEN
      expect(token).toStrictEqual({ profile_atih: profilAtih })
    })

    it('quand le jeton est rafraîchi sans connexion alors il est inchangé', async () => {
      // GIVEN
      const options = await chargerLesOptions({ MOCK_AUTH: undefined })

      // WHEN
      // @ts-expect-error -- only the fields the callback reads
      const token = options.callbacks?.jwt?.({ token: { profile_atih: 'existant' } })

      // THEN
      expect(token).toStrictEqual({ profile_atih: 'existant' })
    })

    it('quand la session est lue alors elle expose le profil du jeton', async () => {
      // GIVEN
      const options = await chargerLesOptions({ MOCK_AUTH: undefined })

      // WHEN
      // @ts-expect-error -- only the fields the callback reads
      const sessionLue = options.callbacks?.session?.({ session: { expires: '', user: {} }, token: { profile_atih: 'profil' } })

      // THEN
      expect(sessionLue).toStrictEqual({ expires: '', user: { profile_atih: 'profil' } })
    })
  })

  describe('fournisseur d’identité', () => {
    it('quand MOCK_AUTH est défini en production alors il est ignoré et Pasrel reste le seul fournisseur', async () => {
      // WHEN
      const options = await chargerLesOptions({ MOCK_AUTH: 'admin', NODE_ENV: 'production' })

      // THEN
      expect(options.providers).toHaveLength(1)
      expect(options.providers[0]).toMatchObject({ id: 'pasrel', type: 'oauth', wellKnown: 'https://connect-pasrel.atih.sante.fr/cas/oidc/.well-known' })
      expect(options.debug).toBe(false)
    })

    it.each([
      ['admin', { entite: { libelle: 'ATIH' }, niveau: 'NATIONAL' }],
      ['user', { entite: { finess: '000000000', libelle: 'Hôpital Mock' }, niveau: 'ETABLISSEMENT' }],
    ])('quand MOCK_AUTH=%s hors production alors le faux Pasrel connecte ce profil', async (mockAuth, profilAttendu) => {
      // GIVEN
      const options = await chargerLesOptions({ MOCK_AUTH: mockAuth, NODE_ENV: 'development' })

      // WHEN
      // NextAuth merges `options` over the provider's defaults at runtime, so the id we set lives there
      const provider = options.providers[0] as unknown as { options: { authorize: () => { profile_atih: object }; id: string }; type: string }

      // THEN
      expect(provider.type).toBe('credentials')
      expect(provider.options.id).toBe('pasrel')
      expect(provider.options.authorize().profile_atih).toStrictEqual(profilAttendu)
    })
  })
})
