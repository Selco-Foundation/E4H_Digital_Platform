package org.egov.rms.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.Alert;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestTemplate;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("OpenIncidentChecker Unit Tests")
class OpenIncidentCheckerTest {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final String DEDUP_URL = "http://im:8080/im-services/v2/request/rms/_deduplicate";

    @Mock
    private RMSConfiguration config;

    @Mock
    private RestTemplate restTemplate;

    @Mock
    private FacilityServiceClient facilityServiceClient;

    @InjectMocks
    private OpenIncidentChecker checker;

    private Alert alert;

    @BeforeEach
    void setUp() {
        lenient().when(config.getImServiceBaseUrl()).thenReturn("http://im:8080");
        lenient().when(config.getImServiceDeduplicationEndpoint()).thenReturn("/im-services/v2/request/rms/_deduplicate");
        lenient().when(config.getDefaultTenantId()).thenReturn("in");

        alert = Alert.builder()
                .id("alert-1")
                .facilityId("CENTER-1")
                .hfrId("HFR-1")
                .alertType(Alert.AlertType.PANEL)
                .alertSubType(Alert.AlertSubType.LOW_GENERATION)
                .build();
    }

    private void facilityResolvesTo(String registryFacilityId) {
        when(facilityServiceClient.resolveRegistryFacilityId(alert)).thenReturn(registryFacilityId);
    }

    private void imReturns(String json) throws Exception {
        when(restTemplate.postForObject(eq(DEDUP_URL), any(), eq(JsonNode.class))).thenReturn(MAPPER.readTree(json));
    }

    @Test
    @DisplayName("im-services reporting a duplicate blocks the alert")
    void duplicate_returnsTrue() throws Exception {
        facilityResolvesTo("FAC-1");
        imReturns("{\"duplicate\": true, \"count\": 1, \"blockingSubTypes\": [\"PanelLowGeneration\"]}");

        assertTrue(checker.hasOpenTicket(alert));
    }

    @Test
    @DisplayName("im-services reporting no duplicate allows the alert")
    void notDuplicate_returnsFalse() throws Exception {
        facilityResolvesTo("FAC-1");
        imReturns("{\"duplicate\": false, \"count\": 0, \"blockingSubTypes\": []}");

        assertFalse(checker.hasOpenTicket(alert));
    }

    @Test
    @DisplayName("Request carries the tenant, registry facility id and the raw alert sub-type")
    @SuppressWarnings("unchecked")
    void request_hasExpectedBody() throws Exception {
        facilityResolvesTo("FAC-1");
        imReturns("{\"duplicate\": false}");

        checker.hasOpenTicket(alert);

        ArgumentCaptor<Object> body = ArgumentCaptor.forClass(Object.class);
        verify(restTemplate).postForObject(eq(DEDUP_URL), body.capture(), eq(JsonNode.class));
        Map<String, Object> sent = (Map<String, Object>) body.getValue();
        assertEquals("in", sent.get("tenantId"));
        assertEquals("FAC-1", sent.get("facilityId"));
        assertEquals("LOW_GENERATION", sent.get("alertSubType"));
        assertNotNull(sent.get("RequestInfo"));
    }

    @Test
    @DisplayName("im-services failure lets the ticket be created")
    void imFailure_returnsFalse() {
        facilityResolvesTo("FAC-1");
        when(restTemplate.postForObject(eq(DEDUP_URL), any(), eq(JsonNode.class)))
                .thenThrow(new ResourceAccessException("connection refused"));

        assertFalse(checker.hasOpenTicket(alert));
    }

    @Test
    @DisplayName("Response without a duplicate flag lets the ticket be created")
    void malformedResponse_returnsFalse() throws Exception {
        facilityResolvesTo("FAC-1");
        imReturns("{\"ResponseInfo\": {}}");

        assertFalse(checker.hasOpenTicket(alert));
    }

    @Test
    @DisplayName("Unresolvable registry facility lets the ticket be created without calling im-services")
    void unresolvedFacility_returnsFalse() {
        facilityResolvesTo(null);

        assertFalse(checker.hasOpenTicket(alert));
        verifyNoInteractions(restTemplate);
    }
}
