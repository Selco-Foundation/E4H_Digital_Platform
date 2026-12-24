---
name: mdms-role-action-check
description: Check that every new or changed API has its MDMS action and role-action mappings, using read-only database lookups; prepare the missing entries for the developer to apply, then check again. Use whenever an API endpoint is added, renamed, re-pathed or called for the first time (mobile, web or backend), when a role gains access to an API, or when an API returns 401/403 for a logged-in user.
---

# MDMS role-action check

The gateway lets a role call an API only if MDMS has an **action** for its URL and a **roleaction** linking that action to the role. Missing rows show up as authorization errors after deploy.

**Claude only reads.** The developer applies every MDMS change. Never insert, update or delete MDMS rows, never call an MDMS `_create`/`_update` API, and query the database only through the script below.

## 1. List the APIs
From the task or the diff (`git diff develop...HEAD` plus uncommitted changes), collect each added or changed endpoint as the full gateway path, without host or query string:
- Mobile: paths in `lib/repositories/`, resolving constants such as `AssessmentApiPaths.serviceBase`.
- Backend: `server.servlet.context-path` + class mapping + method mapping.
- Renamed path: check both; the old action may still be needed by released app versions.

For each API, state which roles need it. Take them from the ticket or code (`lib/utils/role_login_resolver.dart` has the mobile role codes). If unclear, ask; don't guess who gets access.

## 2. Look up MDMS
Ask which environment to check if it isn't stated. Run from `mobile/`:

```bash
.claude/skills/mdms-role-action-check/scripts/check_role_actions.sh mdms_dev \
  --roles ENUMERATOR,FIELD_POC \
  /field-planner/assessment/v1/submission/queue/_search
```

`mdms_dev` is a service in the developer's own `~/.pg_service.conf`. If the connection fails, report the error and point to **Setup**. Don't read credential files (`~/.pgpass`, `~/.pg_service.conf`, `.env`, kubeconfigs) or look for another way in.

If the schema codes listed first differ from the ones in the script (`ACCESSCONTROL-ACTIONS-TEST.actions-test`, `ACCESSCONTROL-ROLEACTIONS.roleactions`, `ACCESSCONTROL-ROLES.roles`), stop and tell the developer: "missing" results would be false.

## 3. Report
One row per API and role:

| API | Role | Action (id) | Mapping | Result |
|---|---|---|---|---|

Results: `OK`, `ACTION MISSING`, `MAPPING MISSING`, `INACTIVE`, `ROLE MISSING`, `CHECK`. Use `CHECK` for:
- a stored URL that differs from the requested path in case or slashes
- several actions for one URL
- `active_rows_with_id` above 1: a mapping to that id grants every URL sharing it
- a tenant that differs from sibling rows
- a path with a variable segment: compare it with how siblings store theirs

Also mention roles that have access but aren't in the intended list. If everything is `OK`, say so and stop.

## 4. Prepare the missing entries
Give the developer JSON `data` objects, grouped by schema code, with the tenant to use:
- **Copy the field set and values' style from the sibling and sample rows** in the output, not from memory. Actions first, then roleactions.
- New action id: above `max_action_id`, and the same in every environment. Ask the developer to confirm it is free in the others.
- Action already exists: reuse its id and prepare only the roleaction.
- Inactive row: propose reactivating it, not adding a duplicate.
- Missing role: flag it; creating a role is the developer's decision.
- Only the roles agreed in step 1.

Typical shape, to be corrected against the real rows:

```json
{"id": 0, "name": "", "url": "/service/v1/_search", "displayName": "", "enabled": false, "serviceCode": "", "parentModule": "", "path": "", "orderNumber": 0}
{"rolecode": "ROLE_CODE", "actionid": 0, "actioncode": "", "tenantId": "in"}
```

The developer applies them through the Workbench or their usual MDMS process. **Stop and wait** until they say it's done.

## 5. Check again
Re-run the same command and show the updated table. Call it done only when every row is `OK`; otherwise list what is still missing. If rows are `OK` but the API still returns 401/403, suggest a fresh login and checking whether access-control or MDMS caches need a refresh.

State which environments were checked. Others (UAT, prod) need the same entries and their own check.

## Setup (developer, once per environment)
1. Install `psql`: `sudo apt install postgresql-client`
2. Add a service to `~/.pg_service.conf`, ideally with a SELECT-only database user:
   ```ini
   [mdms_dev]
   host=localhost
   port=5432
   dbname=<mdms database>
   user=<read-only user>
   ```
3. Put the password in `~/.pgpass` (`chmod 600`), never in the repo or chat.
4. Start the VPN or port-forward if the database needs one.
