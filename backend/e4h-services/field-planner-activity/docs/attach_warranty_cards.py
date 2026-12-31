#!/usr/bin/env python3
"""Upload warranty card images to filestore and emit the eg_wf_document_v2 INSERTs for them.

Facilities already past APPROVED_BY_QC_SPOC have no WARRANTY_CARD rows: the document type did not
exist when their report was submitted. Documents only ever enter eg_wf_document_v2 through a
workflow transition, which would move the state, so the rows are written by the DBA instead - the
same split the INSTALLATION_REPORT_BOM backfill uses.

Nothing else has to change: the workflow search joins documents on processinstanceid without
filtering on active, so once the rows exist on the process instance that carries the report,
/installation-report/_regenerate picks them up and prints them.

Run this BEFORE the regeneration backfill.

Input layout - one directory per activity facility, images inside it, named so that their
alphabetical order is the order they should appear in:

    <images-dir>/
        a1b2c3d4-.../          <- activity facility id
            1-warranty-front.jpg
            2-warranty-back.jpg

Standard library only; no pip install needed.

    python3 attach_warranty_cards.py \
        --images-dir ./warranty-images \
        --documents ./dba-export.csv \
        --filestore-host https://<env> \
        --user-uuid <uuid of the operator> \
        --out-dir ./warranty-run

--documents is the DBA export already produced for the backfill: it must carry the columns
documentuid, processinstanceid and activity_facility_id. --existing takes an export of the
WARRANTY_CARD rows already in the table, so facilities that have some are left alone.
"""
import argparse
import csv
import io
import json
import mimetypes
import os
import re
import sys
import time
import urllib.error
import urllib.request
import uuid

UPLOAD_ENDPOINT = "/filestore/v1/files"
DOCUMENT_TYPE = "WARRANTY_CARD"
DOCUMENT_TABLE = "eg_wf_document_v2"
IMAGE_SUFFIXES = (".jpg", ".jpeg", ".png", ".pdf", ".webp", ".heic")

# Same guard as InstallationReportRegenerationService: every value concatenated into the script is
# an id or a file store id, so anything outside this set means the input is not what we think it is.
SQL_SAFE_VALUE = re.compile(r"^[A-Za-z0-9._:\-]+$")

RESULT_COLUMNS = ["activityFacilityId", "processInstanceId", "imageFile", "documentUid",
                  "fileStoreId", "rowId", "status", "error"]


def fail(message):
    print(f"error: {message}", file=sys.stderr)
    sys.exit(1)


def safe(label, value):
    if not value or not SQL_SAFE_VALUE.match(value):
        raise ValueError(f"unsafe value for {label}: {value!r}")
    return value


def read_csv_rows(path):
    """Read a CSV whose header case we do not control (psql, pgAdmin and DBeaver all differ)."""
    with open(path, newline="", encoding="utf-8-sig") as handle:
        for row in csv.DictReader(handle):
            yield {(key or "").strip().lower(): (value.strip() if isinstance(value, str) else value)
                   for key, value in row.items()}


def carrier_instances(path):
    """activity facility id -> process instance carrying its report, newest first when repeated."""
    carriers = {}
    for row in read_csv_rows(path):
        facility_id = row.get("activity_facility_id") or row.get("activityfacilityid")
        instance_id = row.get("processinstanceid")
        if not facility_id or not instance_id:
            continue
        created = int(row.get("createdtime") or 0)
        previous = carriers.get(facility_id)
        if previous is None or created > previous[1]:
            carriers[facility_id] = (instance_id, created)
    return {facility_id: instance for facility_id, (instance, _) in carriers.items()}


def instances_with_warranty(path):
    if not path:
        return set()
    return {row["processinstanceid"] for row in read_csv_rows(path)
            if row.get("processinstanceid")
            and (row.get("documenttype") or DOCUMENT_TYPE).upper() == DOCUMENT_TYPE}


def already_done(results_csv):
    if not os.path.exists(results_csv):
        return set()
    with open(results_csv, newline="", encoding="utf-8") as handle:
        return {(row["activityFacilityId"], row["imageFile"]) for row in csv.DictReader(handle)
                if row.get("status") == "UPLOADED"}


def facility_images(images_dir):
    """Directories named after an activity facility id, each holding that facility's images."""
    for facility_id in sorted(os.listdir(images_dir)):
        directory = os.path.join(images_dir, facility_id)
        if facility_id.startswith(".") or not os.path.isdir(directory):
            continue
        images = sorted(name for name in os.listdir(directory)
                        if not name.startswith(".")
                        and name.lower().endswith(IMAGE_SUFFIXES)
                        and os.path.isfile(os.path.join(directory, name)))
        yield facility_id, directory, images


def multipart_body(fields, filename, content):
    # The filename reaches a header, and it comes from a directory we did not create.
    header_name = filename.replace("\\", "_").replace('"', "_").replace("\r", "").replace("\n", "")
    content_type = mimetypes.guess_type(filename)[0] or "application/octet-stream"
    boundary = uuid.uuid4().hex
    body = io.BytesIO()
    for name, value in fields.items():
        body.write(f"--{boundary}\r\n".encode())
        body.write(f'Content-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode())
    body.write(f"--{boundary}\r\n".encode())
    body.write(f'Content-Disposition: form-data; name="file"; filename="{header_name}"\r\n'.encode())
    body.write(f"Content-Type: {content_type}\r\n\r\n".encode())
    body.write(content)
    body.write(f"\r\n--{boundary}--\r\n".encode())
    return boundary, body.getvalue()


def upload(args, path):
    with open(path, "rb") as handle:
        content = handle.read()
    if not content:
        raise ValueError("empty file")

    boundary, body = multipart_body({"tenantId": args.tenant_id, "module": args.module},
                                    os.path.basename(path), content)
    headers = {"Content-Type": f"multipart/form-data; boundary={boundary}"}
    if args.auth_token:
        headers["auth-token"] = args.auth_token

    request = urllib.request.Request(args.filestore_host.rstrip("/") + UPLOAD_ENDPOINT,
                                     data=body, headers=headers, method="POST")
    with urllib.request.urlopen(request, timeout=args.timeout) as response:
        payload = json.loads(response.read().decode("utf-8"))

    files = payload.get("files") or []
    if not files or not files[0].get("fileStoreId"):
        raise ValueError(f"no fileStoreId in filestore response: {str(payload)[:300]}")
    return files[0]["fileStoreId"]


def insert_statement(row, operator_uuid, now):
    return (f"INSERT INTO {DOCUMENT_TABLE}\n"
            "       (id, tenantid, active, documenttype, documentuid, processinstanceid,\n"
            "        filestoreid, createdby, lastmodifiedby, createdtime, lastmodifiedtime)\n"
            f"VALUES ('{safe('id', row['rowId'])}',\n"
            f"        '{safe('tenantId', row['tenantId'])}',\n"
            # The rows written by the workflow persister leave active NULL; these match them.
            "        NULL,\n"
            f"        '{DOCUMENT_TYPE}',\n"
            f"        '{safe('documentUid', row['documentUid'])}',\n"
            f"        '{safe('processInstanceId', row['processInstanceId'])}',\n"
            f"        '{safe('fileStoreId', row['fileStoreId'])}',\n"
            f"        '{operator_uuid}',\n"
            f"        '{operator_uuid}',\n"
            f"        {now},\n"
            f"        {now});")


def build_sql(rows, operator_uuid, now):
    script = io.StringIO()
    script.write(f"-- {DOCUMENT_TYPE} rows for installation reports submitted before the warranty\n")
    script.write("-- card existed. Run this BEFORE /installation-report/_regenerate: the regeneration\n")
    script.write("-- reads these rows through the workflow search and prints the images it finds.\n")
    script.write(f"-- generated {time.strftime('%Y-%m-%d %H:%M:%S')} - {len(rows)} row(s)\n\n")

    script.write("-- ===== 1. insert =====\n\n")
    for facility_id in sorted({row["activityFacilityId"] for row in rows}):
        facility_rows = [row for row in rows if row["activityFacilityId"] == facility_id]
        script.write(f"-- {facility_id}: {len(facility_rows)} image(s) on process instance "
                     f"{facility_rows[0]['processInstanceId']}\n")
        for row in facility_rows:
            script.write(insert_statement(row, operator_uuid, now) + "\n")
        script.write("\n")

    script.write("-- ===== 2. verify =====\n")
    script.write("-- One row per image uploaded, each on the process instance that carries its report.\n\n")
    script.write(f"SELECT documentuid, filestoreid, processinstanceid, createdtime\n"
                 f"  FROM {DOCUMENT_TABLE}\n"
                 f" WHERE documenttype = '{DOCUMENT_TYPE}'\n"
                 f"   AND createdtime = {now}\n"
                 " ORDER BY processinstanceid, documentuid;\n\n")

    script.write("-- ===== 3. rollback =====\n")
    script.write("-- Uncomment to undo. The rows are new, so deleting them restores the previous state\n")
    script.write("-- exactly; the uploaded images stay in filestore, unreferenced.\n\n")
    script.write(f"-- DELETE FROM {DOCUMENT_TABLE}\n")
    script.write("--  WHERE id IN (\n")
    script.write(",\n".join(f"--        '{row['rowId']}'" for row in rows))
    script.write("\n--  );\n")
    return script.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--images-dir", required=True, help="one directory per activity facility id")
    parser.add_argument("--documents", required=True,
                        help="DBA export carrying documentuid, processinstanceid, activity_facility_id")
    parser.add_argument("--filestore-host", required=True, help="base URL, without /filestore/v1/files")
    parser.add_argument("--user-uuid", required=True, help="written to createdby / lastmodifiedby")
    parser.add_argument("--existing", help="export of the WARRANTY_CARD rows already in the table")
    parser.add_argument("--out-dir", default="warranty-run")
    parser.add_argument("--tenant-id", default="in")
    parser.add_argument("--module", default="Incident", help="filestore module tag")
    parser.add_argument("--timeout", type=int, default=120)
    parser.add_argument("--auth-token", default=os.environ.get("E4H_AUTH_TOKEN"),
                        help="only needed when filestore is reached through the gateway")
    args = parser.parse_args()

    if not os.path.isdir(args.images_dir):
        fail(f"--images-dir is not a directory: {args.images_dir}")
    try:
        operator_uuid = safe("--user-uuid", args.user_uuid)
    except ValueError as error:
        fail(str(error))

    carriers = carrier_instances(args.documents)
    if not carriers:
        fail(f"no activity_facility_id / processinstanceid pairs read from {args.documents}")
    skip = instances_with_warranty(args.existing)

    os.makedirs(args.out_dir, exist_ok=True)
    results_csv = os.path.join(args.out_dir, "warranty_cards.csv")
    sql_path = os.path.join(args.out_dir, "warranty_cards.sql")
    done = already_done(results_csv)

    rows = []
    failures = 0
    write_header = not os.path.exists(results_csv)
    with open(results_csv, "a", newline="", encoding="utf-8") as results_handle:
        writer = csv.DictWriter(results_handle, fieldnames=RESULT_COLUMNS, extrasaction="ignore")
        if write_header:
            writer.writeheader()

        for facility_id, directory, images in facility_images(args.images_dir):
            instance_id = carriers.get(facility_id)
            if instance_id is None:
                print(f"{facility_id}: SKIPPED - not in the document export")
                failures += 1
                writer.writerow({"activityFacilityId": facility_id, "status": "FAILED",
                                 "error": "activity facility not in --documents"})
                continue
            if instance_id in skip:
                # Re-inserting would print every warranty image twice in the regenerated PDF.
                print(f"{facility_id}: SKIPPED - already has {DOCUMENT_TYPE} rows")
                continue
            if not images:
                print(f"{facility_id}: SKIPPED - no image in {directory}")
                continue

            print(f"{facility_id}: {len(images)} image(s)")
            for index, image in enumerate(images, start=1):
                if (facility_id, image) in done:
                    print(f"    {image}: already uploaded")
                    continue
                row = {"activityFacilityId": facility_id, "processInstanceId": instance_id,
                       "imageFile": image, "tenantId": args.tenant_id,
                       "documentUid": f"WARRANTY-CARD-image-{index}",
                       "rowId": str(uuid.uuid4())}
                try:
                    row["fileStoreId"] = upload(args, os.path.join(directory, image))
                    row["status"] = "UPLOADED"
                    rows.append(row)
                    print(f"    {image}: {row['fileStoreId']}")
                except (urllib.error.URLError, ValueError, OSError) as error:
                    detail = error.read().decode("utf-8", "replace")[:300] if hasattr(error, "read") else str(error)
                    row.update({"status": "FAILED", "error": detail})
                    failures += 1
                    print(f"    {image}: FAILED - {detail}")
                writer.writerow(row)
                results_handle.flush()

    if rows:
        # One timestamp for the whole run, so the verify SELECT finds exactly these rows.
        now = int(time.time() * 1000)
        # Appended, not overwritten: a re-run that retries a few images must not drop the script
        # the earlier run produced. Each block is self-contained - insert, verify and rollback.
        with open(sql_path, "a", encoding="utf-8") as sql_handle:
            sql_handle.write(build_sql(rows, operator_uuid, now))
            sql_handle.write("\n")
        print(f"\nresults : {results_csv}")
        print(f"sql     : {sql_path}  ({len(rows)} row(s))")
    else:
        print(f"\nresults : {results_csv}\nno new upload, no SQL written")

    if failures:
        print(f"\n{failures} entry(ies) failed - inspect the error column, then re-run this script "
              f"to retry only those.")
        sys.exit(2)


if __name__ == "__main__":
    main()
