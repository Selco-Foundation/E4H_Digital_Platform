package org.egov.amc.service;

import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.egov.amc.repository.InstallationSystemRepository;
import org.egov.amc.web.models.InstallationSystem;
import org.egov.amc.web.models.ScheduledVisit;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Component;

import java.util.*;

/**
 * Adds the installation's systemType, totalSystemCapacity and solarSolutionDesignType to
 * visit.additionalDetails in the /_search response.
 *
 * <p>Called from the controller, not from ScheduledVisitService#searchScheduledVisit: the update
 * and workflow paths reuse that search and persist the visits it returns, which would store these
 * derived values in scheduled_visits.
 */
@Component
@Slf4j
public class VisitInstallationEnricher {

    static final String SYSTEM_TYPE = "systemType";
    static final String TOTAL_SYSTEM_CAPACITY = "totalSystemCapacity";
    static final String SOLAR_SOLUTION_DESIGN_TYPE = "solarSolutionDesignType";
    private static final String CUSTOM = "CUSTOM";

    private final InstallationSystemRepository repository;

    public VisitInstallationEnricher(InstallationSystemRepository repository) {
        this.repository = repository;
    }

    /** One query for the whole page. A failed lookup leaves the visits as they are. */
    public void enrich(List<ScheduledVisit> visits) {
        Set<String> facilityIds = new LinkedHashSet<>();
        for (ScheduledVisit visit : visits) {
            if (StringUtils.isNotBlank(visit.getFacilityId())) {
                facilityIds.add(visit.getFacilityId());
            }
        }
        if (facilityIds.isEmpty()) {
            return;
        }

        Map<String, List<InstallationSystem>> byFacilityId = new HashMap<>();
        try {
            for (InstallationSystem installation : repository.findByFacilityIds(facilityIds)) {
                byFacilityId.computeIfAbsent(installation.facilityId(), k -> new ArrayList<>()).add(installation);
            }
        } catch (DataAccessException e) {
            log.error("Could not read the installations of {} facilities; visits returned without system details",
                    facilityIds.size(), e);
            return;
        }

        for (ScheduledVisit visit : visits) {
            InstallationSystem installation = pick(byFacilityId.getOrDefault(visit.getFacilityId(), List.of()), projectId(visit));
            if (installation != null) {
                addDetails(visit, installation);
            }
        }
    }

    /** The installation of the visit's own project, else the facility's preferred one (listed first). */
    private static InstallationSystem pick(List<InstallationSystem> installations, String projectId) {
        return installations.stream()
                .filter(installation -> projectId != null && projectId.equals(installation.projectId()))
                .findFirst()
                .orElse(installations.isEmpty() ? null : installations.get(0));
    }

    /** scheduled_visits.project_id is nullable; the AMC configuration carries the project too. */
    private static String projectId(ScheduledVisit visit) {
        if (StringUtils.isNotBlank(visit.getProjectId())) {
            return visit.getProjectId();
        }
        return visit.getAmcConfiguration() != null ? visit.getAmcConfiguration().getProjectId() : null;
    }

    private static void addDetails(ScheduledVisit visit, InstallationSystem installation) {
        Map<String, Object> details = visit.getAdditionalDetails() != null
                ? new HashMap<>(visit.getAdditionalDetails()) : new HashMap<>();
        putIfPresent(details, SYSTEM_TYPE, installation.systemType());
        putIfPresent(details, TOTAL_SYSTEM_CAPACITY,
                resolveCustom(installation.totalSystemCapacity(), installation.customTotalSystemCapacity()));
        putIfPresent(details, SOLAR_SOLUTION_DESIGN_TYPE,
                resolveCustom(installation.solarSolutionDesignType(), installation.customSolarSolutionDesignType()));
        if (!details.isEmpty()) {
            visit.setAdditionalDetails(details);
        }
    }

    /** "CUSTOM" is a placeholder: the value typed by the user is in the matching custom... field. */
    private static String resolveCustom(String value, String customValue) {
        return CUSTOM.equalsIgnoreCase(StringUtils.trim(value)) && StringUtils.isNotBlank(customValue) ? customValue : value;
    }

    private static void putIfPresent(Map<String, Object> details, String key, String value) {
        if (StringUtils.isNotBlank(value)) {
            details.put(key, value);
        }
    }
}
