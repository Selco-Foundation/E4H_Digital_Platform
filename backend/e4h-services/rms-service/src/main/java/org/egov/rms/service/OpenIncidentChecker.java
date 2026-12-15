package org.egov.rms.service;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.rms.config.RMSConfiguration;
import org.egov.rms.model.Alert;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestTemplate;

import java.util.HashMap;
import java.util.Map;

/**
 * Answers "would this alert duplicate a ticket already open at the facility?" by asking im-services'
 * RMS deduplication API. im-services decides which ticket sub-types block the alert from the
 * RMSDeduplicationCategory on each MDMS ServiceDef, and counts open tickets of those sub-types at the
 * registry facility from any source (RMS, CRM, facility staff).
 *
 * When im-services cannot answer (registry facility unresolvable, call fails, malformed response), the
 * alert is treated as not a duplicate so the ticket is still created.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class OpenIncidentChecker {

    private final RMSConfiguration config;
    private final RestTemplate restTemplate;
    private final FacilityServiceClient facilityServiceClient;

    /**
     * @return true when im-services reports an open ticket at the alert's facility that blocks the alert's sub-type.
     */
    public boolean hasOpenTicket(Alert alert) {
        String alertSubType = alert.getAlertSubType().name();
        String registryFacilityId = facilityServiceClient.resolveRegistryFacilityId(alert);
        if (!StringUtils.hasText(registryFacilityId)) {
            log.warn("OPEN_INCIDENT_CHECK_SKIPPED alertId={} facilityId={} hfrId={} subType={} cause=REGISTRY_FACILITY_UNRESOLVED",
                    alert.getId(), alert.getFacilityId(), alert.getHfrId(), alertSubType);
            return false;
        }

        Map<String, Object> body = new HashMap<>();
        body.put("RequestInfo", RequestInfo.builder().apiId("Rainmaker").build());
        body.put("tenantId", config.getDefaultTenantId());
        body.put("facilityId", registryFacilityId);
        body.put("alertSubType", alertSubType);

        try {
            JsonNode response = restTemplate.postForObject(
                    config.getImServiceBaseUrl() + config.getImServiceDeduplicationEndpoint(), body, JsonNode.class);
            JsonNode duplicate = response == null ? null : response.get("duplicate");
            if (duplicate == null || !duplicate.isBoolean()) {
                log.warn("OPEN_INCIDENT_CHECK_SKIPPED alertId={} registryFacilityId={} subType={} cause=DUPLICATE_MISSING_IN_RESPONSE",
                        alert.getId(), registryFacilityId, alertSubType);
                return false;
            }
            log.debug("Open incident check alertId={} registryFacilityId={} subType={} duplicate={} openCount={} blockingSubTypes={}",
                    alert.getId(), registryFacilityId, alertSubType, duplicate.asBoolean(),
                    response.path("count").asInt(), response.path("blockingSubTypes"));
            return duplicate.asBoolean();
        } catch (Exception e) {
            log.warn("OPEN_INCIDENT_CHECK_SKIPPED alertId={} registryFacilityId={} subType={} cause=IM_DEDUPLICATION_FAILED reason={}",
                    alert.getId(), registryFacilityId, alertSubType, e.getMessage());
            return false;
        }
    }
}
