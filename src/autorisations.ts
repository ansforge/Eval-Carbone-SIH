import { getProfilAtih, ProfilAtih } from './authentification'

// Une server action est un endpoint public : on l'appelle par un POST direct, sans passer par la page qui l'affiche.
// Ni les route groups, ni les layouts, ni le proxy ne la protègent. Toute action exportée d'un fichier 'use server'
// commence donc par l'un des trois contrôles ci-dessous. src/actionsServeur.test.ts le vérifie sur chaque action.

export class AccesRefuseError extends Error {
  public constructor(message: string) {
    super(message)
    this.name = 'AccesRefuseError'
  }
}

export async function exigerUnProfilConnecte(): Promise<ProfilAtih> {
  const profil = await getProfilAtih()

  if (!profil.isConnected) {
    throw new AccesRefuseError('Utilisateur non connecté')
  }

  return profil
}

export async function exigerUnAdmin(): Promise<ProfilAtih> {
  const profil = await exigerUnProfilConnecte()

  if (!profil.isAdmin) {
    throw new AccesRefuseError('Action réservée aux administrateurs')
  }

  return profil
}

// Le nomEtablissement reçu vient du navigateur : il ne fait jamais foi. Un admin agit sur tous les établissements,
// un utilisateur uniquement sur le sien.
export async function exigerLeDroitSurLEtablissement(nomEtablissement: string): Promise<ProfilAtih> {
  const profil = await exigerUnProfilConnecte()

  if (!profil.isAdmin && profil.nomEtablissement !== nomEtablissement) {
    throw new AccesRefuseError('Action non autorisée sur cet établissement')
  }

  return profil
}
