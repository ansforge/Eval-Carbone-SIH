/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { redirect } from 'next/navigation'
import NextAuth, { NextAuthOptions, Session, getServerSession } from 'next-auth'
import { JWT } from 'next-auth/jwt'
import CredentialsProvider from 'next-auth/providers/credentials'
import { OAuthConfig } from 'next-auth/providers/oauth'

import { separator } from './configuration'

type ProfilAtihBrut = Readonly<{
  entite: Readonly<{ finess?: string; libelle: string }>
  niveau: string
}>

type Profil = Readonly<{
  profile_atih: Readonly<{ idProfilSelectionne: number; profils: ReadonlyArray<ProfilAtihBrut> }>
  sub: string
}>

const pasrelProvider = {
  authorization: {
    params: { scope: 'openid profile_atih' },
  },
  clientId: process.env.PROVIDER_CLIENT_ID,
  clientSecret: process.env.PROVIDER_CLIENT_SECRET,
  id: 'pasrel',
  idToken: true,
  name: 'Pasrel',
  profile(profile: Profil) {
    return {
      id: profile.sub,
    }
  },
  type: 'oauth',
  wellKnown: 'https://connect-pasrel.atih.sante.fr/cas/oidc/.well-known',
} satisfies OAuthConfig<Profil>

// Local dev only: MOCK_AUTH=user|admin logs in without Pasrel. Never active in production.
const mockAuth = process.env.NODE_ENV !== 'production' ? process.env.MOCK_AUTH : undefined

const mockPasrelProvider = CredentialsProvider({
  authorize: () => ({
    id: 'mock-user',
    profile_atih:
      mockAuth === 'admin'
        ? { entite: { libelle: 'ATIH' }, niveau: 'NATIONAL' }
        : { entite: { finess: '000000000', libelle: 'Hôpital Mock' }, niveau: 'ETABLISSEMENT' },
  }),
  credentials: {},
  id: 'pasrel',
  name: 'Pasrel (mock)',
})

function profilMinimal({ entite: { finess, libelle }, niveau }: ProfilAtihBrut): ProfilAtihBrut {
  return { entite: finess === undefined ? { libelle } : { finess, libelle }, niveau }
}

const authOptions = {
  callbacks: {
    // À la connexion, le jeton est reconstruit plutôt qu'enrichi : il ne garde que ce que getProfilAtih lit, sans
    // l'identifiant de l'utilisateur (sub) que next-auth y met par défaut. Les CGU (article 6.2) décrivent ce contenu.
    jwt({ token, profile, user }): JWT {
      if (profile !== undefined) {
        const { idProfilSelectionne, profils } = (profile as unknown as Profil).profile_atih
        return { profile_atih: profilMinimal(profils[idProfilSelectionne]) }
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- user is only set at sign-in, despite its type
      } else if (user !== undefined && 'profile_atih' in user) {
        return { profile_atih: profilMinimal(user.profile_atih as ProfilAtihBrut) }
      }

      return token
    },
    session({ session, token }): Session {
      if (session.user !== undefined) {
        // @ts-expect-error
        session.user.profile_atih = token.profile_atih
      }

      return session
    },
  },
  debug: process.env.NODE_ENV !== 'production',
  providers: [mockAuth !== undefined ? mockPasrelProvider : pasrelProvider],
  theme: {
    brandColor: '#1d71b8',
    buttonText: '#fff',
    colorScheme: 'light',
  },
} satisfies NextAuthOptions

export const handler = NextAuth(authOptions)

export type ProfilAtih = Readonly<{
  isAdmin: boolean
  isConnected: boolean
  nomEtablissement: string
}>

export async function getProfilAtih(): Promise<ProfilAtih> {
  const niveauAdmin = 'NATIONAL'
  const session = await getServerSession(authOptions)

  if (!session) {
    return {
      isAdmin: false,
      isConnected: false,
      nomEtablissement: '',
    }
  }

  // @ts-expect-error
  const profilsAtih = session.user.profile_atih
  const numeroFiness = profilsAtih.entite.finess ?? 'admin'

  return {
    isAdmin: profilsAtih.niveau === niveauAdmin,
    isConnected: true,
    nomEtablissement: profilsAtih.entite.libelle + separator + numeroFiness,
  }
}

export async function checkIfNotConnected(): Promise<void> {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect('/')
  }
}
