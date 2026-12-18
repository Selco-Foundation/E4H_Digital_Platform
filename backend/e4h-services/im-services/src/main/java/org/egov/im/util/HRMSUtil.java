package org.egov.im.util;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;
import org.apache.commons.lang3.StringUtils;
import org.egov.common.contract.request.RequestInfo;
import org.egov.im.config.IMConfiguration;
import org.egov.im.repository.ServiceRequestRepository;
import org.egov.im.web.models.RequestInfoWrapper;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.util.CollectionUtils;

import java.util.List;

import static org.egov.im.util.IMConstants.HRMS_DEPARTMENT_JSONPATH;
import static org.egov.im.util.IMConstants.HRMS_EMP_UUID_JSONPATH;
import static org.egov.im.util.IMConstants.ROLE_HOLDER_CHECK_UNAVAILABLE;

@Component
public class HRMSUtil {


    private ServiceRequestRepository serviceRequestRepository;

    private IMConfiguration config;


    @Autowired
    public HRMSUtil(ServiceRequestRepository serviceRequestRepository, IMConfiguration config) {
        this.serviceRequestRepository = serviceRequestRepository;
        this.config = config;
    }

    /**
     * Gets the list of department for the given list of uuids of employees
     *
     * @param uuids
     * @param requestInfo
     * @return
     */
    public List<String> getDepartment(List<String> uuids, RequestInfo requestInfo) {

        StringBuilder url = getHRMSURI(uuids, null, null, null);

        RequestInfoWrapper requestInfoWrapper = RequestInfoWrapper.builder().requestInfo(requestInfo).build();

        Object res = serviceRequestRepository.fetchResult(url, requestInfoWrapper);

        List<String> departments = null;

        try {
            departments = JsonPath.read(res, HRMS_DEPARTMENT_JSONPATH);
        } catch (Exception e) {
            throw new CustomException("PARSING_ERROR", "Failed to parse HRMS response");
        }

        if (CollectionUtils.isEmpty(departments))
            throw new CustomException("DEPARTMENT_NOT_FOUND", "The Department of the user with uuid: " + uuids.toString() + " is not found");

        return departments;

    }

    /**
     * True when at least one active employee holds {@code role} at one of {@code boundaryCodes} (a
     * comma-separated ancestor chain). Throws when HRMS cannot be asked or answers with something
     * unreadable, so callers fail closed rather than read an outage as "nobody".
     */
    public boolean hasActiveRoleHolder(RequestInfo requestInfo, String tenantId, String role, String boundaryCodes) {
        if (StringUtils.isBlank(boundaryCodes)) {
            throw new CustomException(ROLE_HOLDER_CHECK_UNAVAILABLE, "Could not resolve the ticket's jurisdiction. Please retry.");
        }
        StringBuilder url = getHRMSURI(null, tenantId, role, boundaryCodes);
        Object res = serviceRequestRepository.fetchResult(url, RequestInfoWrapper.builder().requestInfo(requestInfo).build());
        if (res == null) {
            throw new CustomException(ROLE_HOLDER_CHECK_UNAVAILABLE, "Could not reach HRMS. Please retry.");
        }
        List<String> uuids;
        try {
            uuids = JsonPath.read(res, HRMS_EMP_UUID_JSONPATH);
        } catch (Exception e) {
            throw new CustomException(ROLE_HOLDER_CHECK_UNAVAILABLE, "Could not read the HRMS response. Please retry.");
        }
        return !CollectionUtils.isEmpty(uuids);
    }

    /**
     * Builds HRMS search URL
     *
     * @param uuids
     * @return
     */

    public StringBuilder getHRMSURI(List<String> uuids, String tenantId, String role, String boundaryCodes) {

        StringBuilder builder = new StringBuilder(config.getHrmsHost());
        builder.append(config.getHrmsEndPoint());
        if (uuids != null) {
            builder.append("?uuids=");
            builder.append(StringUtils.join(uuids, ","));
            builder.append("&tenantId=");
            builder.append(tenantId);

        } else {
            builder.append("?tenantId=");
            builder.append(tenantId);
        }

        if (boundaryCodes != null) {
            builder.append("&boundaryCodes=");
            builder.append(boundaryCodes);
            builder.append("&searchOnlyInBoundary=");
            builder.append(true);
        }
        if (role != null) {
            builder.append("&roles=");
            builder.append(role);
        }
        if ("COMPLAINANT".equals(role) && boundaryCodes == null) {
            builder.append("&searchOnlyInBoundary=");
            builder.append(true);
        }
        builder.append("&isActive=");
        builder.append(true);

        return builder;
    }
}
