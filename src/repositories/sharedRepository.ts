// NumEcoEval renvoie deux formes d’erreur : un ProblemDetail de Spring (detail) pour les 4xx levées avant ou par le contrôleur,
// et son propre ErreurRest (message) pour les 500.
type ErreurNumEcoEval = Readonly<{ detail?: string; message?: string }>

export async function erreurNumEcoEval(response: Response): Promise<Error> {
  const erreur = (await response.json()) as ErreurNumEcoEval
  return new Error(`Status: ${response.status}, Status text: ${erreur.detail ?? erreur.message}`)
}
