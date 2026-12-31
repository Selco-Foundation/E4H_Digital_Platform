package org.egov.amc.web.controllers;


import io.swagger.annotations.ApiParam;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.egov.amc.service.ScheduledVisitService;
import org.egov.amc.service.ScheduledVisitSummaryService;
import org.egov.amc.service.VisitInstallationEnricher;
import org.egov.amc.web.models.summary.VisitSummaryResponse;
import org.egov.amc.web.models.*;
import org.egov.common.contract.models.RequestInfoWrapper;
import org.egov.common.contract.response.ResponseInfo;
import org.egov.common.models.core.URLParams;
import org.egov.common.utils.ResponseInfoFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;


@Controller
@RequestMapping("/v1/visit")
@Validated
@Slf4j
public class ScheduledVisitController {
    private final ScheduledVisitService scheduledVisitService;
    private final ScheduledVisitSummaryService scheduledVisitSummaryService;
    private final VisitInstallationEnricher visitInstallationEnricher;

    @Autowired
    public ScheduledVisitController(ScheduledVisitService assetAmcService, ScheduledVisitSummaryService scheduledVisitSummaryService,
                                    VisitInstallationEnricher visitInstallationEnricher) {
        this.scheduledVisitService = assetAmcService;
        this.scheduledVisitSummaryService = scheduledVisitSummaryService;
        this.visitInstallationEnricher = visitInstallationEnricher;
    }

    @RequestMapping(value = "/_create", method = RequestMethod.POST)
    public ResponseEntity<ScheduledVisitResponse> createScheduledVisit(@ApiParam(value = "Capture details of scheduled visit.", required = true) @Valid @RequestBody ScheduledVisitRequest request) {
        ScheduledVisitRequest enrichedScheduledVisitRequest = scheduledVisitService.createScheduledVisit(request);
        ScheduledVisitResponse response = ScheduledVisitResponse.builder()
                .scheduledVisits(enrichedScheduledVisitRequest.getScheduledVisits())
                .responseInfo(ResponseInfoFactory
                        .createResponseInfo(enrichedScheduledVisitRequest.getRequestInfo(), true))
                .build();
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(response);
    }

    @RequestMapping(value = "/configuration/_generate", method = RequestMethod.POST)
    public ResponseEntity<ScheduledVisitResponse> generateVisits(@Validated @RequestBody VisitGenerationRequest request
    ) {
        log.info("Received request to generate visits for configuration: {}", request);
        ScheduledVisitResponse response = scheduledVisitService.generateScheduledVisits(request);
        return ResponseEntity.accepted().body(response);
    }

    @RequestMapping(value = "/workflow/_update", method = RequestMethod.POST)
    public ResponseEntity<ScheduledVisitResponse> updateScheduledVisit(@ApiParam(value = "Details for the updated workflow visit.", required = true) @Valid @RequestBody VisitReportSubmissionRequest request) throws Exception {
        List<ScheduledVisit> enrichedScheduledVisit = scheduledVisitService.updateVisitWorkflow(request);

        ResponseInfo responseInfo = ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true);
        ScheduledVisitResponse visitResponse = ScheduledVisitResponse.builder().responseInfo(responseInfo).scheduledVisits(enrichedScheduledVisit).build();
        return new ResponseEntity<ScheduledVisitResponse>(visitResponse, HttpStatus.OK);
    }

    @RequestMapping(value = "/_search", method = RequestMethod.POST)
    public ResponseEntity<ScheduledVisitResponse> searchScheduledVisit(
            @ApiParam(value = "Details for the visit.", required = true) @Valid @RequestBody ScheduledVisitSearchRequest request,
            @Valid @ModelAttribute URLParams urlParams
    ) {
        List<ScheduledVisit> scheduledVisits = scheduledVisitService.searchScheduledVisit(
                request,
                urlParams.getLimit(),
                urlParams.getOffset(),
                urlParams.getTenantId(),
                urlParams.getIncludeDeleted(),
                urlParams.getLastChangedSince()
        );
        Integer count = scheduledVisitService.countAllScheduledVisits(request, urlParams.getTenantId(), urlParams.getLastChangedSince(), urlParams.getIncludeDeleted());
        // systemType, totalSystemCapacity and solarSolutionDesignType of the installation
        visitInstallationEnricher.enrich(scheduledVisits);
        // Fetch all transactions by visitIds
        List<String> visitIds = scheduledVisits.stream().map(ScheduledVisit::getId).toList();
        List<Transaction> allTransactions = scheduledVisitService.getTransactionsForVisit(visitIds);
        // Group transactions by visitId
        Map<String, List<Transaction>> txnsByVisitId = allTransactions.stream()
                .collect(Collectors.groupingBy(Transaction::getVisitId));

        for (ScheduledVisit scheduledVisit : scheduledVisits) {
            List<Transaction> txns = txnsByVisitId.getOrDefault(scheduledVisit.getId(), Collections.emptyList());

            List<ProcessInstance> processInstances = scheduledVisitService.getProcessInstanceById(
                    scheduledVisit.getId(),
                    scheduledVisit.getTenantId(),
                    request.getRequestInfo()
            );
            scheduledVisit.setProcessInstances(processInstances);
            scheduledVisit.setTransactions(txns);
        }
        ResponseInfo responseInfo = ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true);
        ScheduledVisitResponse visitResponse = ScheduledVisitResponse.builder().responseInfo(responseInfo).scheduledVisits(scheduledVisits).totalCount(count).build();
        return new ResponseEntity<ScheduledVisitResponse>(visitResponse, HttpStatus.OK);
    }

    /**
     * Counts for the mobile Home screen's AMC tab in one call: due, assigned, delayed, pending
     * approval, pending code, rejected, approved, plus the raw per-status counts. Scoped to the
     * caller exactly like /_search; statuses and delayed in the body are ignored.
     * Body: {"RequestInfo": ..., "searchCriteria": {"tenantId": "in"}}, with ?tenantId=in.
     */
    @RequestMapping(value = "/_summary", method = RequestMethod.POST)
    public ResponseEntity<VisitSummaryResponse> summary(
            @ApiParam(value = "Filters of the visit search; tenantId is enough.", required = true) @RequestBody ScheduledVisitSearchRequest request,
            @RequestParam(value = "tenantId", required = false) String tenantId
    ) {
        VisitSummaryResponse response = scheduledVisitSummaryService.summarize(request, tenantId);
        response.setResponseInfo(ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true));
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

    @RequestMapping(value = "/amc-summary/_search", method = RequestMethod.POST)
    public ResponseEntity<FacilityAmcSummaryResponse> searchAmcSummary(
            @ApiParam(value = "List of facilityIds to build the AMC visit summary for.", required = true) @Valid @RequestBody ScheduledVisitSearchRequest request,
            @Valid @ModelAttribute URLParams urlParams
    ) {
        List<FacilityAmcSummary> facilitiesAmcSummary = scheduledVisitService.getFacilityAmcSummary(request, urlParams.getTenantId());
        ResponseInfo responseInfo = ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true);
        FacilityAmcSummaryResponse response = FacilityAmcSummaryResponse.builder()
                .responseInfo(responseInfo)
                .facilitiesAmcSummary(facilitiesAmcSummary)
                .build();
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

    @RequestMapping(value = "/_resend_otp", method = RequestMethod.POST)
    public ResponseEntity<OtpResponse> resendOTP(@ApiParam(value = "Capture details of scheduled visit.", required = true) @Valid @RequestBody ResendOTPRequest request) {
        OtpResponse otpResponse = scheduledVisitService.resendOTP(request);
        return new ResponseEntity<OtpResponse>(otpResponse, HttpStatus.OK);
    }

    @RequestMapping(value = "/_update", method = RequestMethod.POST)
    public ResponseEntity<ScheduledVisitResponse> updateScheduledVisits(
            @ApiParam(value = "Details for the updated scheduled visits.", required = true)
            @Valid @RequestBody ScheduledVisitRequest request) {
        log.info("Received request to update scheduled visits");
        ScheduledVisitRequest enrichedScheduledVisitRequest = scheduledVisitService.updateScheduledVisit(request);
        ScheduledVisitResponse response = ScheduledVisitResponse.builder()
                .scheduledVisits(enrichedScheduledVisitRequest.getScheduledVisits())
                .responseInfo(ResponseInfoFactory
                        .createResponseInfo(enrichedScheduledVisitRequest.getRequestInfo(), true))
                .build();
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(response);
    }

    @RequestMapping(value = "/index/_reindex", method = RequestMethod.POST)
    public ResponseEntity<ReindexResponse> reindexNonDraftVisits(
            @ApiParam(value = "RequestInfo for the reindex trigger.", required = true) @Valid @RequestBody RequestInfoWrapper request,
            @RequestParam(name = "tenantId") String tenantId
    ) {
        log.info("Received request to reindex non-DRAFT scheduled visits for tenantId={}", tenantId);
        int totalIndexed = scheduledVisitService.reindexNonDraftVisits(request.getRequestInfo(), tenantId);
        ResponseInfo responseInfo = ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true);
        ReindexResponse response = ReindexResponse.builder()
                .responseInfo(responseInfo)
                .totalVisitsIndexed(totalIndexed)
                .build();
        return new ResponseEntity<ReindexResponse>(response, HttpStatus.OK);
    }
}
