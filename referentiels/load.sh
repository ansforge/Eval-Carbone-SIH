#!/bin/bash

REFERENTIELS="criteres etapes hypotheses typeItem correspondanceRefEquipement facteursCaracterisation"

for referentiel in $REFERENTIELS; do
  curl -s -XPOST http://localhost:18080/referentiel/$referentiel/csv --form file=@input_ref/$referentiel.csv
  echo ""
done

docker exec -i postgresdb psql -U postgres -v ON_ERROR_STOP=1 postgres < ../migrations/eval-carbone/1-ref_correspondance_type_equipement.sql
docker exec -i postgresdb psql -U postgres postgres -c "TRUNCATE TABLE ref_correspondance_type_equipement"

docker cp input_ref/correspondanceTypeEquipement.csv postgresdb:/docker-entrypoint-initdb.d/correspondanceTypeEquipement.csv

docker exec -i postgresdb psql -U postgres postgres -c "\copy ref_correspondance_type_equipement FROM '/docker-entrypoint-initdb.d/correspondanceTypeEquipement.csv' DELIMITER ';' CSV HEADER"
