-- #3365: facilities marked not operational (is_active = false) must not appear in the SELCO
-- boundary tree, which backs the Facility filter. The service now removes the node on
-- deactivation (and recreates it on reactivation); this cleans up facilities deactivated
-- before that change. Mirrors boundary-service _delete: relationship first, then the boundary
-- entity once no relationship is left. Idempotent, and a no-op where the boundary tables
-- are not in this database.
DO $$
BEGIN
    IF to_regclass('boundary_relationship') IS NULL OR to_regclass('boundary') IS NULL THEN
        RAISE NOTICE 'boundary tables not found; skipping inactive facility boundary cleanup';
        RETURN;
    END IF;

    DELETE FROM boundary_relationship br
    USING facility f
    WHERE f.is_active = false
      AND f.boundary_code IS NOT NULL
      AND br.tenantid = 'in'
      AND br.hierarchytype = 'SELCO'
      AND br.boundarytype = 'Facility'
      AND br.code = f.boundary_code
      AND NOT EXISTS (SELECT 1 FROM boundary_relationship c
                      WHERE c.tenantid = br.tenantid
                        AND c.hierarchytype = br.hierarchytype
                        AND c.parent = br.code)
      -- keep the node if an active facility still uses this code
      AND NOT EXISTS (SELECT 1 FROM facility a
                      WHERE a.boundary_code = br.code AND a.is_active IS NOT FALSE);

    DELETE FROM boundary b
    USING facility f
    WHERE f.is_active = false
      AND b.tenantid = 'in'
      AND b.code = f.boundary_code
      AND NOT EXISTS (SELECT 1 FROM boundary_relationship br
                      WHERE br.tenantid = b.tenantid AND br.code = b.code)
      AND NOT EXISTS (SELECT 1 FROM facility a
                      WHERE a.boundary_code = b.code AND a.is_active IS NOT FALSE);
END $$;
