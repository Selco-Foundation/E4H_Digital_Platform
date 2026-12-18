package org.egov.im.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.im.config.IMConfiguration;
import org.egov.im.repository.ServiceRequestRepository;
import org.egov.im.web.controllers.ConflictExceptionAdvice;
import org.egov.im.web.models.ActionConflictException;
import org.egov.im.web.models.workflow.ProcessInstanceRequest;
import org.egov.tracer.model.ErrorRes;
import org.egov.tracer.model.ServiceCallException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import static org.egov.im.util.IMConstants.TICKET_ALREADY_ACTIONED;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** A transition workflow refuses because the state already moved on is a 409, not a 400. */
class WorkflowServiceConflictTest {

    private ServiceRequestRepository repository;
    private WorkflowService workflowService;

    @BeforeEach
    void setUp() {
        IMConfiguration config = new IMConfiguration();
        config.setWfHost("http://workflow");
        config.setWfTransitionPath("/egov-wf/process/_transition");
        repository = mock(ServiceRequestRepository.class);
        workflowService = new WorkflowService(config, repository, new ObjectMapper(), null, null, null, null, null, null);
    }

    @Test
    void invalidActionFromWorkflowBecomesAConflict() {
        when(repository.fetchResult(any(), any())).thenThrow(new ServiceCallException(
                "{\"Errors\":[{\"code\":\"INVALID ACTION\",\"message\":\"Action OOS_SEND_BACK not found in config\"}]}"));

        ActionConflictException e = assertThrows(ActionConflictException.class,
                () -> workflowService.callWorkFlow(new ProcessInstanceRequest()));
        assertEquals(TICKET_ALREADY_ACTIONED, e.getCode());
    }

    @Test
    void otherWorkflowErrorsAreLeftAsTheyAre() {
        when(repository.fetchResult(any(), any())).thenThrow(new ServiceCallException(
                "{\"Errors\":[{\"code\":\"INVALID ROLE\",\"message\":\"User is not authorized\"}]}"));

        assertThrows(ServiceCallException.class, () -> workflowService.callWorkFlow(new ProcessInstanceRequest()));
    }

    @Test
    void theAdviceAnswers409WithTracersErrorShape() {
        ResponseEntity<ErrorRes> response = new ConflictExceptionAdvice()
                .conflict(new ActionConflictException(TICKET_ALREADY_ACTIONED, "stale"));

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertEquals(TICKET_ALREADY_ACTIONED, response.getBody().getErrors().get(0).getCode());
    }
}
