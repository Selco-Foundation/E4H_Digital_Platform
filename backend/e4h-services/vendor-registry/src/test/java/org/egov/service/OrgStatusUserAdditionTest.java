package org.egov.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.contract.request.RequestInfo;
import org.egov.config.Configuration;
import org.egov.kafka.OrganizationProducer;
import org.egov.repository.OrganisationRepository;
import org.egov.tracer.model.CustomException;
import org.egov.util.OrgAdminScopeResolver;
import org.egov.validator.OrganisationServiceValidator;
import org.egov.validator.OrganisationUserServiceValidator;
import org.egov.web.models.ApplicationStatus;
import org.egov.web.models.OrgRequest;
import org.egov.web.models.OrgUserRequest;
import org.egov.web.models.Organisation;
import org.egov.web.models.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import static org.egov.validator.OrganisationUserServiceValidator.ERR_ORG_NOT_ACTIVE;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** No user is added to an INACTIVE or SUSPENDED organisation: not through Add User, not as a new PoC. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class OrgStatusUserAdditionTest {

    private static final String ORG_ID = "org-1";

    @Mock private OrganisationRepository repository;
    @InjectMocks private OrganisationUserServiceValidator userValidator;

    @Mock private OrganisationServiceValidator orgValidator;
    @Mock private OrganisationEnrichmentService enrichmentService;
    @Mock private OrganizationProducer producer;
    @Mock private Configuration configuration;
    @Mock private IndividualService individualService;
    @Mock private NotificationService notificationService;
    @Mock private OrgAdminScopeResolver orgAdminScopeResolver;
    @Mock private PocAdminService pocAdminService;

    private OrganisationService orgService;

    @BeforeEach
    void setUp() {
        orgService = new OrganisationService(orgValidator, repository, enrichmentService, producer, configuration,
                individualService, notificationService, new ObjectMapper(), orgAdminScopeResolver, pocAdminService);
        when(orgAdminScopeResolver.resolve(any())).thenReturn(OrgAdminScopeResolver.OrgScope.unrestricted());
    }

    private static Organisation org(ApplicationStatus status) {
        return Organisation.builder().id(ORG_ID).tenantId("in").orgType("VENDOR").orgStatus(status).isActive(true)
                .orgPocName("Old PoC").orgPocPhone("9999999999").orgPocEmail("old@mail.com").orgPocUsername("old.poc")
                .build();
    }

    private static OrgUserRequest addUser() {
        return OrgUserRequest.builder().requestInfo(new RequestInfo()).organizationId(ORG_ID)
                .user(User.builder().tenantId("in").userName("new.user").build()).build();
    }

    private void validateAddUser() {
        ReflectionTestUtils.invokeMethod(userValidator, "validateUserOrgCreation", addUser());
    }

    @Test
    void addingAUserToAnInactiveOrgIsRefused() {
        when(repository.getOrganisations(any())).thenReturn(List.of(org(ApplicationStatus.INACTIVE)));
        CustomException e = assertThrows(CustomException.class, this::validateAddUser);
        assertEquals(ERR_ORG_NOT_ACTIVE, e.getCode());
    }

    @Test
    void addingAUserToASuspendedOrgIsRefused() {
        when(repository.getOrganisations(any())).thenReturn(List.of(org(ApplicationStatus.SUSPENDED)));
        CustomException e = assertThrows(CustomException.class, this::validateAddUser);
        assertEquals(ERR_ORG_NOT_ACTIVE, e.getCode());
    }

    @Test
    void activeOrOrgsWithNoStatusAcceptUsers() {
        assertDoesNotThrow(() -> OrganisationUserServiceValidator.requireActiveForNewUsers(org(ApplicationStatus.ACTIVE)));
        assertDoesNotThrow(() -> OrganisationUserServiceValidator.requireActiveForNewUsers(org(null)));
    }

    private static OrgRequest update(Organisation organisation) {
        return OrgRequest.builder().requestInfo(new RequestInfo()).organisations(List.of(organisation)).build();
    }

    @Test
    void newPocOnASuspendedOrgIsRefused() {
        when(repository.getOrganisations(any())).thenReturn(List.of(org(ApplicationStatus.SUSPENDED)));
        Organisation incoming = org(ApplicationStatus.SUSPENDED);
        incoming.setOrgPocUsername("new.poc");

        CustomException e = assertThrows(CustomException.class, () -> orgService.updateOrganisationWithoutWorkFlow(update(incoming)));
        assertEquals(ERR_ORG_NOT_ACTIVE, e.getCode());
        verify(pocAdminService, never()).applyChange(any(), any(), any());
        verify(producer, never()).push(any(), any());
    }

    @Test
    void newPocIsAllowedWhenTheSameUpdateReactivatesTheOrg() {
        when(repository.getOrganisations(any())).thenReturn(List.of(org(ApplicationStatus.INACTIVE)));
        Organisation incoming = org(ApplicationStatus.ACTIVE);
        incoming.setOrgPocUsername("new.poc");

        orgService.updateOrganisationWithoutWorkFlow(update(incoming));
        verify(pocAdminService).applyChange(any(), any(), any());
    }

    @Test
    void pocPasswordResetOnAnInactiveOrgIsStillAllowed() {
        when(repository.getOrganisations(any())).thenReturn(List.of(org(ApplicationStatus.INACTIVE)));
        Organisation incoming = org(ApplicationStatus.INACTIVE);
        incoming.setOrgPocPassword("Secret@123");

        orgService.updateOrganisationWithoutWorkFlow(update(incoming));
        verify(pocAdminService).resetPassword(any(), any(), any());
    }
}
