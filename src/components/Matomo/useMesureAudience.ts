import { useSyncExternalStore } from 'react'

const cle = 'mesure-audience'
const refus = 'refusee'
const evenementChangement = 'mesure-audience:changement'

export function useMesureAudience(): boolean {
  return useSyncExternalStore(sAbonner, isMesureAutorisee, () => false)
}

export function choisirLaMesureAudience(isAutorisee: boolean): void {
  try {
    if (isAutorisee) {
      window.localStorage.removeItem(cle)
    } else {
      window.localStorage.setItem(cle, refus)
    }
  } catch {
    // Stockage bloqué : isMesureAutorisee répond déjà non
  }
  window.dispatchEvent(new Event(evenementChangement))
}

function isMesureAutorisee(): boolean {
  try {
    return window.localStorage.getItem(cle) !== refus
  } catch {
    // Stockage bloqué : un refus ne pourrait pas être retenu, on ne mesure donc rien
    return false
  }
}

function sAbonner(onChangement: () => void): () => void {
  window.addEventListener(evenementChangement, onChangement)
  // Les autres onglets
  window.addEventListener('storage', onChangement)

  return () => {
    window.removeEventListener(evenementChangement, onChangement)
    window.removeEventListener('storage', onChangement)
  }
}
