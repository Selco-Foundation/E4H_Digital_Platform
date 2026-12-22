package org.egov.activity.web.models.filter;

/** One row of the filter-options query: a distinct (installation plan, facility boundary, system type) of the caller's activity facilities. */
public record FilterOptionRow(String fieldPlanId, String boundaryCode, String systemType) {
}
