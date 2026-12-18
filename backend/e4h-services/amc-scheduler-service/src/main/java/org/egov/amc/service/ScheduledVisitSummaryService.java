package org.egov.amc.service;

import lombok.extern.slf4j.Slf4j;
import org.egov.amc.repository.ScheduledVisitRepository;
import org.egov.amc.validator.ScheduledVisitValidator;
import org.egov.amc.web.models.ScheduledVisitSearchCriteria;
import org.egov.amc.web.models.ScheduledVisitSearchRequest;
import org.egov.amc.web.models.summary.VisitStatusCount;
import org.egov.amc.web.models.summary.VisitSummaryResponse;
import org.egov.tracer.model.CustomException;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import static org.egov.amc.util.AmcConstants.APPROVED_STATUS;
import static org.egov.amc.util.AmcConstants.DRAFT_STATUS;
import static org.egov.amc.util.AmcConstants.PENDING_APPROVAL;
import static org.egov.amc.util.AmcConstants.SCHEDULED_STATUS;

/**
 * Counts for the mobile Home screen's AMC tab, in one SQL query, over exactly the visits
 * /v1/visit/_search returns to the caller (same filters and scope: assigned visits, or the
 * project's visits for a PROJECT_MANAGER). The request's statuses and delayed filters are dropped,
 * since every status is counted.
 *
 * <p>Status → group, from the mobile app's AMC lists (mobile/lib/pages/amc_select_facility.dart,
 * amc_draft.dart, amc_inbox.dart) and the visit lifecycle here (generated DRAFT, released
 * SCHEDULED, then PENDING_OTP_APPROVAL → PENDING_APPROVAL → APPROVED / REJECTED, or EXPIRED):
 * <ul>
 *   <li>due: SCHEDULED (the visits the app offers for a new AMC report)</li>
 *   <li>assigned: DRAFT, SCHEDULED (every visit assigned and not started, future ones included)</li>
 *   <li>delayed: not EXPIRED/APPROVED, scheduled date passed, next visit not yet due - the
 *       search's delayed=true rule (ScheduledVisitQueryBuilder.DELAYED_PREDICATE); overlaps the
 *       other groups</li>
 *   <li>pendingApproval: PENDING_APPROVAL</li>
 *   <li>pendingCode: PENDING_OTP_APPROVAL</li>
 *   <li>rejected: REJECTED</li>
 *   <li>approved: APPROVED</li>
 * </ul>
 * EXPIRED is in no group, only in statusCounts and total.
 */
@Service
@Slf4j
public class ScheduledVisitSummaryService {

    static final String PENDING_OTP_APPROVAL = "PENDING_OTP_APPROVAL";
    static final String REJECTED = "REJECTED";

    static final List<String> DUE = List.of(SCHEDULED_STATUS);
    static final List<String> ASSIGNED = List.of(DRAFT_STATUS, SCHEDULED_STATUS);
    static final List<String> PENDING_APPROVAL_GROUP = List.of(PENDING_APPROVAL);
    static final List<String> PENDING_CODE = List.of(PENDING_OTP_APPROVAL);
    static final List<String> REJECTED_GROUP = List.of(REJECTED);
    static final List<String> APPROVED_GROUP = List.of(APPROVED_STATUS);

    private final ScheduledVisitRepository scheduledVisitRepository;
    private final ScheduledVisitValidator scheduledVisitValidator;

    public ScheduledVisitSummaryService(ScheduledVisitRepository scheduledVisitRepository, ScheduledVisitValidator scheduledVisitValidator) {
        this.scheduledVisitRepository = scheduledVisitRepository;
        this.scheduledVisitValidator = scheduledVisitValidator;
    }

    public VisitSummaryResponse summarize(ScheduledVisitSearchRequest request, String tenantId) {
        if (request.getSearchCriteria() == null) {
            throw new CustomException("scheduledVisit", "ScheduledVisit is mandatory");
        }
        // The search's own checks: RequestInfo with a user, tenantId in the URL and body, date ranges.
        scheduledVisitValidator.validateSearchScheduledVisitRequest(request, 0, 0, tenantId);

        ScheduledVisitSearchCriteria criteria = request.getSearchCriteria();
        criteria.setStatuses(null);
        criteria.setDelayed(null);
        criteria.setCountQuery(false);

        List<VisitStatusCount> rows = scheduledVisitRepository.getScheduledVisitStatusSummary(request, System.currentTimeMillis());
        return summarize(rows);
    }

    /** Folds the per-status rows into the AMC tab's groups. */
    static VisitSummaryResponse summarize(List<VisitStatusCount> rows) {
        Map<String, Long> statusCounts = new TreeMap<>();
        long total = 0;
        long delayed = 0;
        for (VisitStatusCount row : rows) {
            total += row.count();
            delayed += row.delayed();
            if (row.status() != null) {
                statusCounts.merge(row.status(), row.count(), Long::sum);
            }
        }
        return VisitSummaryResponse.builder()
                .total(total)
                .due(sum(statusCounts, DUE))
                .assigned(sum(statusCounts, ASSIGNED))
                .delayed(delayed)
                .pendingApproval(sum(statusCounts, PENDING_APPROVAL_GROUP))
                .pendingCode(sum(statusCounts, PENDING_CODE))
                .rejected(sum(statusCounts, REJECTED_GROUP))
                .approved(sum(statusCounts, APPROVED_GROUP))
                .statusCounts(statusCounts)
                .build();
    }

    private static long sum(Map<String, Long> statusCounts, List<String> statuses) {
        long sum = 0;
        for (String status : statuses) {
            sum += statusCounts.getOrDefault(status, 0L);
        }
        return sum;
    }
}
