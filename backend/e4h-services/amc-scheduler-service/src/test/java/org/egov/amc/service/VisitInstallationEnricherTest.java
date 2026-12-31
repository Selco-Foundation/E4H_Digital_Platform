package org.egov.amc.service;

import org.egov.amc.repository.InstallationSystemRepository;
import org.egov.amc.web.models.AmcConfiguration;
import org.egov.amc.web.models.InstallationSystem;
import org.egov.amc.web.models.ScheduledVisit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;

import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class VisitInstallationEnricherTest {

    private InstallationSystemRepository repository;
    private VisitInstallationEnricher enricher;

    @BeforeEach
    void setUp() {
        repository = mock(InstallationSystemRepository.class);
        enricher = new VisitInstallationEnricher(repository);
    }

    private static ScheduledVisit visit(String facilityId, String projectId) {
        ScheduledVisit visit = new ScheduledVisit();
        visit.setFacilityId(facilityId);
        visit.setProjectId(projectId);
        return visit;
    }

    private static InstallationSystem installation(String facilityId, String projectId, String systemType) {
        return new InstallationSystem(facilityId, projectId, systemType, "5", null, "DESIGN_A", null);
    }

    @Test
    @DisplayName("adds the three fields, with one lookup for the page, and keeps existing details")
    void addsFields() {
        ScheduledVisit first = visit("F1", "P1");
        first.setAdditionalDetails(Map.of("note", "kept"));
        ScheduledVisit second = visit("F1", "P1");
        when(repository.findByFacilityIds(any())).thenReturn(List.of(installation("F1", "P1", "HYBRID")));

        enricher.enrich(List.of(first, second));

        assertEquals(Map.of("note", "kept", "systemType", "HYBRID", "totalSystemCapacity", "5",
                "solarSolutionDesignType", "DESIGN_A"), first.getAdditionalDetails());
        assertEquals("HYBRID", second.getAdditionalDetails().get("systemType"));
        verify(repository, times(1)).findByFacilityIds(Set.of("F1"));
    }

    @Test
    @DisplayName("the visit's project wins, read from the AMC configuration when the visit has none")
    void prefersTheVisitsProject() {
        ScheduledVisit direct = visit("F1", "P2");
        ScheduledVisit viaConfiguration = visit("F1", null);
        AmcConfiguration configuration = new AmcConfiguration();
        configuration.setProjectId("P2");
        viaConfiguration.setAmcConfiguration(configuration);
        ScheduledVisit otherProject = visit("F1", "P9");
        when(repository.findByFacilityIds(any())).thenReturn(List.of(
                installation("F1", "P1", "LATEST"), installation("F1", "P2", "OWN")));

        enricher.enrich(List.of(direct, viaConfiguration, otherProject));

        assertEquals("OWN", direct.getAdditionalDetails().get("systemType"));
        assertEquals("OWN", viaConfiguration.getAdditionalDetails().get("systemType"));
        assertEquals("LATEST", otherProject.getAdditionalDetails().get("systemType"));
    }

    @Test
    @DisplayName("CUSTOM is replaced by the custom value; blank fields are left out")
    void resolvesCustom() {
        ScheduledVisit visit = visit("F1", "P1");
        when(repository.findByFacilityIds(any())).thenReturn(List.of(
                new InstallationSystem("F1", "P1", null, "CUSTOM", "7.5", "CUSTOM", "My design")));

        enricher.enrich(List.of(visit));

        assertEquals(Map.of("totalSystemCapacity", "7.5", "solarSolutionDesignType", "My design"), visit.getAdditionalDetails());
    }

    @Test
    @DisplayName("no installation, or a failed lookup, leaves the visit untouched")
    void leavesVisitUntouched() {
        ScheduledVisit visit = visit("F1", "P1");
        when(repository.findByFacilityIds(any())).thenReturn(List.of())
                .thenThrow(new DataAccessResourceFailureException("down"));

        enricher.enrich(List.of(visit));
        assertDoesNotThrow(() -> enricher.enrich(List.of(visit)));

        assertNull(visit.getAdditionalDetails());
    }

    @Test
    @DisplayName("no facility, no query")
    void noFacility() {
        enricher.enrich(List.of());
        enricher.enrich(List.of(visit(null, "P1")));
        verifyNoInteractions(repository);
    }
}
