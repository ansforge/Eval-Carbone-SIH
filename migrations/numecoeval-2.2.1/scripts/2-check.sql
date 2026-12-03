-- Read-only. Run after 1-before-upgrade.sql, and again once the 2.2.1 services are up.
--   psql "$DATABASE_URL" -f 2-check.sql

-- Expect 0 rows: an inventory name used by several establishments.
SELECT nom_lot, string_agg(nom_organisation, ' | ') AS etablissements
FROM en_donnees_entrees GROUP BY nom_lot HAVING count(DISTINCT nom_organisation) > 1;

-- Expect 0: inventories without an establishment (what an old front talking to 2.2.1 produces).
SELECT count(*) AS inventaires_sans_etablissement
FROM en_donnees_entrees WHERE nom_organisation IS NULL OR nom_organisation = '';

-- Expect 5.
SELECT count(*) AS colonnes_ajoutees FROM information_schema.columns
WHERE table_schema = current_schema()
  AND ((column_name = 'qualite' AND table_name IN ('en_data_center', 'en_equipement_physique', 'en_equipement_virtuel', 'en_application'))
    OR (column_name = 'description' AND table_name = 'ref_hypothese'));

-- Expect the two counts to be equal.
SELECT (SELECT count(*) FROM ref_type_equipement) AS ref_type_equipement,
       (SELECT count(*) FROM ref_type_item WHERE nom_organisation = '') AS ref_type_item;

-- Expect 0 rows: equipment whose type or model the referential doesn't know (hidden by the edit page,
-- dropped by a recalculation).
SELECT e.type, e.modele, count(*) AS lignes FROM en_equipement_physique e
WHERE NOT EXISTS (SELECT 1 FROM ref_type_item t WHERE t.type = e.type AND t.nom_organisation = '')
   OR NOT EXISTS (SELECT 1 FROM ref_correspondance_ref_eqp c WHERE c.modele_equipement_source = e.modele)
GROUP BY 1, 2;

-- Expect 0 rows: indicators charted under a type the referential doesn't know.
SELECT type_equipement, count(*) AS indicateurs FROM ind_indicateur_impact_equipement_physique i
WHERE NOT EXISTS (SELECT 1 FROM ref_type_item t WHERE t.type = i.type_equipement AND t.nom_organisation = '')
GROUP BY 1;

-- After the upgrade only, expect 4 rows: the primary keys that include nom_organisation.
SELECT conrelid::regclass AS table_name, conname FROM pg_constraint
WHERE contype = 'p' AND conname LIKE 'ref\_%\_org\_pkey' ORDER BY table_name ASC;
