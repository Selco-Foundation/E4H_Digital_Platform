package org.egov.im.service;

import com.jayway.jsonpath.JsonPath;
import lombok.extern.slf4j.Slf4j;
import org.egov.im.repository.IMRepository;
import org.egov.im.util.MDMSUtils;
import org.egov.im.web.models.RmsDeduplicationRequest;
import org.egov.im.web.models.RmsDeduplicationResponse;
import org.egov.tracer.model.CustomException;
import org.springframework.stereotype.Service;

import java.util.*;

import static org.egov.im.util.IMConstants.*;

/**
 * Decides whether an RMS alert would duplicate a ticket already open at the facility.
 *
 * Each ServiceDef may carry an {@code RMSDeduplicationCategory} array naming the RMS alert sub-types
 * (SHUTDOWN, LOW_GENERATION, ...) that an open ticket of that sub-type blocks; {@code ALL} blocks every
 * RMS alert. ServiceDefs without the field never block. The alert is a duplicate when the facility has
 * an open ticket of any blocking sub-type, whatever the ticket's source (RMS, CRM or facility staff).
 */
@Slf4j
@Service
public class RmsDeduplicationService {

    private final MDMSUtils mdmsUtils;
    private final IMRepository repository;

    public RmsDeduplicationService(MDMSUtils mdmsUtils, IMRepository repository) {
        this.mdmsUtils = mdmsUtils;
        this.repository = repository;
    }

    public RmsDeduplicationResponse check(RmsDeduplicationRequest request) {
        String tenantId = request.getTenantId();
        String facilityId = request.getFacilityId().trim();
        String alertSubType = request.getAlertSubType().trim();

        List<String> blockingSubTypes = findBlockingSubTypes(request, alertSubType);
        int count = repository.countOpenIncidentsAtFacility(tenantId, facilityId, blockingSubTypes);

        log.info("RMS deduplication facilityId={} alertSubType={} blockingSubTypes={} openCount={}",
                facilityId, alertSubType, blockingSubTypes, count);
        return RmsDeduplicationResponse.builder()
                .duplicate(count > 0)
                .count(count)
                .blockingSubTypes(blockingSubTypes)
                .build();
    }

    private List<String> findBlockingSubTypes(RmsDeduplicationRequest request, String alertSubType) {
        List<Map<String, Object>> serviceDefs;
        try {
            Object mdmsData = mdmsUtils.fetchMDMSData(request.getRequestInfo(), request.getTenantId(),
                    MDMS_MODULE_NAME, Collections.singletonList(MDMS_SERVICEDEF), null);
            serviceDefs = JsonPath.read(mdmsData, MDMS_ACTIVE_SERVICEDEFS_JSONPATH);
        } catch (Exception e) {
            throw new CustomException("RMS_DEDUPLICATION_MDMS_ERROR",
                    "Failed to read ServiceDefs from MDMS: " + e.getMessage());
        }

        List<String> blockingSubTypes = new ArrayList<>();
        for (Map<String, Object> serviceDef : serviceDefs) {
            Object serviceCode = serviceDef.get(MDMS_SERVICEDEF_CODE);
            if (serviceCode != null && blocks(serviceDef.get(MDMS_RMS_DEDUPLICATION_CATEGORY), alertSubType)) {
                blockingSubTypes.add(serviceCode.toString());
            }
        }
        return blockingSubTypes;
    }

    private static boolean blocks(Object categories, String alertSubType) {
        if (!(categories instanceof Collection<?> values)) {
            return false;
        }
        for (Object value : values) {
            if (value == null) {
                continue;
            }
            String category = value.toString().trim();
            if (category.equalsIgnoreCase(RMS_DEDUPLICATION_CATEGORY_ALL) || category.equalsIgnoreCase(alertSubType)) {
                return true;
            }
        }
        return false;
    }
}
