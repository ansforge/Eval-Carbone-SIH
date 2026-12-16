import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'

// Fermé par défaut : toute route exige une session, sauf celles listées ici. Ajouter une page publique = l'ajouter
// à cette liste, explicitement. Ce proxy ne vérifie que l'authentification : les droits (établissement, admin) se
// vérifient dans chaque server action et chaque page, via src/autorisations.ts. Une page publique ne l'est qu'en
// lecture (GET, HEAD) : un POST y est refusé sans session, qu'il porte l'en-tête next-action ou soit un envoi de
// formulaire que Next peut aussi traiter comme une server action.
export const routesPubliques: ReadonlySet<string> = new Set(['/', '/accessibilite', '/cgu', '/eco-conception', '/faq', '/mentions-legales', '/plan-du-site'])

// Le flux de connexion OIDC de next-auth : public pour toutes les méthodes, il reçoit des POST (signin, callback).
const prefixesPublicsToutesMethodes: ReadonlyArray<string> = ['/api/auth/']

const methodesDeLecture: ReadonlySet<string> = new Set(['GET', 'HEAD'])

const statutNonAutorise = 401

function isAccesPublic(request: NextRequest): boolean {
  const chemin = request.nextUrl.pathname

  if (prefixesPublicsToutesMethodes.some((prefixe) => chemin.startsWith(prefixe))) {
    return true
  }

  return routesPubliques.has(chemin) && methodesDeLecture.has(request.method) && !request.headers.has('next-action')
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  if (isAccesPublic(request)) {
    return NextResponse.next()
  }

  const token = await getToken({ req: request })

  if (token !== null) {
    return NextResponse.next()
  }

  if (!methodesDeLecture.has(request.method) || request.nextUrl.pathname.startsWith('/api/')) {
    return new NextResponse(null, { status: statutNonAutorise })
  }

  return NextResponse.redirect(new URL('/', request.url))
}

export const config = {
  matcher: [
    // Tout, sauf les fichiers statiques : bundles Next, optimisation d'images et contenu de public/.
    '/((?!_next/static|_next/image|img/|style/|svg-icons/|favicon.ico).*)',
  ],
}
