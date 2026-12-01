-- NumEcoEval 1.3.0 -> 2.2.1: run while 1.3.0 is still deployed, once the front is stopped.
-- Safe for 1.3.0 (it only adds things 1.3.0 ignores) and safe to run twice.
--   psql "$DATABASE_URL" --single-transaction -v ON_ERROR_STOP=1 -f 1-before-upgrade.sql

-- 1. Rename the inventories whose name is used by several establishments.
--    2.2.1 finds an inventory by nom_lot alone (findByNomLot().getFirst()) and rewrites its
--    nom_organisation, so a shared name can move an inventory to another establishment.
--    New name: "<name> - <FINESS>". Same three tables as modifierLeNomInventaireRepository.
CREATE TEMP TABLE renommage ON COMMIT DROP AS
SELECT DISTINCT nom_organisation, nom_lot,
       nom_lot || ' - ' || split_part(nom_organisation, '$$', 2) AS nouveau_nom
FROM en_donnees_entrees
WHERE nom_lot IN (SELECT nom_lot FROM en_donnees_entrees GROUP BY nom_lot HAVING count(DISTINCT nom_organisation) > 1);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM renommage r JOIN en_donnees_entrees d ON d.nom_lot = r.nouveau_nom)
     OR EXISTS (SELECT 1 FROM renommage GROUP BY nouveau_nom HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'A new inventory name is already taken, rename by hand: %',
      (SELECT string_agg(nom_organisation || ' / ' || nom_lot || ' -> ' || nouveau_nom, E'\n') FROM renommage);
  END IF;
END $$;

UPDATE en_donnees_entrees t SET nom_lot = r.nouveau_nom FROM renommage r
WHERE t.nom_organisation = r.nom_organisation AND t.nom_lot = r.nom_lot;
UPDATE en_equipement_physique t SET nom_lot = r.nouveau_nom FROM renommage r
WHERE t.nom_organisation = r.nom_organisation AND t.nom_lot = r.nom_lot;
UPDATE ind_indicateur_impact_equipement_physique t SET nom_lot = r.nouveau_nom FROM renommage r
WHERE t.nom_organisation = r.nom_organisation AND t.nom_lot = r.nom_lot;

SELECT nom_organisation, nom_lot AS ancien_nom, nouveau_nom FROM renommage ORDER BY nom_organisation ASC;

-- 2. Columns 2.2.1 only creates on a fresh install. Hibernate (generate-ddl) probably adds them
--    at startup too; adding them here doesn't depend on it.
ALTER TABLE en_data_center         ADD COLUMN IF NOT EXISTS qualite varchar(255);
ALTER TABLE en_equipement_physique ADD COLUMN IF NOT EXISTS qualite varchar(255);
ALTER TABLE en_equipement_virtuel  ADD COLUMN IF NOT EXISTS qualite varchar(255);
ALTER TABLE en_application         ADD COLUMN IF NOT EXISTS qualite varchar(255);
ALTER TABLE ref_hypothese          ADD COLUMN IF NOT EXISTS description varchar(255);

-- 3. ref_type_item replaces ref_type_equipement, but 2.2.1 creates it empty and copies nothing.
--    Copy the prod types now, so 2.2.1 never starts (and never caches) an empty table.
--    CREATE TABLE copied verbatim from api-referentiel 2.2.1 schema.sql, which then skips it.
CREATE TABLE IF NOT EXISTS ref_type_item
(
    "type"                    varchar(255) NOT NULL,
    categorie                 varchar(255) NULL,
    commentaire               varchar(255) NULL,
    duree_vie_defaut          float8       NULL,
    ref_conso_moyenne         varchar(255) NULL,
    serveur                   bool         NOT NULL,
    "source"                  varchar(255) NULL,
    ref_item_par_defaut       varchar(255) NULL,
    nom_organisation          varchar(255) NOT NULL,
    CONSTRAINT ref_type_item_pkey PRIMARY KEY (type, nom_organisation)
);

INSERT INTO ref_type_item (type, commentaire, duree_vie_defaut, serveur, source, ref_item_par_defaut, nom_organisation)
SELECT type, commentaire, duree_vie_defaut, serveur, source, ref_equipement_par_defaut, ''
FROM ref_type_equipement
ON CONFLICT DO NOTHING;

SELECT (SELECT count(*) FROM ref_type_equipement) AS ref_type_equipement,
       (SELECT count(*) FROM ref_type_item WHERE nom_organisation = '') AS ref_type_item;

-- 4. Old type and model names, renamed since in the referential through the admin screen. Lines still
--    using them are hidden by the edit page, dropped by any recalculation, and charted apart.
--    Each old model becomes the current model with the same reference equipment (old mapping:
--    correspondanceRefEquipement.csv on main). Applied only where the target exists in this
--    database's referential; 2-check.sql lists anything left.
CREATE TEMP TABLE anciens_noms (ancien_type, ancien_modele, type, modele) ON COMMIT DROP AS VALUES
  ('Commutateur réseau',           'Tous types de commutateur',    'Commutateur reseau',         'Commutateur modulaire'),        -- commutateur-1
  ('Écran',                        'Écran - 15 à 24 pouces',       'Ecran',                      'Ecran - 15 à 24 pouces'),       -- ecran-1
  ('Écran',                        'Écran - 25 à 34 pouces',       'Ecran',                      'Ecran - 25 à 34 pouces'),       -- ecran-2
  ('Écran',                        'Écran - 35 à 55 pouces',       'Ecran',                      'Ecran - 35 à 55 pouces'),       -- ecran-3
  ('Ordinateur fixe - sans écran', 'Tous types d’ordinateur fixe', 'Ordinateur fixe sans ecran', 'Tous types d''ordinateur fixe'), -- ordinateur-fixe-1
  ('Serveur rack',                 'Tous types de serveur rack',   'Serveurs',                   'Tous types de serveur "rack"'); -- serveur-rack-1

DELETE FROM anciens_noms n
WHERE NOT EXISTS (SELECT 1 FROM ref_type_item t WHERE t.type = n.type AND t.nom_organisation = '')
   OR NOT EXISTS (SELECT 1 FROM ref_correspondance_ref_eqp c WHERE c.modele_equipement_source = n.modele);

UPDATE en_equipement_physique e SET type = n.type, modele = n.modele FROM anciens_noms n
WHERE e.type = n.ancien_type AND e.modele = n.ancien_modele;
UPDATE ind_indicateur_impact_equipement_physique i SET type_equipement = n.type
FROM (SELECT DISTINCT ancien_type, type FROM anciens_noms) n
WHERE i.type_equipement = n.ancien_type;
