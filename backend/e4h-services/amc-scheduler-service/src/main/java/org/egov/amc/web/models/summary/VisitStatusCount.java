package org.egov.amc.web.models.summary;

/** One row of the visit summary query: visits in this status, and how many of them are delayed. */
public record VisitStatusCount(String status, long count, long delayed) {
}
