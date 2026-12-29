package org.egov.translation.util;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.response.ResponseInfo;

public final class ResponseInfoFactory {

    private ResponseInfoFactory() {
    }

    public static ResponseInfo success(RequestInfo requestInfo) {
        return ResponseInfo.builder()
                .apiId(requestInfo.getApiId())
                .ver(requestInfo.getVer())
                .ts(requestInfo.getTs())
                .msgId(requestInfo.getMsgId())
                .status("successful")
                .build();
    }
}
