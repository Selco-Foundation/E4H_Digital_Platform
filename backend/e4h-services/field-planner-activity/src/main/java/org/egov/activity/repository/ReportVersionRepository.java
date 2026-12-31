package org.egov.activity.repository;

import lombok.RequiredArgsConstructor;
import org.egov.activity.repository.querybuilder.ReportVersionQueryBuilder;
import org.egov.activity.repository.rowmapper.ReportVersionRowMapper;
import org.egov.activity.web.models.reportversion.ActivityFacilityReportVersion;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

/** Reads report versions. They are written by egov-persister, see ReportVersionService#publish. */
@Repository
@RequiredArgsConstructor
public class ReportVersionRepository {

    private final JdbcTemplate jdbcTemplate;
    private final ReportVersionQueryBuilder queryBuilder;
    private final ReportVersionRowMapper rowMapper;

    /** Every version, oldest first, without reportData and documents. */
    public List<ActivityFacilityReportVersion> findVersions(String tenantId, String activityFacilityId) {
        List<Object> params = new ArrayList<>();
        String query = queryBuilder.getVersionListQuery(tenantId, activityFacilityId, params);
        return jdbcTemplate.query(query, rowMapper, params.toArray());
    }

    /** The given versions, oldest first, with reportData and documents. */
    public List<ActivityFacilityReportVersion> findVersionsWithContent(String tenantId, String activityFacilityId,
                                                                       Collection<Integer> versions) {
        List<Object> params = new ArrayList<>();
        String query = queryBuilder.getVersionContentQuery(tenantId, activityFacilityId, versions, params);
        return jdbcTemplate.query(query, rowMapper, params.toArray());
    }
}
