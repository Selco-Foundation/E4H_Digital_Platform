package org.egov.activity.web.models.summary;

/** One row of the summary query: how many of the caller's activity facilities have this status in this installation plan. */
public record StatusPlanCount(String status, String fieldPlanId, long count) {
}
