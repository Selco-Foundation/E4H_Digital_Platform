-- WARRANTY_CARD rows for installation reports submitted before the warranty
-- card existed. Run this BEFORE /installation-report/_regenerate: the regeneration
-- reads these rows through the workflow search and prints the images it finds.
-- generated 2026-12-09 11:06:03 - 3 row(s)

-- ===== 1. insert =====

-- c2f7e036-c871-4746-b848-27e68a4e721e: 3 image(s) on process instance e9bb01ac-858a-4c06-a834-49e7d9c4d13d
INSERT INTO eg_wf_document_v2
       (id, tenantid, active, documenttype, documentuid, processinstanceid,
        filestoreid, createdby, lastmodifiedby, createdtime, lastmodifiedtime)
VALUES ('74180f7a-29eb-4338-ba7d-2eba690f51f0',
        'in',
        NULL,
        'WARRANTY_CARD',
        'WARRANTY-CARD-image-1',
        'e9bb01ac-858a-4c06-a834-49e7d9c4d13d',
        'b57b9822-415a-4759-8a93-fa23a046fbe0',
        '2be2bec7-908d-4984-8368-cecda98fb961',
        '2be2bec7-908d-4984-8368-cecda98fb961',
        1796814363222,
        1796814363222);
INSERT INTO eg_wf_document_v2
       (id, tenantid, active, documenttype, documentuid, processinstanceid,
        filestoreid, createdby, lastmodifiedby, createdtime, lastmodifiedtime)
VALUES ('f3a05b10-7d92-40b9-a617-70f3b28722e1',
        'in',
        NULL,
        'WARRANTY_CARD',
        'WARRANTY-CARD-image-2',
        'e9bb01ac-858a-4c06-a834-49e7d9c4d13d',
        '02c6a30c-563c-41e0-bcb4-a6e97336c43c',
        '2be2bec7-908d-4984-8368-cecda98fb961',
        '2be2bec7-908d-4984-8368-cecda98fb961',
        1796814363222,
        1796814363222);
INSERT INTO eg_wf_document_v2
       (id, tenantid, active, documenttype, documentuid, processinstanceid,
        filestoreid, createdby, lastmodifiedby, createdtime, lastmodifiedtime)
VALUES ('38ec0143-9656-40e0-9f66-ffa742a6f0bb',
        'in',
        NULL,
        'WARRANTY_CARD',
        'WARRANTY-CARD-image-3',
        'e9bb01ac-858a-4c06-a834-49e7d9c4d13d',
        '9e85b6e8-25e3-4285-94d0-0539f1d5f373',
        '2be2bec7-908d-4984-8368-cecda98fb961',
        '2be2bec7-908d-4984-8368-cecda98fb961',
        1796814363222,
        1796814363222);

-- ===== 2. verify =====
-- One row per image uploaded, each on the process instance that carries its report.

SELECT documentuid, filestoreid, processinstanceid, createdtime
  FROM eg_wf_document_v2
 WHERE documenttype = 'WARRANTY_CARD'
   AND createdtime = 1796814363222
 ORDER BY processinstanceid, documentuid;

-- ===== 3. rollback =====
-- Uncomment to undo. The rows are new, so deleting them restores the previous state
-- exactly; the uploaded images stay in filestore, unreferenced.

-- DELETE FROM eg_wf_document_v2
--  WHERE id IN (
--        '74180f7a-29eb-4338-ba7d-2eba690f51f0',
--        'f3a05b10-7d92-40b9-a617-70f3b28722e1',
--        '38ec0143-9656-40e0-9f66-ffa742a6f0bb'
--  );

