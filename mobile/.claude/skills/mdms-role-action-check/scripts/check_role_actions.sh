#!/usr/bin/env bash
# Read-only lookup of MDMS v2 action and role-action rows for API paths.
# Usage: check_role_actions.sh <pg-service> [--roles ROLE_A,ROLE_B] <api-path>...
# <pg-service> is a section in the developer's ~/.pg_service.conf (e.g. mdms_dev).
# SQL is fixed and runs in a READ ONLY transaction; arguments are only bound as values.
set -euo pipefail

usage() { sed -n '3,4p' "$0" | sed 's/^# //' >&2; exit 2; }

[ $# -ge 2 ] || usage
service=$1; shift
[[ $service =~ ^[A-Za-z0-9_-]+$ ]] || { echo "Invalid service name: $service" >&2; exit 2; }
roles=""
if [ "$1" = "--roles" ]; then
  [ $# -ge 3 ] || usage
  roles=$2; shift 2
fi
command -v psql >/dev/null || { echo "psql not found (install postgresql-client)" >&2; exit 3; }
paths=$(printf '%s\n' "$@")

PGCONNECT_TIMEOUT=10 psql "service=$service" -X -w -q -P pager=off -P null='-' \
  -v ON_ERROR_STOP=1 -v paths="$paths" -v roles="$roles" <<'SQL'
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '20s';

\echo '== connected to'
SELECT current_database() AS database, current_user AS db_user;

\echo '== access-control schema codes (active rows)'
SELECT schemacode, tenantid, count(*) AS rows
FROM eg_mdms_data
WHERE schemacode LIKE 'ACCESSCONTROL%' AND isactive
GROUP BY 1, 2 ORDER BY 1, 2;

\echo '== actions per requested path (no action_id = MISSING)'
WITH wanted AS (
  SELECT DISTINCT trim(p) AS path, lower(trim(both '/' from trim(p))) AS k
  FROM unnest(string_to_array(:'paths', E'\n')) p WHERE trim(p) <> ''
), actions AS (
  SELECT tenantid, isactive, data, data->>'id' AS id, data->>'url' AS url
  FROM eg_mdms_data WHERE schemacode = 'ACCESSCONTROL-ACTIONS-TEST.actions-test'
)
SELECT w.path AS requested, a.url AS stored_url, a.id AS action_id, a.tenantid, a.isactive,
       (SELECT count(*) FROM actions o WHERE o.id = a.id AND o.isactive) AS active_rows_with_id
FROM wanted w LEFT JOIN actions a ON lower(trim(both '/' from trim(a.url))) = w.k
ORDER BY 1, 3;

\echo '== roles mapped to those actions (no rolecode = UNMAPPED)'
WITH wanted AS (
  SELECT DISTINCT lower(trim(both '/' from trim(p))) AS k
  FROM unnest(string_to_array(:'paths', E'\n')) p WHERE trim(p) <> ''
), hits AS (
  SELECT DISTINCT a.data->>'id' AS id, a.data->>'url' AS url
  FROM eg_mdms_data a JOIN wanted w ON lower(trim(both '/' from trim(a.data->>'url'))) = w.k
  WHERE a.schemacode = 'ACCESSCONTROL-ACTIONS-TEST.actions-test'
)
SELECT h.url, h.id AS action_id, r.data->>'rolecode' AS rolecode, r.tenantid, r.isactive
FROM hits h LEFT JOIN eg_mdms_data r
  ON r.schemacode = 'ACCESSCONTROL-ROLEACTIONS.roleactions' AND r.data->>'actionid' = h.id
ORDER BY 1, 2, 3;

\echo '== intended roles (exists = f means the role is not defined)'
SELECT x.code, EXISTS (
  SELECT 1 FROM eg_mdms_data d
  WHERE d.schemacode = 'ACCESSCONTROL-ROLES.roles' AND d.isactive AND d.data->>'code' = x.code
) AS exists
FROM (SELECT DISTINCT trim(c) AS code FROM unnest(string_to_array(:'roles', ',')) c WHERE trim(c) <> '') x
ORDER BY 1;

\echo '== sibling actions in the same service (copy their shape)'
WITH services AS (
  SELECT DISTINCT lower(split_part(trim(both '/' from trim(p)), '/', 1)) AS s
  FROM unnest(string_to_array(:'paths', E'\n')) p WHERE trim(p) <> ''
), ranked AS (
  SELECT a.tenantid, a.data, row_number() OVER (PARTITION BY s.s ORDER BY a.createdtime DESC) AS n
  FROM eg_mdms_data a JOIN services s
    ON lower(split_part(trim(both '/' from trim(a.data->>'url')), '/', 1)) = s.s
  WHERE a.schemacode = 'ACCESSCONTROL-ACTIONS-TEST.actions-test' AND a.isactive
)
SELECT k.tenantid, k.data AS action, (
  SELECT string_agg(DISTINCT r.data->>'rolecode', ', ') FROM eg_mdms_data r
  WHERE r.schemacode = 'ACCESSCONTROL-ROLEACTIONS.roleactions' AND r.isactive
    AND r.data->>'actionid' = k.data->>'id'
) AS roles
FROM ranked k WHERE k.n <= 8;

\echo '== sample roleactions row'
SELECT tenantid, data FROM eg_mdms_data
WHERE schemacode = 'ACCESSCONTROL-ROLEACTIONS.roleactions' AND isactive
ORDER BY createdtime DESC LIMIT 1;

\echo '== highest action id (inactive rows included)'
SELECT max((data->>'id')::bigint) AS max_action_id FROM eg_mdms_data
WHERE schemacode = 'ACCESSCONTROL-ACTIONS-TEST.actions-test' AND data->>'id' ~ '^[0-9]{1,18}$';

ROLLBACK;
SQL
