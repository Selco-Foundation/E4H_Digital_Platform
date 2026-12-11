-- WARRANTY_CARD rows for installation reports submitted before the warranty
-- card existed. Run this BEFORE /installation-report/_regenerate: the regeneration
-- reads these rows through the workflow search and prints the images it finds.
-- generated 2026-12-08 17:08:12 - 3 row(s)

-- ===== 1. insert =====

-- 59aecaad-6e63-4d96-8951-048903875aee: 3 image(s) on process instance f5cd96c6-0f51-43d8-9a98-1655901519a5
INSERT INTO eg_wf_document_v2
       (id, tenantid, active, documenttype, documentuid, processinstanceid,
        filestoreid, createdby, lastmodifiedby, createdtime, lastmodifiedtime)
VALUES ('da118835-0e8b-470a-bd2e-8fad054bcbe8',
        'in',
        NULL,
        'WARRANTY_CARD',
        'WARRANTY-CARD-image-1',
        'f5cd96c6-0f51-43d8-9a98-1655901519a5',
        '65e4cc88-7fee-4656-8629-06a363e9ef5a',
        '2be2bec7-908d-4984-8368-cecda98fb961',
        '2be2bec7-908d-4984-8368-cecda98fb961',
        1796749692783,
        1796749692783);
INSERT INTO eg_wf_document_v2
       (id, tenantid, active, documenttype, documentuid, processinstanceid,
        filestoreid, createdby, lastmodifiedby, createdtime, lastmodifiedtime)
VALUES ('10648f39-46a4-415c-99cb-b98f5853ef10',
        'in',
        NULL,
        'WARRANTY_CARD',
        'WARRANTY-CARD-image-2',
        'f5cd96c6-0f51-43d8-9a98-1655901519a5',
        '24674f88-2bee-4cec-8d5a-6585a785cb23',
        '2be2bec7-908d-4984-8368-cecda98fb961',
        '2be2bec7-908d-4984-8368-cecda98fb961',
        1796749692783,
        1796749692783);
INSERT INTO eg_wf_document_v2
       (id, tenantid, active, documenttype, documentuid, processinstanceid,
        filestoreid, createdby, lastmodifiedby, createdtime, lastmodifiedtime)
VALUES ('8dd6ff17-bf1d-4a25-9584-ceb079c35f86',
        'in',
        NULL,
        'WARRANTY_CARD',
        'WARRANTY-CARD-image-3',
        'f5cd96c6-0f51-43d8-9a98-1655901519a5',
        '7896711d-b0bf-4976-b2ba-cda5453035a4',
        '2be2bec7-908d-4984-8368-cecda98fb961',
        '2be2bec7-908d-4984-8368-cecda98fb961',
        1796749692783,
        1796749692783);

-- ===== 2. verify =====
-- One row per image uploaded, each on the process instance that carries its report.

SELECT documentuid, filestoreid, processinstanceid, createdtime
  FROM eg_wf_document_v2
 WHERE documenttype = 'WARRANTY_CARD'
   AND createdtime = 1796749692783
 ORDER BY processinstanceid, documentuid;

-- ===== 3. rollback =====
-- Uncomment to undo. The rows are new, so deleting them restores the previous state
-- exactly; the uploaded images stay in filestore, unreferenced.

-- DELETE FROM eg_wf_document_v2
--  WHERE id IN (
--        'da118835-0e8b-470a-bd2e-8fad054bcbe8',
--        '10648f39-46a4-415c-99cb-b98f5853ef10',
--        '8dd6ff17-bf1d-4a25-9584-ceb079c35f86'
--  );

