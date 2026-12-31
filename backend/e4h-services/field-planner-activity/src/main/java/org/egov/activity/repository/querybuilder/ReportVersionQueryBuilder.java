package org.egov.activity.repository.querybuilder;

import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.Collections;
import java.util.List;

@Component
public class ReportVersionQueryBuilder {

    private static final String COLUMNS = "SELECT arv.id AS arv_id, arv.tenant_id AS arv_tenantId, " +
            "arv.activity_facility_id AS arv_activityFacilityId, arv.version AS arv_version, arv.action AS arv_action, " +
            "arv.submitted_by AS arv_submittedBy, arv.submitted_at AS arv_submittedAt, " +
            "arv.process_instance_id AS arv_processInstanceId, ";
    private static final String CONTENT = "arv.report_data AS arv_reportData, arv.documents AS arv_documents ";
    /** Listing versions must not load their content, a few tens of KB per row. */
    private static final String NO_CONTENT = "NULL AS arv_reportData, NULL AS arv_documents ";
    private static final String FROM = "FROM activity_facility_report_version arv " +
            "WHERE arv.tenant_id = ? AND arv.activity_facility_id = ?";
    private static final String ORDER = " ORDER BY arv.version";

    /** Every version of an activity facility, oldest first, without content. */
    public String getVersionListQuery(String tenantId, String activityFacilityId, List<Object> preparedStmtList) {
        preparedStmtList.add(tenantId);
        preparedStmtList.add(activityFacilityId);
        return COLUMNS + NO_CONTENT + FROM + ORDER;
    }

    /** The given versions of an activity facility, with content. */
    public String getVersionContentQuery(String tenantId, String activityFacilityId, Collection<Integer> versions,
                                         List<Object> preparedStmtList) {
        preparedStmtList.add(tenantId);
        preparedStmtList.add(activityFacilityId);
        preparedStmtList.addAll(versions);
        return COLUMNS + CONTENT + FROM
                + " AND arv.version IN (" + String.join(",", Collections.nCopies(versions.size(), "?")) + ")" + ORDER;
    }
}
