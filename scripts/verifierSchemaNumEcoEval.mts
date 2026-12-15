// Vérifie que src/schema.prisma, écrit à la main, correspond toujours à la base que crée NumEcoEval.
// Lit sur l'entrée standard les colonnes de la base, une par ligne : table<TAB>colonne<TAB>data_type<TAB>is_nullable.
//   psql "$DATABASE_URL" -At -F $'\t' -c "SELECT table_name, column_name, data_type, is_nullable FROM information_schema.columns
//     WHERE table_schema = current_schema()" | pnpm check:schema-numecoeval
import { readFileSync } from 'node:fs'

// Types Postgres que chaque type Prisma sait lire
const typesCompatibles: Readonly<Record<string, ReadonlyArray<string>>> = {
  Boolean: ['boolean'],
  DateTime: ['date', 'timestamp with time zone', 'timestamp without time zone'],
  Float: ['double precision', 'numeric', 'real'],
  Int: ['bigint', 'integer', 'smallint'],
  String: ['character', 'character varying', 'text'],
}

// Colonnes que NumEcoEval déclare NULL et que le schéma Prisma lit comme toujours remplies. NumEcoEval les remplit à chaque import
// et à chaque calcul ; seule une donnée écrite hors de ses API (ou un ancien front) y mettrait NULL, et la page qui la lit planterait.
// Une colonne qui devient NOT NULL doit sortir de la liste : le script le signale.
const nullTolere = new Set([
  'en_donnees_entrees.date_creation',
  'en_donnees_entrees.date_lot',
  'en_donnees_entrees.date_update',
  'en_donnees_entrees.nom_lot',
  'en_donnees_entrees.nom_organisation',
  'en_equipement_physique.date_achat',
  'en_equipement_physique.date_lot',
  'en_equipement_physique.modele',
  'en_equipement_physique.nom_lot',
  'en_equipement_physique.nom_organisation',
  'en_equipement_physique.quantite',
  'en_equipement_physique.type',
  'ind_indicateur_impact_equipement_physique.critere',
  'ind_indicateur_impact_equipement_physique.date_lot',
  'ind_indicateur_impact_equipement_physique.etapeacv',
  'ind_indicateur_impact_equipement_physique.nom_lot',
  'ind_indicateur_impact_equipement_physique.nom_organisation',
  'ind_indicateur_impact_equipement_physique.statut_indicateur',
  'ind_indicateur_impact_equipement_physique.type_equipement',
  // Clé de la correspondance dans le schéma Prisma ; depuis NumEcoEval 2.x, la clé primaire est (modele_equipement_source, nom_organisation)
  'ref_correspondance_ref_eqp.ref_equipement_cible',
])

type Colonne = Readonly<{ nullable: boolean; type: string }>
type ChampPrisma = Readonly<{ colonne: string; optionnel: boolean; table: string; type: string }>

function lireLaBase(entree: string): ReadonlyMap<string, Colonne> {
  return new Map(
    entree
      .split('\n')
      .filter((ligne): boolean => ligne !== '')
      .map((ligne): [string, Colonne] => {
        const [table, colonne, type, nullable] = ligne.split('\t')
        return [`${table}.${colonne}`, { nullable: nullable === 'YES', type }]
      }),
  )
}

function lireLeSchemaPrisma(schema: string): ReadonlyArray<ChampPrisma> {
  return [...schema.matchAll(/^model (\w+) \{\n([\s\S]*?)^\}/gm)].flatMap(([, modele, corps]): ReadonlyArray<ChampPrisma> => {
    const table = /@@map\("([^"]+)"\)/.exec(corps)?.[1] ?? modele

    return [...corps.matchAll(/^ {2}(\w+) (\w+)(\??)(.*)$/gm)]
      .filter(([, , type]): boolean => type in typesCompatibles)
      .map(([, champ, type, optionnel, attributs]): ChampPrisma => ({
        colonne: /@map\("([^"]+)"\)/.exec(attributs)?.[1] ?? champ,
        optionnel: optionnel === '?',
        table,
        type,
      }))
  })
}

function comparer(schema: string, entree: string): ReadonlyArray<string> {
  const base = lireLaBase(entree)
  const champs = lireLeSchemaPrisma(schema)

  const ecarts = champs.flatMap(({ colonne, optionnel, table, type }): ReadonlyArray<string> => {
    const cle = `${table}.${colonne}`
    const enBase = base.get(cle)

    if (enBase === undefined) return [`${cle} : absente de la base`]
    if (!typesCompatibles[type].includes(enBase.type)) return [`${cle} : ${enBase.type} en base, illisible en ${type}`]
    if (!optionnel && enBase.nullable && !nullTolere.has(cle)) return [`${cle} : NULL possible en base, obligatoire dans le schéma Prisma`]
    if (nullTolere.has(cle) && (optionnel || !enBase.nullable)) return [`${cle} : n'a plus d'écart de NULL, à retirer de nullTolere`]
    return []
  })

  const verifiees = new Set(champs.map(({ colonne, table }): string => `${table}.${colonne}`))
  const inconnues = [...nullTolere]
    .filter((cle): boolean => !verifiees.has(cle))
    .map((cle): string => `${cle} : dans nullTolere mais pas dans le schéma Prisma`)

  return [...ecarts, ...inconnues]
}

const ecarts = comparer(readFileSync('src/schema.prisma', 'utf8'), readFileSync(0, 'utf8'))

if (ecarts.length > 0) {
  process.stderr.write(`src/schema.prisma ne correspond plus à la base de NumEcoEval :\n${ecarts.map((ecart): string => `  - ${ecart}\n`).join('')}`)
  process.exit(1)
}
process.stdout.write('src/schema.prisma correspond à la base de NumEcoEval.\n')
