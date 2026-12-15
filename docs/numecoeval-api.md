# Passer par l'API de NumEcoEval plutôt que par sa base

L'application lit et écrit encore directement dans les tables de NumEcoEval (Prisma,
`src/schema.prisma`). Toute montée de version de NumEcoEval peut donc la casser sans prévenir ; la CI
le détecte désormais pour le schéma (voir [migrations/README.md](../migrations/README.md)), pas pour le
comportement.

L'objectif : zéro accès direct aux tables de NumEcoEval. Ce document liste ce qui reste et la route
à demander aux mainteneurs de NumEcoEval pour chaque accès (contact :
numerique-ecologie@developpement-durable.gouv.fr, dépôt sur la forge GitLab du ministère).
Relevé sur NumEcoEval 2.2.1.

## Déjà passé par l'API

| Accès                                        | Route NumEcoEval              |
| -------------------------------------------- | ----------------------------- |
| Types d'équipement (`ref_type_item`)         | `GET /referentiel/typesItem`  |
| Statut d'un inventaire (lecture et écriture) | `GET /entrees/calculs/statut` |
| Import d'un inventaire, calcul, référentiels | déjà par l'API à l'origine    |

## Ce qui reste, et la route à demander

| Accès direct                                                           | Code                                                                       | Route à demander |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------- |
| Supprimer un inventaire (3 tables)                                     | `supprimerUnInventaireRepository`                                          | 1                |
| Renommer un inventaire (3 tables)                                      | `modifierLeNomInventaireRepository`                                        | 2                |
| Remplacer un inventaire par un nouvel import (suppression + renommage) | `enregistrerUnInventaireNonCalculeRepository`                              | 1 et 2, ou 6     |
| Lister les inventaires d'un établissement, ou tous (admin)             | `recupererLesInventaires*Repository`, `isLeNomInventaireUtiliseRepository` | 3                |
| Lire les équipements d'un inventaire                                   | `recupererLesModelesRepository`                                            | 4                |
| Lire les indicateurs d'un inventaire, ou de tous (export CSV)          | `indicateursRepository.ts`                                                 | 5                |
| Lire les modèles du référentiel (`ref_correspondance_ref_eqp`)         | `typesEquipementsRepository.ts`                                            | 7                |

`ref_correspondance_type_equipement` appartient à l'application et reste en base (voir
[migrations/README.md](../migrations/README.md#tables-de-lapplication)).

## Routes à proposer

1. **Supprimer un lot** — `DELETE /entrees/lots/{nomLot}?nomOrganisation=` : ses données d'entrée
   (`en_*`) et ses indicateurs (`ind_*`), dans une seule transaction.
2. **Renommer un lot** — `PATCH /entrees/lots/{nomLot}?nomOrganisation=` avec `{ "nomLot": "…" }` :
   données d'entrée et indicateurs, dans une seule transaction ; refusé si le nouveau nom existe déjà,
   NumEcoEval identifiant un lot par son seul `nom_lot` (`findByNomLot`).
3. **Lister les lots** — `GET /entrees/lots?nomOrganisation=&page=&taille=` : nom, date du lot, dates de
   création et de mise à jour, statut du calcul. Remplacerait aussi l'appel de
   `GET /entrees/calculs/statut` par inventaire, mis en cache 10 s et qui répond 404 pour un lot sans
   équipement.
4. **Lire les équipements d'un lot** — `GET /entrees/lots/{nomLot}/equipementsPhysiques?nomOrganisation=`
   en JSON.
5. **Lire les indicateurs d'un lot** — `GET /indicateurs/lots/{nomLot}/equipementsPhysiques?nomOrganisation=`
   en JSON, colonnes fixes, avec un agrégat par type d'équipement et étape ACV (ce que fait
   aujourd'hui `groupBy` côté application). Les routes `GET /indicateur/*Csv` existantes ne
   conviennent pas : CSV, liste de colonnes libre.
6. **Import atomique** — que `POST /entrees/csv` n'enregistre rien quand il rejette des lignes, et
   qu'il réponde en erreur plutôt qu'en 200 avec un rapport d'erreurs. L'application contourne
   aujourd'hui ce comportement par un lot temporaire renommé ensuite.
7. **Lister les correspondances de modèles** — `GET /referentiel/correspondancesRefEquipement` en JSON
   (seul l'export CSV d'administration les liste aujourd'hui).

Et un comportement à corriger : en mode `SYNC`, `POST /entrees/calculs/soumission` ne met jamais à
jour `en_donnees_entrees.statut_traitement`. C'est ce qui obligeait l'application à écrire ce statut
elle-même.

Quand 1 à 5 existeront, `src/schema.prisma` ne décrira plus que `ref_correspondance_type_equipement`.
