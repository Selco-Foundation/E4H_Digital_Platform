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

Note also that the warranty rows are only in the **hybrid** and **ac_on_grid** format-configs.
`bom_ac_off_*` and `bom_dc_system` do not have them yet.

## Before running

1. Decide whether the warranty rows go into `bom_ac_off_*` and `bom_dc_system` too.
2. Deploy the final format-configs / data-configs **and restart pdf-service**: it loads
   `DATA_CONFIG_URLS` / `FORMAT_CONFIG_URLS` at startup only.
3. Deploy field-planner-activity with `activity.installation-report.regenerate.enabled=true`.
   Switch it back to `false` when the backfill is over.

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

Export the `documentuid` column, one per line, to `document_uids.txt`.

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
