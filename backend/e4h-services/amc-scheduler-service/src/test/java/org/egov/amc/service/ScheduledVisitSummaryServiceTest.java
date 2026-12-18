package org.egov.amc.service;

import org.egov.amc.repository.ScheduledVisitRepository;
import org.egov.amc.validator.ScheduledVisitValidator;
import org.egov.amc.web.models.ScheduledVisitSearchCriteria;
import org.egov.amc.web.models.ScheduledVisitSearchRequest;
import org.egov.amc.web.models.summary.VisitStatusCount;
import org.egov.amc.web.models.summary.VisitSummaryResponse;
import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ScheduledVisitSummaryServiceTest {

    private static final List<VisitStatusCount> ROWS = List.of(
            new VisitStatusCount("DRAFT", 6, 0),
            new VisitStatusCount("SCHEDULED", 4, 3),
            new VisitStatusCount("PENDING_OTP_APPROVAL", 2, 1),
            new VisitStatusCount("PENDING_APPROVAL", 3, 0),
            new VisitStatusCount("REJECTED", 1, 1),
            new VisitStatusCount("APPROVED", 9, 0),
            new VisitStatusCount("EXPIRED", 5, 0));

    @Test
    @DisplayName("statuses fold into the AMC tab's groups; delayed is summed across statuses")
    void groups() {
        VisitSummaryResponse response = ScheduledVisitSummaryService.summarize(ROWS);

        assertEquals(30, response.getTotal());
        assertEquals(4, response.getDue());
        assertEquals(10, response.getAssigned());
        assertEquals(5, response.getDelayed());
        assertEquals(3, response.getPendingApproval());
        assertEquals(2, response.getPendingCode());
        assertEquals(1, response.getRejected());
        assertEquals(9, response.getApproved());
        assertEquals(5L, response.getStatusCounts().get("EXPIRED"));
    }

    @Test
    @DisplayName("no visit: every count is zero")
    void empty() {
        VisitSummaryResponse response = ScheduledVisitSummaryService.summarize(List.of());

        assertEquals(0, response.getTotal());
        assertEquals(0, response.getDelayed());
        assertTrue(response.getStatusCounts().isEmpty());
    }

    @Test
    @DisplayName("validated like the search; statuses and delayed filters are dropped before counting")
    void filtersDropped() {
        ScheduledVisitRepository repository = mock(ScheduledVisitRepository.class);
        ScheduledVisitValidator validator = mock(ScheduledVisitValidator.class);
        when(repository.getScheduledVisitStatusSummary(any(), anyLong())).thenReturn(ROWS);
        ScheduledVisitSummaryService service = new ScheduledVisitSummaryService(repository, validator);
        ScheduledVisitSearchRequest request = ScheduledVisitSearchRequest.builder()
                .RequestInfo(new RequestInfo())
                .searchCriteria(ScheduledVisitSearchCriteria.builder().tenantId("in")
                        .statuses(List.of("APPROVED")).delayed(true).build())
                .build();

        VisitSummaryResponse response = service.summarize(request, "in");

        verify(validator).validateSearchScheduledVisitRequest(request, 0, 0, "in");
        ArgumentCaptor<ScheduledVisitSearchRequest> searched = ArgumentCaptor.forClass(ScheduledVisitSearchRequest.class);
        verify(repository).getScheduledVisitStatusSummary(searched.capture(), anyLong());
        assertNull(searched.getValue().getSearchCriteria().getStatuses());
        assertNull(searched.getValue().getSearchCriteria().getDelayed());
        assertEquals(30, response.getTotal());
    }

    @Test
    @DisplayName("a request without searchCriteria is refused before any query")
    void missingCriteria() {
        ScheduledVisitRepository repository = mock(ScheduledVisitRepository.class);
        ScheduledVisitSummaryService service = new ScheduledVisitSummaryService(repository, mock(ScheduledVisitValidator.class));

        assertThrows(CustomException.class, () -> service.summarize(
                ScheduledVisitSearchRequest.builder().RequestInfo(new RequestInfo()).build(), "in"));
        verifyNoInteractions(repository);
    }
}
