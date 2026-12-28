package org.egov.activity.service;

import com.fasterxml.jackson.core.type.TypeReference;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.util.BoundaryLocalizationUtil;
import org.egov.activity.web.models.ActivityFacility;
import org.egov.activity.web.models.BillOfMaterial;
import org.egov.activity.web.models.GenerateBOMPdfRequest;
import org.egov.common.contract.request.RequestInfo;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * Manufacturer invoice number: stored on activityFacility.additionalDetails by the workflow update
 * and printed in the BOM installation report header.
 */
class InvoiceNumberTest {

    private static ActivityFacility facility(Map<String, Object> additionalDetails) {
        return ActivityFacility.builder().id("af1").tenantId("in").additionalDetails(additionalDetails).build();
    }

    @Test
    void storesTrimmedInvoiceNumberAndKeepsOtherDetails() {
        ActivityFacility af = facility(new HashMap<>(Map.of("systemType", "dc_system_2_0")));

        ActivityService.storeInvoiceNumber("  INV-42 ", af);

        assertEquals("INV-42", af.getAdditionalDetails().get("invoiceNumber"));
        assertEquals("dc_system_2_0", af.getAdditionalDetails().get("systemType"));
    }

    @Test
    void createsAdditionalDetailsWhenMissing() {
        ActivityFacility af = facility(null);

        ActivityService.storeInvoiceNumber("INV-1", af);

        assertEquals(Map.of("invoiceNumber", "INV-1"), af.getAdditionalDetails());
    }

    @Test
    void blankOrMissingInvoiceNumberKeepsStoredOne() {
        ActivityFacility af = facility(new HashMap<>(Map.of("invoiceNumber", "INV-OLD")));

        ActivityService.storeInvoiceNumber(null, af);
        ActivityService.storeInvoiceNumber("   ", af);

        assertEquals("INV-OLD", af.getAdditionalDetails().get("invoiceNumber"));
    }

    @Test
    @SuppressWarnings("unchecked")
    void bomPdfDataCarriesInvoiceNumber() {
        assertEquals("INV-42", generatedBomData(Map.of("systemType", "dc_system_2_0", "invoiceNumber", "INV-42"))
                .get("invoiceNumber"));
        Map<String, Object> withoutInvoice = generatedBomData(Map.of("systemType", "dc_system_2_0"));
        assertTrue(withoutInvoice.containsKey("invoiceNumber"));
        assertNull(withoutInvoice.get("invoiceNumber"));
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> generatedBomData(Map<String, Object> additionalDetails) {
        BomService bomService = mock(BomService.class);
        ServiceRequestRepository serviceRequest = mock(ServiceRequestRepository.class);
        FacilityWorkflowService workflowService = mock(FacilityWorkflowService.class);
        when(bomService.searchBillOfMaterials(any(), anyInt(), anyInt(), anyString(), anyBoolean(), isNull()))
                .thenReturn(List.of(BillOfMaterial.builder().data(new HashMap<>()).build()));
        when(serviceRequest.fetchResult(any(StringBuilder.class), any(), any(TypeReference.class))).thenReturn(List.of());
        when(workflowService.getProcessInstanceById(anyString(), anyString(), any())).thenReturn(List.of());
        when(bomService.generateAndSaveBOMPdfToFilestore(any(), anyString())).thenReturn("fs1");

        ActivityConfiguration config = new ActivityConfiguration();
        config.setAssetHost("http://asset");
        config.setAssetSearchUrl("/_search");
        BomPdfService service = new BomPdfService(bomService, mock(BoundaryLocalizationUtil.class), serviceRequest,
                config, workflowService);
        assertEquals("fs1", service.generateInstallationReportPdf(new RequestInfo(), facility(additionalDetails), null));

        ArgumentCaptor<GenerateBOMPdfRequest> captor = ArgumentCaptor.forClass(GenerateBOMPdfRequest.class);
        verify(bomService).generateAndSaveBOMPdfToFilestore(captor.capture(), eq("in"));
        return captor.getValue().getBomData();
    }
}
