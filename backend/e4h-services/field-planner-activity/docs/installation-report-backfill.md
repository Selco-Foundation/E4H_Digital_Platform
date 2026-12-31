# Backfill: regenerating installation report PDFs

The INSTALLATION_REPORT_BOM PDFs produced before the pdf-service templates were updated are
missing what the new templates render (report title, District row, UoM column, Asset Serial
Number section, warranty rows). They have to be regenerated and the new fileStoreIds swapped into
`eg_wf_document_v2`.

`fileStoreId` lives **only** in `eg_wf_document_v2`, and the workflow persister has no update
mapping for that table ([egov-workflow-v2-persister.yml](../../../core-services/egov-workflow-v2/src/main/resources/egov-workflow-v2-persister.yml)).
No service can change it. So the backend regenerates the PDFs and emits SQL; a DB administrator
runs the SQL.

## What a regenerated report does and does not recover

Everything the new template reads from the database comes back: facility, boundary, BOM, assets,
and the documents attached to the submission (installation images, asset handover, warranty card,
completion certificate).

**Answers that were never recorded stay empty.** The warranty-card rows of the Orientation
checklist (`*_warranty_cards_*_status` / `_remarks`) are filled by the mobile app. For an
installation completed before those questions existed, the section renders with empty values. The
backfill does not invent them — that is a decision for the field team, not for this job.

The warranty card **images** are a different matter: a facility approved before the document type
existed has no `WARRANTY_CARD` row at all. If the field team supplies the images, step 1b attaches
them so the regenerated PDF prints them.

Note also that the warranty rows are only in the **hybrid** and **ac_on_grid** format-configs.
`bom_ac_off_*` and `bom_dc_system` do not have them yet.

## Before running

1. Decide whether the warranty rows go into `bom_ac_off_*` and `bom_dc_system` too.
2. Deploy the final format-configs / data-configs **and restart pdf-service**: it loads
   `DATA_CONFIG_URLS` / `FORMAT_CONFIG_URLS` at startup only.
3. Deploy field-planner-activity with `activity.installation-report.regenerate.enabled=true`.
   Switch it back to `false` when the backfill is over.
4. If warranty card images are being supplied for these facilities, do step 1b before step 2.

## 1. Get the list of documents

```sql
-- Latest report per facility: a resubmitted facility has one row per submission, and only the
-- last one is what the UI serves.
WITH reports AS (
    SELECT d.documentuid,
           d.filestoreid,
           d.processinstanceid,
           d.createdtime,
           -- documentuid is BOM-<activityFacilityId>-<epochMillis>; the facility id is a UUID
           -- and holds dashes of its own, so split_part() would only return its first segment.
           substring(d.documentuid from '^BOM-(.*)-[0-9]+$') AS activity_facility_id
      FROM eg_wf_document_v2 d
     WHERE d.documenttype = 'INSTALLATION_REPORT_BOM'
)
SELECT DISTINCT ON (activity_facility_id)
       documentuid, filestoreid, processinstanceid, createdtime, activity_facility_id
  FROM reports
 ORDER BY activity_facility_id, createdtime DESC;
```

`documentuid` is shaped `BOM-<activityFacilityId>-<epochMillis>`. Do **not** filter on `active`:
it is `NULL` on these rows.

To regenerate **every** report, export the `documentuid` column, one per line, to
`document_uids.txt`. To regenerate only some facilities, go through step 1a.

## 1a. Keep only the wanted facilities

Skip this if every report is being regenerated.

[extract_document_uids.py](migration_docs_test_prod/extract_document_uids.py) looks up the
`documentuid` of each requested facility in the export of step 1. Put both inputs next to the
script, in `docs/migration_docs_test_prod/`:

| File | Content |
|---|---|
| `dba-export.csv` | the full result of the step 1 query, with its header row |
| `facility_ids.txt` | the activity facility ids to regenerate, one per line, quoted or not |

```bash
python3 docs/migration_docs_test_prod/extract_document_uids.py
```

It writes `document_uids.txt` in the same directory, overwriting the previous one, and prints the
counts:

```
95 facility id(s) -> 95 documentUid(s) dans document_uids.txt
```

The two numbers must match. Ids with no report in the export are listed under `ATTENTION` and left
out of `document_uids.txt`: check them before going on. They are activity facility ids
(`facility_activities.id`, a UUID), not facility codes such as `FAC/2026/16839`.

In steps 2 and 3, pass the path of this file to `--uids`.

## 1b. Attach the warranty card images

Skip this if no warranty card images are being supplied.

A facility approved before the warranty card existed has no `WARRANTY_CARD` row, so there is
nothing for the regeneration to print. Documents only enter `eg_wf_document_v2` through a workflow
transition, which would move the state of a facility already at `APPROVED_BY_QC_SPOC` — so the
images are uploaded to filestore by a script and the rows are inserted by the DBA, the same split
this backfill already uses.

Nothing in the regeneration changes: the workflow search joins documents on `processinstanceid`
without filtering on `active`, so once the rows exist on the process instance that carries the
report, `_regenerate` reads them and prints them.

[attach-warranty-cards.md](attach-warranty-cards.md) has the exports to ask the DBA for, the
directory layout the images go in, the flags and the behaviour on a re-run.

Hand `warranty_cards.sql` to the DBA and have it run **before** the regeneration of step 2 — the
rows have to exist when the PDF is rebuilt. Its rollback is a plain `DELETE` on the inserted ids;
no snapshot is needed because the rows are new.

One caveat: the order the images appear in the PDF follows the order the workflow search returns
them, which is not guaranteed. The rows written by the mobile app have the same property
(`image-37`, `image-39`, `image-38` on one instance in production). Check one regenerated PDF if
the order matters.

## 2. Dry run

```bash
export E4H_AUTH_TOKEN=...
python3 run_installation_report_backfill.py \
    --host https://<env>/activity \
    --uids document_uids.txt \
    --user-uuid <operator uuid> \
    --out-dir ./backfill-dry-run
```

This generates the PDFs (new files in filestore, nothing else written) and writes
`results.csv`, but returns **no SQL**. Open a handful of the `newFileStoreId` values — at least
one per systemType — and check the title, District row, UoM column, serial numbers and, where
applicable, the warranty section.

## 3. Real run

```bash
python3 run_installation_report_backfill.py \
    --host https://<env>/activity \
    --uids document_uids.txt \
    --user-uuid <operator uuid> \
    --out-dir ./backfill-run \
    --no-dry-run
```

Output: `results.csv` (one row per document) and `backfill.sql`.

The script is resumable — re-running it skips documents already `REGENERATED` in `results.csv`,
so a batch that failed can simply be retried. It splits the list into batches of 25 (the
endpoint's cap, since each document is a synchronous pdf-service round trip), and `backfill.sql`
holds one self-contained section per batch, each with its own backup table and its own rollback.

## 4. Hand `backfill.sql` to the DB administrator

Each section is: snapshot → updates → verification → rollback (commented out). Every `UPDATE`
targets one row by `documentuid` and must report `UPDATE 1`.

Keep the backup tables until the new reports are signed off: the rollback reads from them, and
the superseded PDFs are still in filestore, so the swap is fully reversible.

## Endpoint

```
POST {{activityBaseUrl}}/v1/activities/installation-report/_regenerate
```

```json
{
  "RequestInfo": { "...": "...", "userInfo": { "uuid": "<operator uuid>", "...": "..." } },
  "documentUids": ["BOM-cedf0d46-3b54-4657-9baa-f3c9f9c1111f-1793781603221"],
  "tenantId": "in",
  "dryRun": true
}
```

`dryRun` defaults to **true**: SQL is only returned when the caller sends `false` explicitly.
A document that fails never stops the batch — it comes back with `status: FAILED` and an `error`,
and it is left out of the SQL, so its current `fileStoreId` is untouched.

| Error code | Meaning |
|---|---|
| `INSTALLATION_REPORT_REGENERATE_DISABLED` | the config flag is off |
| `DOCUMENT_UIDS_BATCH_TOO_LARGE` | more than `max-batch-size` uids in one call |
| `USER_INFO_REQUIRED` | no `userInfo.uuid` to write to `lastmodifiedby` |
| `INVALID_DOCUMENT_UID` | not shaped `BOM-<activityFacilityId>-<epochMillis>` |
| `UNSAFE_SQL_VALUE` | a value that cannot go into a generated SQL literal |
| `REPORT_DOCUMENT_NOT_IN_WORKFLOW` | the uid is on no workflow transition of that facility |
| `FACILITY_NOT_FOUND` / `WORKFLOW_HISTORY_NOT_FOUND` | the facility or its history is gone |

## Which documents feed the regenerated PDF

Those of the **process instance that carries the report**, minus the report itself.

In the live flow, `request.getWorkflow().getDocuments()` is the set of the SUBMIT_REPORT_A/B
transition being performed; that same set is both rendered into the report and persisted under
that transition's `processinstanceid`. Reusing that `processinstanceid` therefore reproduces the
original input exactly. Taking the union of the whole history would mix in images from other
submissions.

`project_date` stays correct too: `BomPdfService#resolveProjectDate` freezes it to the last
SUBMIT_REPORT_* timestamp once the facility is approved, which every facility in this backfill is.
