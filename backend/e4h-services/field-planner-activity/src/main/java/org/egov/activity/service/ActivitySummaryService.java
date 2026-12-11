package org.egov.activity.service;

import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.egov.activity.repository.ActivityFacilityRepository;
import org.egov.activity.validator.ActivityValidator;
import org.egov.activity.web.models.ActivityFacilitySearchCriteria;
import org.egov.activity.web.models.ActivityFacilitySearchRequest;
import org.egov.activity.web.models.summary.ActivitySummaryResponse;
import org.egov.activity.web.models.summary.InstallationStatusSummary;
import org.egov.activity.web.models.summary.StatusPlanCount;
import org.egov.activity.web.models.summary.SupervisorStatusSummary;
import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.springframework.stereotype.Service;

import java.util.*;

import static org.egov.activity.util.ActivityConstants.APPROVED_BY_QC_SPOC;
import static org.egov.activity.util.ActivityConstants.INSTALLATION_REPORT_PART_B_EDITOR;
import static org.egov.activity.util.ActivityConstants.SUBMITTED_BY_SUPERVISOR;

/**
 * Counts for the mobile Home screen's Installation tab, in one SQL query, so the app no longer
 * sends one /_search?limit=0 per card.
 *
 * <p>The rows counted are exactly those /_search returns to the caller: the query reuses
 * ActivityQueryBuilder's filters and assignment scope (an EXISTS on activity_facility_users, not
 * applied to PROJECT_MANAGER / FACILITY_ADMIN). Any {@code statuses} filter in the request is
 * dropped, since the point is to count every status.
 *
 * <p>Status → group, taken from the mobile app's own lists (mobile/lib/pages/inbox.dart, draft.dart,
 * blocs/activity_facility/activity_facility.dart) and the web PENDING_INSTALLATION filter
 * (qc/.../FacilityTable/Filter.js):
 * <ul>
 *   <li>due: ASSIGNED_TO_FIELD_STAFF, ASSIGNED_TO_FIELD_SUPERVISOR (installation not done yet,
 *       the web "PENDING_INSTALLATION")</li>
 *   <li>assigned: ASSIGNED_TO_FIELD_STAFF (the app's "new report" count for field staff)</li>
 *   <li>pendingApproval: SUBMITTED_BY_FIELD_STAFF (part A waiting for the supervisor; the app's
 *       "submitted" list for field staff)</li>
 *   <li>rejected: REJECTED_BY_FIELD_SUPERVISOR, REJECTED_BY_QC_SPOC (field staff inbox, tab 0)</li>
 *   <li>approved: APPROVED_BY_SUPERVISOR, SUBMITTED_BY_SUPERVISOR, PENDING_APPROVAL_FLAGGED_FOR_QC,
 *       APPROVED_BY_QC_SPOC (field staff inbox, tab 1: part A accepted by the supervisor)</li>
 * </ul>
 * Supervisor groups, only for INSTALLATION_REPORT_PART_B_EDITOR (the role the app logs in as
 * supervisor):
 * <ul>
 *   <li>forReview: SUBMITTED_BY_FIELD_STAFF</li>
 *   <li>assignedToMe: ASSIGNED_TO_FIELD_SUPERVISOR</li>
 *   <li>submitted: SUBMITTED_BY_SUPERVISOR</li>
 *   <li>rejectedByQc: REJECTED_BY_QC_SPOC</li>
 *   <li>approvedByQc: APPROVED_BY_QC_SPOC</li>
 * </ul>
 * The raw per-status counts are returned too, so the app can regroup without a backend change.
 */
@Service
@Slf4j
public class ActivitySummaryService {

    static final String ASSIGNED_TO_FIELD_STAFF = "ASSIGNED_TO_FIELD_STAFF";
    static final String ASSIGNED_TO_FIELD_SUPERVISOR = "ASSIGNED_TO_FIELD_SUPERVISOR";
    static final String SUBMITTED_BY_FIELD_STAFF = "SUBMITTED_BY_FIELD_STAFF";
    static final String REJECTED_BY_FIELD_SUPERVISOR = "REJECTED_BY_FIELD_SUPERVISOR";
    static final String REJECTED_BY_QC_SPOC = "REJECTED_BY_QC_SPOC";
    static final String APPROVED_BY_SUPERVISOR = "APPROVED_BY_SUPERVISOR";
    static final String PENDING_APPROVAL_FLAGGED_FOR_QC = "PENDING_APPROVAL_FLAGGED_FOR_QC";

    static final List<String> DUE = List.of(ASSIGNED_TO_FIELD_STAFF, ASSIGNED_TO_FIELD_SUPERVISOR);
    static final List<String> ASSIGNED = List.of(ASSIGNED_TO_FIELD_STAFF);
    static final List<String> PENDING_APPROVAL = List.of(SUBMITTED_BY_FIELD_STAFF);
    static final List<String> REJECTED = List.of(REJECTED_BY_FIELD_SUPERVISOR, REJECTED_BY_QC_SPOC);
    static final List<String> APPROVED = List.of(APPROVED_BY_SUPERVISOR, SUBMITTED_BY_SUPERVISOR,
            PENDING_APPROVAL_FLAGGED_FOR_QC, APPROVED_BY_QC_SPOC);

    static final List<String> SUPERVISOR_FOR_REVIEW = List.of(SUBMITTED_BY_FIELD_STAFF);
    static final List<String> SUPERVISOR_ASSIGNED_TO_ME = List.of(ASSIGNED_TO_FIELD_SUPERVISOR);
    static final List<String> SUPERVISOR_SUBMITTED = List.of(SUBMITTED_BY_SUPERVISOR);
    static final List<String> SUPERVISOR_REJECTED_BY_QC = List.of(REJECTED_BY_QC_SPOC);
    static final List<String> SUPERVISOR_APPROVED_BY_QC = List.of(APPROVED_BY_QC_SPOC);

    private final ActivityFacilityRepository activityFacilityRepository;
    private final ActivityValidator activityValidator;

    public ActivitySummaryService(ActivityFacilityRepository activityFacilityRepository, ActivityValidator activityValidator) {
        this.activityFacilityRepository = activityFacilityRepository;
        this.activityValidator = activityValidator;
    }

    public ActivitySummaryResponse summarize(ActivityFacilitySearchRequest request, String urlTenantId) {
        ActivityFacilitySearchRequest scoped = validateAndNormalise(request, urlTenantId);
        RequestInfo requestInfo = scoped.getRequestInfo();
        String tenantId = scoped.getCriteria().getTenantId();

        List<StatusPlanCount> rows = activityFacilityRepository.getActivityFacilityStatusSummary(scoped);
        ActivitySummaryResponse response = summarize(rows, isSupervisor(requestInfo));

        Set<String> fieldPlanIds = new HashSet<>();
        for (StatusPlanCount row : rows) {
            if (StringUtils.isNotBlank(row.fieldPlanId())) {
                fieldPlanIds.add(row.fieldPlanId());
            }
        }
        response.setProjectCount(countProjects(requestInfo, fieldPlanIds, tenantId));
        return response;
    }

    /** Folds the (status, plan, count) rows into the response, project count aside. */
    static ActivitySummaryResponse summarize(List<StatusPlanCount> rows, boolean supervisor) {
        Map<String, Long> statusCounts = new TreeMap<>();
        long total = 0;
        for (StatusPlanCount row : rows) {
            total += row.count();
            if (row.status() != null) {
                statusCounts.merge(row.status(), row.count(), Long::sum);
            }
        }

        InstallationStatusSummary installation = InstallationStatusSummary.builder()
                .due(sum(statusCounts, DUE))
                .assigned(sum(statusCounts, ASSIGNED))
                .pendingApproval(sum(statusCounts, PENDING_APPROVAL))
                .rejected(sum(statusCounts, REJECTED))
                .approved(sum(statusCounts, APPROVED))
                .build();

        SupervisorStatusSummary supervisorSummary = !supervisor ? null : SupervisorStatusSummary.builder()
                .forReview(sum(statusCounts, SUPERVISOR_FOR_REVIEW))
                .assignedToMe(sum(statusCounts, SUPERVISOR_ASSIGNED_TO_ME))
                .submitted(sum(statusCounts, SUPERVISOR_SUBMITTED))
                .rejectedByQc(sum(statusCounts, SUPERVISOR_REJECTED_BY_QC))
                .approvedByQc(sum(statusCounts, SUPERVISOR_APPROVED_BY_QC))
                .build();

        return ActivitySummaryResponse.builder()
                .total(total)
                .statusCounts(statusCounts)
                .installation(installation)
                .supervisor(supervisorSummary)
                .build();
    }

    static boolean isSupervisor(RequestInfo requestInfo) {
        if (requestInfo == null || requestInfo.getUserInfo() == null || requestInfo.getUserInfo().getRoles() == null) {
            return false;
        }
        return requestInfo.getUserInfo().getRoles().stream()
                .anyMatch(role -> role != null && INSTALLATION_REPORT_PART_B_EDITOR.equalsIgnoreCase(role.getCode()));
    }

    private static long sum(Map<String, Long> statusCounts, List<String> statuses) {
        long sum = 0;
        for (String status : statuses) {
            sum += statusCounts.getOrDefault(status, 0L);
        }
        return sum;
    }

    /**
     * Null rather than an error when field-planner cannot be reached: the Home screen's other
     * counts do not depend on it.
     */
    private Integer countProjects(RequestInfo requestInfo, Set<String> fieldPlanIds, String tenantId) {
        if (fieldPlanIds.isEmpty()) {
            return 0;
        }
        try {
            return activityValidator.getProjectIdsByFieldPlanIds(requestInfo, fieldPlanIds, tenantId).size();
        } catch (Exception e) {
            log.warn("Activity summary: could not resolve the projects of {} installation plans, projectCount left empty: {}",
                    fieldPlanIds.size(), e.getMessage());
            return null;
        }
    }

    /**
     * The search's own checks, minus "one search field is required": a summary of everything the
     * caller can see needs none. Drops the request's statuses filter.
     */
    private static ActivityFacilitySearchRequest validateAndNormalise(ActivityFacilitySearchRequest request, String urlTenantId) {
        RequestInfo requestInfo = request.getRequestInfo();
        if (requestInfo == null || requestInfo.getUserInfo() == null) {
            throw new CustomException("USERINFO", "UserInfo is mandatory");
        }
        if (StringUtils.isBlank(requestInfo.getUserInfo().getUuid())) {
            throw new CustomException("USERINFO_UUID", "UUID is mandatory");
        }
        ActivityFacilitySearchCriteria criteria = request.getCriteria() != null
                ? request.getCriteria() : new ActivityFacilitySearchCriteria();
        String tenantId = StringUtils.isNotBlank(criteria.getTenantId()) ? criteria.getTenantId() : urlTenantId;
        if (StringUtils.isBlank(tenantId)) {
            throw new CustomException("TENANT_ID", "Tenant ID is mandatory");
        }
        if (StringUtils.isNotBlank(urlTenantId) && !urlTenantId.equals(tenantId)) {
            throw new CustomException("MULTIPLE_TENANTS", "Tenant Id must be same in URL param and request body");
        }

        criteria.setTenantId(tenantId);
        criteria.setStatuses(null);
        criteria.setCountQuery(false);
        return ActivityFacilitySearchRequest.builder().requestInfo(requestInfo).criteria(criteria).build();
    }
}
