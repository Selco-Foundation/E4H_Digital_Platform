package org.egov.activity.web.controllers;

import org.egov.activity.service.ReportVersionService;
import org.egov.activity.web.models.reportversion.ReportVersionDiff;
import org.egov.activity.web.models.reportversion.ReportVersionDiff.AssetChange;
import org.egov.activity.web.models.reportversion.ReportVersionDiff.ChangeType;
import org.egov.activity.web.models.reportversion.ReportVersionDiff.DocumentChange;
import org.egov.activity.web.models.reportversion.ReportVersionDiff.FieldChange;
import org.egov.activity.web.models.reportversion.ReportVersionSummary;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ReportVersionApiControllerTest {

    private final ReportVersionService service = mock(ReportVersionService.class);
    private final MockMvc mockMvc = MockMvcBuilders.standaloneSetup(new ReportVersionApiController(service)).build();

    private ResultActions call(String endpoint, String criteria) throws Exception {
        return mockMvc.perform(post("/v1/activities/report-versions/" + endpoint)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"RequestInfo\": {}, \"criteria\": " + criteria + "}"));
    }

    @Test
    @DisplayName("should list the versions")
    void search() throws Exception {
        when(service.search(any())).thenReturn(List.of(new ReportVersionSummary(1, "SUBMIT_REPORT_A", "u1", 5L)));

        call("_search", "{\"activityFacilityId\": \"af1\", \"tenantId\": \"in\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reportVersions[0].version").value(1))
                .andExpect(jsonPath("$.reportVersions[0].action").value("SUBMIT_REPORT_A"))
                .andExpect(jsonPath("$.reportVersions[0].submittedBy").value("u1"))
                .andExpect(jsonPath("$.reportVersions[0].submittedAt").value(5));
    }

    @Test
    @DisplayName("should return the diff in the documented shape")
    void diff() throws Exception {
        when(service.diff(argThat(criteria -> criteria.getFromVersion() == 1 && criteria.getToVersion() == 2)))
                .thenReturn(ReportVersionDiff.builder().fromVersion(1).toVersion(2)
                        .bom(List.of(new FieldChange("inverter_make", "A", "B")))
                        .assets(List.of(new AssetChange("a1", "PANEL", ChangeType.MODIFIED,
                                List.of(new FieldChange("serialNumber", "X1", "X2")))))
                        .documents(List.of(new DocumentChange("INSTALLATION_IMAGE-1", List.of("fs-9"), List.of("fs-3"))))
                        .build());

        call("_diff", "{\"activityFacilityId\": \"af1\", \"tenantId\": \"in\", \"fromVersion\": 1, \"toVersion\": 2}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fromVersion").value(1))
                .andExpect(jsonPath("$.toVersion").value(2))
                .andExpect(jsonPath("$.bom[0].path").value("inverter_make"))
                .andExpect(jsonPath("$.bom[0].before").value("A"))
                .andExpect(jsonPath("$.bom[0].after").value("B"))
                .andExpect(jsonPath("$.additionalDetails").isEmpty())
                .andExpect(jsonPath("$.assets[0].assetId").value("a1"))
                .andExpect(jsonPath("$.assets[0].assetTypeID").value("PANEL"))
                .andExpect(jsonPath("$.assets[0].change").value("MODIFIED"))
                .andExpect(jsonPath("$.assets[0].fields[0].path").value("serialNumber"))
                .andExpect(jsonPath("$.documents[0].added[0]").value("fs-9"))
                .andExpect(jsonPath("$.documents[0].removed[0]").value("fs-3"));
    }

    @Test
    @DisplayName("should refuse a request without activityFacilityId or tenantId")
    void missingCriteria() throws Exception {
        call("_diff", "{\"tenantId\": \"in\"}").andExpect(status().isBadRequest());
        call("_search", "{\"activityFacilityId\": \"af1\"}").andExpect(status().isBadRequest());
        verifyNoInteractions(service);
    }
}
