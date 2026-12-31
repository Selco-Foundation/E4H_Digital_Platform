package org.egov.amc.repository;

import org.egov.amc.web.models.InstallationSystem;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.Collections;
import java.util.List;

/** Reads the installations (facility_activities, owned by field-planner-activity, same database) of facilities. */
@Repository
public class InstallationSystemRepository {

    // One row per facility and project: its newest installation, one with a system type first.
    // The outer order puts a facility's preferred project first, by the same rule.
    private static final String QUERY = "SELECT * FROM (" +
            "SELECT DISTINCT ON (d.facility_id, d.project_id) d.* FROM (" +
            "SELECT fa.id, fa.facility_id, fp.project_id, fa.created_time, " +
            "NULLIF(TRIM(fa.additional_details::jsonb ->> 'systemType'), '') AS system_type, " +
            "fa.additional_details::jsonb ->> 'totalSystemCapacity' AS total_system_capacity, " +
            "fa.additional_details::jsonb ->> 'customTotalSystemCapacity' AS custom_total_system_capacity, " +
            "fa.additional_details::jsonb ->> 'solarSolutionDesignType' AS solar_solution_design_type, " +
            "fa.additional_details::jsonb ->> 'customSolarSolutionDesignType' AS custom_solar_solution_design_type " +
            "FROM facility_activities fa LEFT JOIN field_plans fp ON fp.id = fa.field_plan_id " +
            "WHERE fa.isdeleted = false AND fa.facility_id IN (%s)) d " +
            "ORDER BY d.facility_id, d.project_id, (d.system_type IS NULL), d.created_time DESC NULLS LAST, d.id) i " +
            "ORDER BY i.facility_id, (i.system_type IS NULL), i.created_time DESC NULLS LAST, i.id";

    private final JdbcTemplate jdbcTemplate;

    public InstallationSystemRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** At most one installation per facility and project; a facility's preferred one comes first. */
    public List<InstallationSystem> findByFacilityIds(Collection<String> facilityIds) {
        if (facilityIds.isEmpty()) {
            return List.of();
        }
        String placeholders = String.join(",", Collections.nCopies(facilityIds.size(), "?"));
        return jdbcTemplate.query(String.format(QUERY, placeholders), (rs, rowNum) -> new InstallationSystem(
                rs.getString("facility_id"), rs.getString("project_id"), rs.getString("system_type"),
                rs.getString("total_system_capacity"), rs.getString("custom_total_system_capacity"),
                rs.getString("solar_solution_design_type"), rs.getString("custom_solar_solution_design_type")),
                facilityIds.toArray());
    }
}
