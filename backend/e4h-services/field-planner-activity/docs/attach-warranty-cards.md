# Running `attach_warranty_cards.py`

Uploads warranty card images to filestore and produces the `eg_wf_document_v2` INSERTs that attach
them to installation reports already approved. Run it **before**
`run_installation_report_backfill.py` — the rows have to exist when the PDF is rebuilt.

Why a script plus a DBA statement, and not an endpoint: documents only enter `eg_wf_document_v2`
through a workflow transition, which would move the state of a facility already at
`APPROVED_BY_QC_SPOC`, and the workflow persister has no mapping that writes a document on its own.
See [installation-report-backfill.md](installation-report-backfill.md) for the wider job.

Nothing else has to change. The workflow search joins documents on `processinstanceid` without
filtering on `active`, so `/installation-report/_regenerate` prints the rows as soon as they exist.

No install needed: system `python3`, standard library only.

## 1. Get the two exports from the DBA

The carrier report per facility — the same query as step 1 of the backfill runbook:

```sql
WITH reports AS (
    SELECT d.documentuid,
           d.filestoreid,
           d.processinstanceid,
           d.createdtime,
           substring(d.documentuid from '^BOM-(.*)-[0-9]+$') AS activity_facility_id
      FROM eg_wf_document_v2 d
     WHERE d.documenttype = 'INSTALLATION_REPORT_BOM'
)
SELECT DISTINCT ON (activity_facility_id)
       documentuid, filestoreid, processinstanceid, createdtime, activity_facility_id
  FROM reports
 ORDER BY activity_facility_id, createdtime DESC;
```

The `WARRANTY_CARD` rows already in the table, so facilities that have some are left alone:

```sql
SELECT id, tenantid, documenttype, documentuid, filestoreid, processinstanceid, createdtime
  FROM eg_wf_document_v2
 WHERE documenttype = 'WARRANTY_CARD';
```

Export both to CSV — `dba-export.csv` and `existing_warranty_cards.csv`. Header case and quoting
do not matter; the script normalises them (psql, pgAdmin and DBeaver all differ).

## 2. Lay out the images

One directory per activity facility, named with its id. Images are uploaded in the alphabetical
order of their filenames, so prefix them with a number when the order matters:

```
warranty-images/
    a1b2c3d4-e5f6-.../          <- activity facility id
        1-warranty-front.jpg
        2-warranty-back.jpg
    b5c6d7e8-.../
        1-warranty.pdf
```

Accepted suffixes: `.jpg .jpeg .png .pdf .webp .heic`. A directory whose id is not in the export is
reported as `FAILED` rather than skipped silently.

## 3. Reach filestore

Locally, through a port-forward — no token needed:

```bash
kubectl port-forward -n egov svc/egov-filestore 8282:8080
```

Through the gateway, pass `--filestore-host https://<env>` and the token:

```bash
export E4H_AUTH_TOKEN=<auth token>
```

## 4. Run it

```bash
python3 docs/attach_warranty_cards.py \
    --images-dir ./warranty-images \
    --documents ./dba-export.csv \
    --existing ./existing_warranty_cards.csv \
    --filestore-host http://localhost:8282 \
    --user-uuid <uuid of the operator> \
    --out-dir ./warranty-run
```

Start with a single facility directory and look at the output before running the whole set.

```
a1b2c3d4-...: 2 image(s)
    1-warranty-front.jpg: e81bb534-c5ad-4080-b6e5-29eda5e6b234
    2-warranty-back.jpg: 77c505f0-f0d2-4311-9b94-08bb6ab04a61
b5c6d7e8-...: SKIPPED - already has WARRANTY_CARD rows
c9d0e1f2-...: SKIPPED - not in the document export
```

| Flag | Default | Notes |
| --- | --- | --- |
| `--images-dir` | — | one directory per activity facility id |
| `--documents` | — | needs `documentuid`, `processinstanceid`, `activity_facility_id` |
| `--filestore-host` | — | base URL, without `/filestore/v1/files` |
| `--user-uuid` | — | written to `createdby` / `lastmodifiedby` |
| `--existing` | none | skips facilities that already have `WARRANTY_CARD` rows |
| `--out-dir` | `warranty-run` | holds `warranty_cards.csv` and `warranty_cards.sql` |
| `--tenant-id` | `in` | |
| `--module` | `Incident` | filestore module tag, as field-planner uses |
| `--timeout` | `120` | seconds, per upload |
| `--auth-token` | `$E4H_AUTH_TOKEN` | only through the gateway |

## 5. Hand the SQL over, then regenerate

`warranty_cards.sql` holds three sections: the INSERTs grouped per facility, a verify SELECT scoped
to the run's timestamp, and a commented-out `DELETE` rollback on the inserted ids. No snapshot is
needed — the rows are new, so deleting them restores the previous state exactly.

Read it, hand it to the DBA, and only then run `run_installation_report_backfill.py`.

## Behaviour worth knowing

- **Resumable.** Images already in `warranty_cards.csv` with status `UPLOADED` are not uploaded
  again, and each run appends its own self-contained block to `warranty_cards.sql` instead of
  overwriting it. A run that retries three images does not destroy the previous run's script.
- **Exit code 2** means some entries failed. The `error` column of the CSV says why; re-running
  retries only those.
- **Facilities with existing rows are skipped on purpose.** A second set of rows would print every
  warranty image twice in the regenerated PDF.
- **Carrier resolution.** When a facility has several submissions, the newest `createdtime` wins —
  the same rule as the `DISTINCT ON` in step 1.
- **Image order in the PDF** follows the order the workflow search returns the rows, which is not
  guaranteed. The rows the mobile app writes have the same property (`image-37`, `image-39`,
  `image-38` on one production instance). Check one regenerated PDF if the order matters.
