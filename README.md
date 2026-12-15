# EvalCarbone SIH

## Prérequis

- Docker CE
- NodeJs (version dans `.nvmrc`)
- Corepack, qui n'est plus fourni avec Node depuis la v25 : `npm install -g corepack && corepack enable`

## Installation locale

- `pnpm install` (installe aussi le hook git `pre-push`)
- `pnpm prisma:generate` (génère le client Prisma dans `src/generated`, ignoré par git ; à relancer après une modification de `src/schema.prisma` ou une mise à jour de Prisma)
- `cp .env.example .env` (remplir les variables affectées par "A_REMPLIR")
- `pnpm start:db` (il se peut que le container Kafka ne se lance pas du premier coup, le relancer)
- `pnpm load_referentiels`
- `pnpm dev`

Les scripts d'installation des dépendances ne s'exécutent pas : pnpm les bloque tant qu'ils ne sont pas autorisés dans `allowBuilds` (`pnpm-workspace.yaml`). pnpm attend aussi un jour avant d'installer une version fraîchement publiée.

## NumEcoEval

- [Le code source](https://gitlab-forge.din.developpement-durable.gouv.fr/pub/numeco/m4g/numecoeval)
- [Swagger api-rest-referentiels](http://localhost:18080/swagger-ui/index.html)
- [Swagger api-rest-expositiondonneesentrees](http://localhost:18081/swagger-ui/index.html)
- [Swagger api-event-calculs](http://localhost:18085/swagger-ui/index.html)

## Déploiement

Chaque push sur `main` publie l'image `ghcr.io/ansforge/eval-carbone-sih:<sha court>` (`.github/workflows/ci.yml`).
Le déploiement sur Kubernetes passe par le [chart Helm](https://gitlab.esante.gouv.fr/ans/deploiement/helmchart/eval-carbone-helm-chart) : le tag déployé est `frontend.image.tag` dans ses fichiers de valeurs (`values.yaml`, et `values-dev.yaml` qui le surcharge), ArgoCD synchronise la branche `deploy/3az`.

Les variables d'environnement du frontend se règlent dans ce chart :

- Debugger Next-Auth : passer `frontend.env.NODE_ENV` à `development`.
- Certificats non vérifiés : le chart positionne `NODE_TLS_REJECT_UNAUTHORIZED=0`, NodeJS ne vérifie donc pas les certificats SSL lors des appels API.

### Schéma de la production

```mermaid
C4Context
title EvalCarbone SIH

Person(dsi, "DSI hospitalier")

Boundary(kube, "Cluster Kubernetes") {
  Boundary(ingress, "Ingress") {
    Container(ingress, "Ingress")
  }

  Boundary(eval-carbone-sih, "EvalCarbone SIH") {
    Container(front, "Frontend", "NextJs")
  }

  Boundary(num-eco-eval, "NumEcoEval") {
    Container(expositiondonneesentrees, "api-rest-expositiondonneesentrees", "Java")
    Container(referentiels, "api-rest-referentiels", "Java")
    Container(donneesentrees, "api-event-donneesentrees", "Java")
    Container(calculs, "api-event-calculs", "Java")
    Container(kafka, "Kafka", "kafka")
    Container(zookeeper, "Zookeeper", "zookeeper")
  }
}

ContainerDb(db, "Database", "PostgreSQL", "Hors chart Helm")

BiRel(dsi, ingress, "")

BiRel(kafka, zookeeper, "")

Rel(expositiondonneesentrees, db, "write")

BiRel(front, db, "write and read")
BiRel(ingress, front, "")
Rel(front, expositiondonneesentrees, "use", "Lancer le calcul et ajouter les équipements physiques")
```

## Configuration Plage

Plage est le service d'authentification.

- [Documentation pour créer un compte de test](https://atih.atlassian.net/wiki/spaces/PUBLIC/pages/2979692685/Plage)
- [Documentation technique](https://atih.atlassian.net/wiki/external/YjE4MTQzOGU0YTNmNDFjNDg3MDcxMjY4NThkMzYzNGE)

## NumEcoEval

L'application parle à NumEcoEval par son API, et encore directement à sa base pour une partie des
données : ce qui reste et les routes à demander sont dans [docs/numecoeval-api.md](docs/numecoeval-api.md).
Le schéma de la base et sa vérification en CI : [migrations/README.md](migrations/README.md).

## Les référentiels

Les CSV de `referentiels/` ne servent qu'au local (`pnpm load_referentiels`). En prod, les référentiels se mettent à jour depuis la page d'admin `/modifier-un-referentiel`.

A savoir lors d'une mise à jour des référentiels au format CSV :

- Les identifiants doivent être exactement les même, aucune typo (majuscule, caractère accentué,…), pas d'espaces en trop…
- Séparateur ";"
- Écrire les (types) équipements dans le même ordre

## Points d'attention pour le futur

- La mise à jour de NumEcoEval peut être douloureuse parce que
  - la plupart des appels se font directement sur la base de données (suppression, modification...) car les routes n'existent pas
  - il se peut que la base de données aura changé donc il faudra réécrire le front
- Idéalement, il faudrait utiliser le SaaS du Ministère de la Transition Ecologique (qui n'est pas encore en ligne à ce jour) et retirer la brique NumEcoEval mais voir le point numéro 1
- Avoir un système de monitoring de la base de données pour pouvoir la mettre à l'échelle s'il y a trop de données et pourrait faire ralentir l'application à long terme
- La base de données doit avoir un système de sauvegarde régulier
