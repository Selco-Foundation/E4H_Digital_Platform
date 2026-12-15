-- ===== batch 1 (1 document(s)) =====
-- Installation report backfill, generated 2026-12-09T12:12:54.282Z
-- 1 row(s) of eg_wf_document_v2 with documenttype = 'INSTALLATION_REPORT_BOM'.
-- Run the sections in order. Keep eg_wf_document_v2_bom_backup_20261209121254 until the new reports are
-- signed off: section 4 rolls back from it, and the superseded PDFs are still in filestore.

-- 1. SNAPSHOT
CREATE TABLE eg_wf_document_v2_bom_backup_20261209121254 AS
SELECT * FROM eg_wf_document_v2
 WHERE documentuid IN (
    'BOM-c2f7e036-c871-4746-b848-27e68a4e721e-1796116270543'
);

-- 2. UPDATE - every statement must report "UPDATE 1"
-- c2f7e036-c871-4746-b848-27e68a4e721e (Centre 5) : 594e35a3-82d7-43c2-ac23-79ad1b2b0c4b -> be437fdd-b4f1-4cf1-94f9-0e71de403c42
UPDATE eg_wf_document_v2
   SET filestoreid = 'be437fdd-b4f1-4cf1-94f9-0e71de403c42',
       lastmodifiedby = '2be2bec7-908d-4984-8368-cecda98fb961',
       lastmodifiedtime = 1796818374282
 WHERE documentuid = 'BOM-c2f7e036-c871-4746-b848-27e68a4e721e-1796116270543';

-- 3. VERIFY - expect 1 row(s), each filestoreid matching the new value above
SELECT documentuid, filestoreid, lastmodifiedtime
  FROM eg_wf_document_v2
 WHERE documentuid IN (
    'BOM-c2f7e036-c871-4746-b848-27e68a4e721e-1796116270543'
)
 ORDER BY documentuid;

-- 4. ROLLBACK - only if the new reports are rejected
-- UPDATE eg_wf_document_v2 d
--    SET filestoreid = b.filestoreid,
--        lastmodifiedby = b.lastmodifiedby,
--        lastmodifiedtime = b.lastmodifiedtime
--   FROM eg_wf_document_v2_bom_backup_20261209121254 b
--  WHERE d.id = b.id;


