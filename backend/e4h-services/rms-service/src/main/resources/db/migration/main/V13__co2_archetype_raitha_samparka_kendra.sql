-- Raitha Samparka Kendra (RSK) facility type (#3479): same archetype as Anganwadi (A7, see V12).
-- RSK facilities are in Karnataka only today; add a row per state if RSK expands.

INSERT INTO archetype_lookup (id, tenant_id, state, facility_type, archetype) VALUES ('00000000-0000-4000-a000-00000000008c', 'in', 'India_Karnataka', 'Raitha Samparka Kendra', 'A7') ON CONFLICT (tenant_id, state, facility_type) DO UPDATE SET archetype = EXCLUDED.archetype, updated_at = CURRENT_TIMESTAMP;
