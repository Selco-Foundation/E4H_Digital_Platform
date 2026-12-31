package org.egov.activity.repository.rowmapper;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.activity.web.models.reportversion.ActivityFacilityReportVersion;
import org.egov.activity.web.models.reportversion.ReportData;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Component;

import java.sql.ResultSet;
import java.sql.SQLException;

@Component
public class ReportVersionRowMapper implements RowMapper<ActivityFacilityReportVersion> {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public ActivityFacilityReportVersion mapRow(ResultSet resultSet, int i) throws SQLException {
        String reportData = resultSet.getString("arv_reportData");
        String documents = resultSet.getString("arv_documents");
        try {
            return ActivityFacilityReportVersion.builder()
                    .id(resultSet.getString("arv_id"))
                    .tenantId(resultSet.getString("arv_tenantId"))
                    .activityFacilityId(resultSet.getString("arv_activityFacilityId"))
                    .version(resultSet.getInt("arv_version"))
                    .action(resultSet.getString("arv_action"))
                    .submittedBy(resultSet.getString("arv_submittedBy"))
                    .submittedAt(resultSet.getLong("arv_submittedAt"))
                    .processInstanceId(resultSet.getString("arv_processInstanceId"))
                    .reportData(reportData == null ? null : objectMapper.readValue(reportData, ReportData.class))
                    .documents(documents == null ? null : objectMapper.readValue(documents, new TypeReference<>() {}))
                    .build();
        } catch (JsonProcessingException e) {
            throw new SQLException("Invalid JSON in activity_facility_report_version", e);
        }
    }
}
