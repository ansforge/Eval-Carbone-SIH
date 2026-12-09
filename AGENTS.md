<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Contrôle d'accès : trois couches, chacune a son rôle

Une server action est un endpoint public : elle s'appelle par un POST direct, sans passer par la page qui l'affiche.
Les route groups `(connecte)`, `(admin)`, `(utilisateur)` et les `notFound()` des pages ne protègent **que l'affichage**.

1. **`src/autorisations.ts` — obligatoire en première ligne de toute server action.** `exigerLeDroitSurLEtablissement`
   (l'action reçoit un `nomEtablissement`), `exigerUnAdmin` (référentiels, données de tous les établissements) ou
   `exigerUnProfilConnecte` (rien d'autre). Le `nomEtablissement` envoyé par le navigateur ne fait jamais foi.
2. **`src/actionsServeur.test.ts` — découvre seul chaque fichier `'use server'`** et échoue si une action :
   - accepte un visiteur anonyme ;
   - accepte un utilisateur qui vise un autre établissement, ou refuse celui qui vise le sien (un contrôle branché sur
     le mauvais argument échoue ici) ;
   - ne prend aucun établissement sans être réservée aux admins ni déclarée dans `actionsOuvertesATousLesConnectes`
     (n'y ajouter une action que par un choix assumé en revue) ;
   - est déclarée en ligne dans un composant : chaque action vit dans un fichier `'use server'` dédié.

   Le test reconnaît un paramètre d'établissement à son nom : il doit contenir `etablissement` (`nomEtablissement`).

3. **`src/proxy.ts` — fermé par défaut.** Toute route exige une session, sauf `routesPubliques` (qui doit rester égale aux
   pages du groupe `(both)`, `src/proxy.test.ts` le vérifie) et le flux de connexion `/api/auth/*`. Une page publique ne
   l'est qu'en lecture (GET, HEAD) : tout POST sans session est refusé. Il ne contrôle que l'authentification, jamais
   les droits : il ne remplace pas la couche 1.
