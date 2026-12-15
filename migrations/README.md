# Migrations de données

## Pourquoi une migration manuelle

NumEcoEval gère seul le schéma de la base, à une table près (voir [Tables de l'application](#tables-de-lapplication)). Chaque service exécute son `schema.sql` à chaque
démarrage (`CREATE TABLE IF NOT EXISTS`, `ALTER … ADD COLUMN IF NOT EXISTS`) et Hibernate complète
en mode `update` : il n'y a ni Flyway ni Liquibase. Ces `schema.sql` sont pensés pour une base
vide.

Quand une montée de version laisse des trous sur une base existante, les opérations manuelles qui
les comblent vivent ici. Ne jamais lancer `prisma db push` ni `prisma migrate` sur ces bases : le
schéma appartient à NumEcoEval.

## Organisation

Un dossier par migration :

```
migrations/
└── <composant>-<version cible>/   ex. numecoeval-2.2.1
    ├── README.md     pourquoi, procédure, retour arrière, journal d'exécution
    ├── scripts/      SQL numérotés dans l'ordre d'exécution
    └── rehearsal/    copie locale de la prod pour répéter la migration (facultatif)
        └── dump/     dumps de prod — ignoré par git et par docker, jamais committé
```

Une migration passée en prod est un historique : on complète son journal d'exécution, on ne modifie
plus ses scripts.

- [numecoeval-2.2.1](numecoeval-2.2.1/README.md) — NumEcoEval 1.3.0 → 2.2.1

## Tables de l'application

Une seule table appartient à l'application, `ref_correspondance_type_equipement`. Elle vit dans la
même base que NumEcoEval, et son schéma est dans [`eval-carbone/`](eval-carbone/) : scripts SQL
numérotés, rejouables sans risque. `pnpm load_referentiels` et la CI les appliquent ; sur un nouvel
environnement, les lancer à la main dans l'ordre. Un changement de cette table se fait par un nouveau
script, jamais en modifiant un script déjà passé en prod.

## Le schéma vu par l'application

`src/schema.prisma` est écrit à la main. La CI démarre la version de NumEcoEval que fixe
`TAG` dans `.env.example`, applique `eval-carbone/`, puis `pnpm check:schema-numecoeval` vérifie
chaque table et chaque colonne que l'application lit ou écrit : existence, type compatible, et pas de
NULL possible là où le schéma Prisma n'en attend pas. Avant de monter de version NumEcoEval, changer
`TAG` et relancer la CI montre ce qui casse.
