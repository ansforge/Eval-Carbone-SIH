# Migration NumEcoEval 1.3.0 → 2.2.1

Passage du moteur de calcul NumEcoEval de la 1.3.0 à la 2.2.1 sur les bases de dev et de prod,
livré par la branche `feat/numecoeval-2.2.1`.

| Environnement     | Exécutée le  | Commit du chart (`deploy/3az`) | Tag de l'image front | Remarques                              |
| ----------------- | ------------ | ------------------------------ | -------------------- | -------------------------------------- |
| Répétition locale | _2026-12-01_ | —                              | —                    | copie de la base de prod du 2026-11-30 |
| Dev               | _AAAA-MM-JJ_ | _à compléter_                  | _à compléter_        |                                        |
| Prod              | _AAAA-MM-JJ_ | _à compléter_                  | _à compléter_        |                                        |

| Problème                                                                                                                                                                                                                                                          | Traité par                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `ref_type_item` remplace `ref_type_equipement` mais est créée vide : aucun type, donc le front ne liste aucun équipement et l'import rejette toutes les lignes                                                                                                    | `1-before-upgrade.sql` copie les types                                                         |
| Un inventaire est retrouvé par son seul `nom_lot` : un nom partagé par deux établissements peut faire passer l'inventaire de l'un chez l'autre                                                                                                                    | `1-before-upgrade.sql` les renomme en `"<nom> - <FINESS>"` (6 en prod)                         |
| `qualite` (4 tables `en_*`) et `ref_hypothese.description` n'existent que sur une installation neuve                                                                                                                                                              | `1-before-upgrade.sql` les ajoute (Hibernate le ferait probablement aussi)                     |
| Un ancien front qui parle à la 2.2.1 enregistre des inventaires sans établissement                                                                                                                                                                                | le front est arrêté pendant la bascule                                                         |
| Types et modèles renommés dans le référentiel à l'automne 2026 (écran d'admin) : les 619 lignes enregistrées sous les anciens noms sont masquées par la page d'édition, écartées par tout recalcul et affichées à part dans les graphiques — déjà le cas en 1.3.0 | `1-before-upgrade.sql` les renomme vers le modèle actuel qui a le même équipement de référence |

La 2.2.1 est aussi **destructive** au démarrage : elle supprime des colonnes et une table, et change
des clés primaires (qui incluent désormais `nom_organisation`). Redéployer la 1.3.0 ne défait rien
de tout cela, d'où la sauvegarde de l'étape 2 : c'est le seul retour arrière possible.

Problème connu des données de prod, sans lien avec la migration : les 7 équipements de référence
importés depuis « Resilio_db_2025_9 » (`commutateur-1`, `commutateur-2`, `modem-1`,
`server-blade-1`, `server-tower-1`, `TV-1`, `vm-1`) n'ont aucune valeur de facteur, donc toute ligne
qui les utilise finit en erreur, en 1.3.0 comme en 2.2.1. Les résultats déjà stockés ne bougent pas
tant que l'inventaire n'est pas recalculé. À corriger en réimportant ces facteurs ; ce qui reste vide :
`SELECT nom FROM ref_facteurcaracterisation GROUP BY nom HAVING count(valeur) = 0;`

Les référentiels de prod (types, facteurs, correspondances) ont été maintenus via l'écran d'admin et
sont conservés tels quels. Les CSV de `infra/roles/referential/files/input_ref/` en ont été
réexportés le 2026-11-30 pour les environnements locaux : ne pas les charger en prod, la base a
déjà les données.

## Contenu du dossier

```
numecoeval-2.2.1/
├── README.md                  ce document
├── scripts/
│   ├── 1-before-upgrade.sql   prépare la base, encore en 1.3.0 ; rejouable sans risque
│   └── 2-check.sql            lecture seule : vérifie le résultat, avant et après la montée de version
└── rehearsal/                 copie locale de la prod pour répéter la migration (voir plus bas)
    ├── docker-compose.yml
    ├── restore.sh
    └── dump/                  dumps de prod — ignoré par git et par docker
```

## Prérequis

- `feat/numecoeval-2.2.1` mergée dans `main`, et l'image `ghcr.io/ansforge/eval-carbone-sih:<sha7>`
  construite par la CI.
- Un accès `psql` aux bases de dev et de prod, noté `$DATABASE_URL` ci-dessous.
- Une fenêtre de maintenance annoncée : le site est indisponible de l'étape 1 à l'étape 5.

Dev et prod se déploient toutes deux depuis la branche `deploy/3az` de `eval-carbone-helm-chart`,
avec la synchronisation automatique d'Argo CD : un commit sur le chart atteint les deux
environnements en même temps. Chaque étape sur la base se fait donc sur **les deux** bases.

## Procédure

Les commandes se lancent depuis ce dossier.

1. **Arrêter le front** — commit sur `deploy/3az` :

   ```yaml
   frontend:
     replicaCount: 0
   ```

   Attendre qu'Argo CD ait synchronisé les deux environnements et que les pods du front aient disparu.

2. **Sauvegarder** chaque base, et vérifier que le dump se relit :

   ```sh
   pg_dump "$DATABASE_URL" -Fc -f eval-carbone-before-2.2.1.dump
   pg_restore -l eval-carbone-before-2.2.1.dump | grep -c 'TABLE DATA'   # 23 en prod
   ```

   Le dump reste hors du dépôt (`*.dump` est ignoré par git).

3. **Préparer la base**. La 1.3.0 continue de fonctionner sur le résultat, et relancer le script
   ne casse rien :

   ```sh
   psql "$DATABASE_URL" --single-transaction -v ON_ERROR_STOP=1 -f scripts/1-before-upgrade.sql
   psql "$DATABASE_URL" -f scripts/2-check.sql
   ```

   Attendu : 0 ligne, 0, 5, deux comptes égaux, 0 ligne deux fois, et encore aucune ligne pour la
   dernière requête.

4. **Monter les backends** — commit sur le chart : les 4 `backend.*.image.tag` de `"1-3-0"` à
   `"2-2-1"`. Attendre que les 4 pods soient Ready, puis relancer `scripts/2-check.sql` : mêmes
   résultats, plus les 4 clés `ref_*_org_pkey`.

5. **Démarrer le nouveau front** — commit sur le chart :

   ```yaml
   frontend:
     replicaCount: 1
     image:
       tag: "<sha7 du commit sur main>"
   ```

6. **Recette**, en utilisateur d'établissement puis en admin :
   - « Créer un inventaire » : la liste des types affiche les types de prod et leurs modèles ;
   - un inventaire existant affiche toujours ses indicateurs ;
   - créer un inventaire et le calculer, puis le dupliquer, le renommer et le supprimer ;
   - un nom déjà utilisé par un autre établissement est refusé ;
   - recalculer un inventaire existant : résultats à environ 0,1 % de la 1.3.0 (fabrication,
     distribution et fin de vie uniquement, car la durée de vie est désormais exacte). En choisir
     un dont tous les types existent aujourd'hui : les lignes portant un ancien nom de type
     (« Écran », « Serveur rack »…) sont écartées à l'import, comme elles le sont déjà en 1.3.0 ;
   - puis `scripts/2-check.sql` : toujours 0 inventaire sans établissement.

7. **Compléter le tableau** en haut de ce document.

## Retour arrière

1. Commit sur le chart : front `replicaCount: 0`, backends revenus à `"1-3-0"`, tag du front revenu
   au précédent.
2. Restaurer le dump dans un schéma vide :
   ```sh
   psql "$DATABASE_URL" -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'
   pg_restore --no-owner -d "$DATABASE_URL" eval-carbone-before-2.2.1.dump
   ```
   Si le rôle ne peut pas supprimer `public`, restaurer dans une nouvelle base vide et y pointer
   les services.
3. Front `replicaCount: 1`.

Tout ce qui a été enregistré après l'étape 5 est perdu : la 2.2.1 change des clés primaires et
supprime des colonnes, donc redéployer la 1.3.0 seule ne suffit pas.

## Répétition locale

`rehearsal/` monte une copie de la base de prod en local (PostgreSQL 15, comme en prod) avec les
4 services NumEcoEval 2.2.1 — ceux du dev local (`infra/roles/backend/files/docker-compose.yml`),
réglés par le `.env.example` racine — pour dérouler les étapes 3 et 4 sur de vraies données. Depuis
`rehearsal/`, et après `export COMPOSE_ENV_FILES=../../../.env.example` dans le même terminal :

1. Déposer **un seul** dump dans `dump/` : format custom (nom libre), ou `.sql` / `.sql.gz` en clair
   pris avec `--no-owner --no-acl`. Celui de l'étape 2 convient. Via `kubectl exec` ou
   `docker exec`, ne pas passer `-t` : un TTY corrompt la sortie binaire.
2. `docker compose up -d` : base + pgweb seulement. La commande rend la main une fois la
   restauration terminée (`docker compose logs -f postgresdb` pour suivre).
3. Dérouler la migration :
   ```sh
   docker compose exec postgresdb psql -U postgres --single-transaction -v ON_ERROR_STOP=1 -f /migrations/1-before-upgrade.sql
   docker compose exec postgresdb psql -U postgres -f /migrations/2-check.sql
   docker compose --profile numecoeval up -d   # prêt quand les 4 logs affichent "Started …Application"
   docker compose exec postgresdb psql -U postgres -f /migrations/2-check.sql
   ```
4. Explorer : pgweb sur http://localhost:8081, déjà connecté, ou
   `postgres://postgres:postgres@localhost:5433/postgres` pour psql, DBeaver ou le `DATABASE_URL`
   de l'app.

Pour repartir du dump intact — et toujours après une restauration en échec, qui ne se rejoue pas
sur le même volume :

```sh
docker compose --profile numecoeval down -v && docker compose up -d
```
