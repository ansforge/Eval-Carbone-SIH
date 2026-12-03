# Migrations de données

## Pourquoi une migration manuelle

NumEcoEval gère seul le schéma de la base. Chaque service exécute son `schema.sql` à chaque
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
