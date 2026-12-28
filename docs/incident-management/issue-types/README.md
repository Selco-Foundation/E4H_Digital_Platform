# Ticket issue types and sub-types

The issue types a ticket can be raised with, one list per reporter:

| Channel | Who sees it | Entries |
|---|---|---|
| `HF` | Facility users | 31 |
| `CRM` | CRM users | 80 |
| `RMS` | Nobody; rms-service raises it | 1 (`BatteryDisconnected`) |

The `RMS` entry is stored in MDMS as a deprecated `CRM` entry. That hides it from users, while im-services
still accepts RMS tickets that use it. It must stay `active`.

`issue_types.json` is the source for both scripts. Priorities are read by im-services from the
`im_services_priority` table, not from MDMS. The migration `V20261229120000__issue_type_priorities.sql`
fills it with the same values, so a priority changed here needs a new migration too.

## Before running

1. im-services: if `V20261106120000` was applied in this environment, delete its row from the service's
   Flyway history table. The file no longer exists and Flyway stops on it.
2. Deploy im-services (with the priority migration) and sem-ui.
3. The MDMS schema `Incident.ServiceDefs` must accept `channel` and `order`. Script 1 stops if it
   doesn't. The API can't change a schema, so add them in the database:

   ```sql
   UPDATE eg_mdms_schema_definitions
   SET definition = jsonb_set(definition, '{properties}', (definition->'properties')
       || '{"channel": {"type": "string"}, "order": {"type": "integer"}}'::jsonb)
   WHERE code = 'Incident.ServiceDefs' AND tenantid = 'in';
   ```

   If `channel` is already declared with an `enum`, it must include `HF` and `CRM`.

Run the scripts soon after deploying: until then facility users see the old entries under the wrong types.

## Running

Both scripts only list the changes unless `--apply` is given, and can be run again safely.

They call the services directly through a port-forward, so no token is needed. Everything is written as
user `00000000-0000-0000-0000-000000000000`, which marks it in MDMS as added by a developer.

```sh
MDMS_URL=http://localhost:8285 python3 1_seed_service_defs.py            # review
MDMS_URL=http://localhost:8285 python3 1_seed_service_defs.py --apply

LOCALIZATION_URL=http://localhost:8088 python3 2_seed_localization.py    # review
LOCALIZATION_URL=http://localhost:8088 python3 2_seed_localization.py --apply
```

Once the new lists are checked in the app, script 1 has two clean-up options:

| Option | What it does |
|---|---|
| `--deprecate-others` | Marks every entry outside `issue_types.json` as deprecated, so it is no longer offered. Open tickets that use one can still be updated. |
| `--deactivate-components` | Turns off the `Incident.Component` records. Only after the sem-ui version that stops using them is deployed. |

## What to check

- Facility user: 8 components with their sub-types. A reinstallation request is saved with type `ADDITIONAL SUPPORT`.
- CRM user: only the new list.
- A new ticket gets the workflow of its priority (`Incident_High`, `Incident_Medium` or `Incident_Low`).
- An RMS alert still creates a ticket.

## Labels are shared

A label's key is `SERVICEDEFS.<CODE>`, without the issue type, so every entry with that code shows the
same text, including old entries that are not in `issue_types.json`. For example, old tickets with the
sub-type code `Burnt` (RMS Device, Change Over Switch) read "Burnt/Disconnected Cable" until they are migrated.
