package org.egov.amc.web.models;

/** System fields of one installation of a facility, as stored in its activity facility's additionalDetails. */
public record InstallationSystem(String facilityId, String projectId, String systemType,
                                 String totalSystemCapacity, String customTotalSystemCapacity,
                                 String solarSolutionDesignType, String customSolarSolutionDesignType) {
}
