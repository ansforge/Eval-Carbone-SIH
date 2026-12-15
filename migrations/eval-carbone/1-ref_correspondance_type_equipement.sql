-- Table de l'application, pas de NumEcoEval : à quel type d'équipement appartient chaque équipement de référence.
-- Rejouable sans risque. Appliqué par `pnpm load_referentiels` et par la CI ; en dev et en prod, la table existe déjà.
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f 1-ref_correspondance_type_equipement.sql
CREATE TABLE IF NOT EXISTS ref_correspondance_type_equipement (
  type_equipement_id varchar(100) NOT NULL,
  equipement_id      varchar(100) NOT NULL
);
