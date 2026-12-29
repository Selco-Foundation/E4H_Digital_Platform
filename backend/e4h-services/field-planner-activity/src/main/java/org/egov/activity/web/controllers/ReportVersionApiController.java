package org.egov.activity.web.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.egov.activity.service.ReportVersionService;
import org.egov.activity.web.models.reportversion.ReportVersionDiff;
import org.egov.activity.web.models.reportversion.ReportVersionRequest;
import org.egov.activity.web.models.reportversion.ReportVersionSearchResponse;
import org.egov.common.utils.ResponseInfoFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Read-only history of an activity facility's installation report submissions. */
@RestController
@RequestMapping("/v1/activities/report-versions")
@RequiredArgsConstructor
public class ReportVersionApiController {

    private final ReportVersionService reportVersionService;

    @PostMapping("/_search")
    public ResponseEntity<ReportVersionSearchResponse> search(@Valid @RequestBody ReportVersionRequest request) {
        return ResponseEntity.ok(new ReportVersionSearchResponse(
                ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true),
                reportVersionService.search(request.getCriteria())));
    }

    @PostMapping("/_diff")
    public ResponseEntity<ReportVersionDiff> diff(@Valid @RequestBody ReportVersionRequest request) {
        ReportVersionDiff diff = reportVersionService.diff(request.getCriteria());
        diff.setResponseInfo(ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true));
        return ResponseEntity.ok(diff);
    }
}
