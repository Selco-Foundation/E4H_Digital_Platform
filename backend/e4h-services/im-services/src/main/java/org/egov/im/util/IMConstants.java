package org.egov.im.util;

import lombok.NoArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Set;

@Component
@NoArgsConstructor
public class IMConstants {


    public static final String IM_BUSINESSSERVICE = "Incident";

    public static final String IM_BUSINESSSERVICE_HIGH = "Incident_High";

    public static final String IM_BUSINESSSERVICE_MEDIUM = "Incident_Medium";

    public static final String IM_BUSINESSSERVICE_LOW = "Incident_Low";

    public static final String USERTYPE_EMPLOYEE = "EMPLOYEE";

    public static final String USERTYPE_CITIZEN = "CITIZEN";

    public static final String IM_MODULENAME = "im-services";

    public static final String IM_WF_REOPEN = "REOPEN";
    
    public static final String IM_MODULE = "rainmaker-im";

    public static final String MDMS_SERVICEDEF = "ServiceDefs";

    public static final String MDMS_MODULE_NAME = "Incident";

    // SEM user-analytics MDMS
    public static final String USER_ANALYTICS_MODULE = "USER_ANALYTICS";
    public static final String MDMS_MASTER_SEM = "SEM";
    public static final String MDMS_MASTER_USER_TYPE = "USER_TYPE";
    public static final String SEM_JSONPATH = "$.MdmsRes." + USER_ANALYTICS_MODULE + "." + MDMS_MASTER_SEM;
    public static final String USER_TYPE_JSONPATH = "$.MdmsRes." + USER_ANALYTICS_MODULE + "." + MDMS_MASTER_USER_TYPE;

    // SEM event constants
    public static final String SEM_APPLICATION = "SAURA_EMITRA";
    public static final String SEM_ENTITY_TYPE = "TICKET";

    // Login user-analytics event constants
    public static final String USER_LOGIN_EVENT_TYPE = "USER_LOGIN";
    public static final String USER_LOGIN_ENTITY_TYPE = "USER";

    // Kibana login user-analytics event constants
    public static final String KIBANA_LOGIN_EVENT_TYPE = "KIBANA_LOGIN";
    public static final String KIBANA_APPLICATION = "KIBANA";
    public static final String KIBANA_LOGIN_ENTITY_TYPE = "KIBANA_USER";
    /** Value of the {@code event} field on the Kibana audit messages we translate. */
    public static final String KIBANA_LOGIN_SOURCE_EVENT = "kibana_login";

    /**
     * Applications allowed to report a login. Kept as a regex so it can be used directly in the
     * {@code @Pattern} on {@code UserRequest.application} — the caller declares which front-end the
     * login came from, and the value is written to the shared user-analytics-report index as-is.
     */
    public static final String APPLICATION_PATTERN = "SAURA_EMITRA|FIELD_ASSIST|MANAGEMENT_HUB";

    // Localization module holding the Boundary_* codes used to resolve the localized state name
    public static final String BOUNDARY_LOCALIZATION_MODULE = "rainmaker-in";

    public static final String MDMS_SERVICEDEF_SEARCH = "$.MdmsRes.Incident.ServiceDefs[?(@.serviceCode=='{SERVICEDEF}')]";

    /** Incident.ActionLimits: how many times a repeatable workflow action may be taken on one ticket. */
    public static final String MDMS_ACTION_LIMITS = "ActionLimits";

    /** Incident.ResolvedBy: the CRM Resolve "Resolved By" options (#3374 FR-8), read by sem-ui and the validator. */
    public static final String MDMS_RESOLVED_BY = "ResolvedBy";

    public static final String MDMS_ACTION_LIMITS_JSONPATH = "$.MdmsRes." + MDMS_MODULE_NAME + "." + MDMS_ACTION_LIMITS;

    public static final String ACTION_LIMIT_REACHED = "ACTION_LIMIT_REACHED";

    public static final String PREVIOUS_VENDOR_NOT_FOUND = "PREVIOUS_VENDOR_NOT_FOUND";

    public static final String SAME_VENDOR_ORGANISATION = "SAME_VENDOR_ORGANISATION";

    public static final String NEW_VENDOR_REQUIRED = "NEW_VENDOR_REQUIRED";

    /** HTTP 409: the ticket changed since the caller loaded it. */
    public static final String TICKET_ALREADY_ACTIONED = "TICKET_ALREADY_ACTIONED";

    public static final String STATE_SPOC_NOT_MAPPED = "STATE_SPOC_NOT_MAPPED";

    public static final String TECH_POC_NOT_MAPPED = "TECH_POC_NOT_MAPPED";

    public static final String ROLE_HOLDER_CHECK_UNAVAILABLE = "ROLE_HOLDER_CHECK_UNAVAILABLE";

    // incident.additionalDetail keys written by ActionResponseService (Q-5, Q-11)
    public static final String ASSESSED_ISSUE = "assessedIssue";
    public static final String ASSESSED_ISSUE_HISTORY = "assessedIssueHistory";
    public static final String RESOLVED_BY = "resolvedBy";
    public static final String RESOLVE_RESPONSES = "resolveResponses";
    public static final String SPC_RESPONSES = "spcResponses";
    public static final String OOW_RESPONSES = "oowResponses";
    public static final String QUOTATION_REVISIONS = "quotationRevisions";
    public static final String ACTION_RESPONSES = "actionResponses";

    /** Kept from the stored ticket on every update: the client cannot rewrite or drop them. */
    public static final List<String> SERVER_OWNED_DETAIL_KEYS = List.of(ASSESSED_ISSUE, ASSESSED_ISSUE_HISTORY,
            RESOLVED_BY, RESOLVE_RESPONSES, SPC_RESPONSES, OOW_RESPONSES, QUOTATION_REVISIONS, ACTION_RESPONSES);

    /** Actions whose form has the assessed issue field (#3374 FR-18: Resolve and Assign, not Decline; vendor forms). */
    public static final Set<String> ASSESSED_ISSUE_ACTIONS = Set.of(IMConstants.IM_WF_RESOLVE, IMConstants.ASSIGN,
            "SPARE_PART_NEEDED", IMConstants.OUT_OF_WARRANTY_ACTION, IMConstants.SUBMIT_ACTION);

    public static final String ASSESSED_ISSUE_NOT_ALLOWED = "ASSESSED_ISSUE_NOT_ALLOWED";
    public static final String ASSESSED_ISSUE_NOT_EDITABLE = "ASSESSED_ISSUE_NOT_EDITABLE";
    public static final String ASSESSED_ISSUE_INVALID = "ASSESSED_ISSUE_INVALID";

    public static final String REPORTER_TYPE_RMS = "RMS";
    // Facility user issues: Incident.ServiceDefs entries of channel HF (SEM 4.0 Ticket Reporting)
    public static final String HF_CHANNEL = "HF";
    public static final String MDMS_HF_SERVICEDEFS_SEARCH = "$.MdmsRes.Incident.ServiceDefs[?(@.channel=='HF')]";
    /** The facility user issue type of support requests: one ticket per request, no duplicate check. */
    public static final String HF_SUPPORT_TYPE = "ADDITIONAL SUPPORT";
    public static final String HF_UNINSTALL_SUBTYPE = "ADDITIONAL_SUPPORT_UNINSTALLATION_REQUIRED";
    public static final String HF_REINSTALL_SUBTYPE = "ADDITIONAL_SUPPORT_REINSTALLATION_REQUIRED";

    public static final String MDMS_DEPARTMENT_SEARCH = "$.MdmsRes.RAINMAKER-im.ServiceDefs[?(@.serviceCode=='{SERVICEDEF}')].department";

    public static final String HRMS_DEPARTMENT_JSONPATH = "$.Employees.*.assignments.*.department";

    public static final String HRMS_DESIGNATION_JSONPATH = "$.Employees.*.assignments[?(@.department=='{department}')].designation";

    public static final String HRMS_EMP_NAME_JSONPATH = "$.Employees.*.user.name";

    public static final String HRMS_EMP_USERNAME_JSONPATH = "$.Employees.*.user.userName";
    
    public static final String HRMS_EMP_MOBILE_JSONPATH = "$.Employees.*.user.mobileNumber";
    
    public static final String HRMS_EMP_UUID_JSONPATH = "$.Employees.*.user.uuid";

    public static final String PENDING_FOR_REASSIGNMENT = "PENDINGFORREASSIGNMENT";

    public static final String APPLY_PENDING_FOR_REASSIGNMENT = "APPLY_PENDINGFORASSIGNMENT";

    public static final String RESOLVE_RESOLVED = "RESOLVE_RESOLVED";

    public static final String REOPEN_PENDING_FOR_ASSIGNMENT = "REOPEN_PENDINGFORASSIGNMENT";

    public static final String REASSIGN_PENDINGATLME = "REASSIGN_PENDINGATLME";

    public static final String REJECT_REJECTED = "REJECT_REJECTED";

    public static final String PENDINGATVENDOR = "PENDINGRESOLUTION";
	
    public static final String CLOSE = "CLOSE";

    public static final String REASSIGN = "REASSIGN";

    public static final String REJECT = "REJECT";

    public static final String REJECTED = "REJECTED";

    public static final String PENDINGFORASSIGNMENT = "PENDINGFORASSIGNMENT";

    public static final String PENDINGFORASSIGNMENT_THEFT = "PENDINGFORASSIGNMENT_THEFT";

    public static final String PENDINGFORASSIGNMENT_RMS_DEVICE = "PENDINGFORASSIGNMENT_RMS_DEVICE";

    public static final String RMS_DEVICE_PENDING_TECH_POC = "RMS_DEVICE_PENDING_TECH_POC";

    public static final String RMS_DEVICE_PENDINGRESOLUTION = "RMS_DEVICE_PENDINGRESOLUTION";

    /** Ticket types that sync to facility_rms_inactive_incident (create/re-open = insert, resolve/decline/close = delete). */
    public static final String TICKET_TYPE_RMS = "RMS Device";
    public static final String TICKET_TYPE_THEFT = "Theft";

    /** CRM issue types that change the facility status (see InstallationTickets for the facility user ones). */
    public static final String TICKET_TYPE_UNINSTALL = "Uninstall";
    public static final String TICKET_TYPE_REINSTALL = "Reinstall";

    public static final String OUT_OF_SCOPE = "OUT_OF_SCOPE";

    public static final String OUT_OF_WARRANTY_PENDING_TECH_POC = "OUT_OF_WARRANTY_PENDING_TECH_POC";

    public static final String PENDING_REVISION = "PENDING_REVISION";

    public static final String OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_2 = "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_2";

    public static final String PENDING_ASSIGNMENT_OUT_OF_WARRANTY = "PENDING_ASSIGNMENT_OUT_OF_WARRANTY";

    /**
     * State SPOC has put an approved out-of-warranty ticket on hold (e.g. funds unavailable). No SLA
     * runs here, and the SLA starts afresh once the ticket leaves this state.
     */
    public static final String OUT_OF_WARRANTY_ON_HOLD = "OUT_OF_WARRANTY_ON_HOLD";

    public static final String IM_WF_ON_HOLD = "ON_HOLD";

    public static final String SYSTEM_FUNCTIONAL_FUNCTIONAL = "FUNCTIONAL";

    public static final String SYSTEM_FUNCTIONAL_NON_FUNCTIONAL = "NON_FUNCTIONAL";

    /** systemFunctional of a ticket while it sits in {@link #OUT_OF_WARRANTY_ON_HOLD}. */
    public static final String SYSTEM_FUNCTIONAL_ON_HOLD = "ON_HOLD";

    public static final String ON_HOLD_REASON_FUND_UNAVAILABLE = "ON_HOLD_REASON_FUND_UNAVAILABLE";

    public static final String ON_HOLD_REASON_OTHER = "ON_HOLD_REASON_OTHER";

    public static final int ON_HOLD_COMMENT_MAX_LENGTH = 500;

    public static final String PENDING_RESOLUTION_OUT_OF_SCOPE = "PENDING_RESOLUTION_OUT_OF_SCOPE";

    // SEM 4.0 states (#3372–#3382). The send-back and updated-quotation counts per vendor are capped by
    // MDMS Incident.ActionLimits, not by extra states.

    /** The vendor's first response again, after a State SPOC or Tech PoC send-back. */
    public static final String PENDING_RESOLUTION_SENT_BACK = "PENDING_RESOLUTION_SENT_BACK";

    public static final String PENDING_REVISION_ROUND_2 = "PENDING_REVISION_ROUND_2";
    public static final String PENDING_REVISION_ROUND_3 = "PENDING_REVISION_ROUND_3";
    public static final String OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_3 = "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_3";
    public static final String OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_4 = "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_4";

    public static final String PENDING_UPDATED_QUOTATION = "PENDING_UPDATED_QUOTATION";
    public static final String PENDING_UPDATED_QUOTATION_ROUND_2 = "PENDING_UPDATED_QUOTATION_ROUND_2";
    public static final String PENDING_UPDATED_QUOTATION_ROUND_3 = "PENDING_UPDATED_QUOTATION_ROUND_3";
    public static final String PENDING_SPOC_QUOTATION_REVIEW = "PENDING_SPOC_QUOTATION_REVIEW";
    public static final String PENDING_SPOC_QUOTATION_REVIEW_ROUND_2 = "PENDING_SPOC_QUOTATION_REVIEW_ROUND_2";
    public static final String PENDING_SPOC_QUOTATION_REVIEW_ROUND_3 = "PENDING_SPOC_QUOTATION_REVIEW_ROUND_3";

    /** An RMS Device ticket the Tech PoC declined. The CRM can REOPEN it to RMS Device intake, or it closes. */
    public static final String RMS_DEVICE_REJECTED = "RMS_DEVICE_REJECTED";

    public static final String RESOLVED = "RESOLVED";

    public static final String CLOSED_AFTER_RESOLUTION = "CLOSEDAFTERRESOLUTION";

    public static final String CLOSED_AFTER_REJECTION = "CLOSEDAFTERREJECTION";

    public static final String RATE = "RATE";

    public static final String APPLY = "APPLY";

    public static final String APPLY_RMS_DEVICE = "APPLY_RMS_DEVICE";

    public static final String APPLY_THEFT = "APPLY_THEFT";

    public static final String CITIZEN = "CITIZEN";

    public static final String EMPLOYEE = "EMPLOYEE";
    
    public static final String CRM = "CRM";

    public static final String COMMENT = "COMMENT";

    public static final String COMMENT_DEFAULT = "COMMENT_DEFAULT";

    public static final String DEFAULT = "DEFAULT";

    public static final String ASSIGN_CITIZEN_PENDINGATLME = "ASSIGN_CITIZEN_PENDINGATLME";

    public static final String ASSIGN_EMPLOYEE_PENDINGATLME = "ASSIGN_EMPLOYEE_PENDINGATLME";

    public static final String CLOSE_EMPLOYEE_CLOSED_AFTER_RESOLUTION = "CLOSE_CLOSEDAFTERRESOLUTION";

    public static final String REASSIGN_CITIZEN_PENDINGATLME = "REASSIGN_CITIZEN_PENDINGATLME";

    public static final String REASSIGN_EMPLOYEE_PENDINGATLME = "REASSIGN_EMPLOYEE_PENDINGATLME";

    public static final String REJECT_CITIZEN_REJECTED = "REJECT_CITIZEN_REJECTED";

    public static final String REOPEN_CITIZEN_PENDINGFORASSIGNMENT = "REOPEN_CITIZEN_PENDINGFORASSIGNMENT";

    public static final String REOPEN_EMPLOYEE_PENDINGFORASSIGNMENT = "REOPEN_EMPLOYEE_PENDINGFORASSIGNMENT";

    public static final String RESOLVE_CITIZEN_RESOLVED = "RESOLVE_CITIZEN_RESOLVED";

    public static final String APPLY_PENDINGFORASSIGNMENT = "APPLY_PENDINGFORASSIGNMENT";

    public static final String APPLY_RMS_DEVICE_PENDINGFORASSIGNMENT_RMS_DEVICE =
            "APPLY_RMS_DEVICE_PENDINGFORASSIGNMENT_RMS_DEVICE";

    public static final String APPLY_THEFT_PENDINGFORASSIGNMENT_THEFT =
            "APPLY_THEFT_PENDINGFORASSIGNMENT_THEFT";

    public static final String REASSIGN_PENDING_FOR_REASSIGNMENT = "REASSIGN_PENDINGFORREASSIGNMENT";

    public static final String ASSIGN = "ASSIGN";
    public static final String SENDBACK = "SENDBACK";

    public static final String ASSIGN_PENDING_AT_LME = "ASSIGN_PENDINGATLME";
    
    public static final String SENDBACK_PENDINGFORASSIGNMENT="SENDBACK_PENDINGFORASSIGNMENT";
    
    public static final String ASSIGN_PENDINGRESOLUTION = "ASSIGN_PENDINGRESOLUTION";

    public static final String ASSIGN_RMS_DEVICE_PENDINGRESOLUTION = "ASSIGN_" + RMS_DEVICE_PENDINGRESOLUTION;
    public static final String RATE_CLOSED_AFTER_REJECTION = "RATE_CLOSEDAFTERREJECTION";

    public static final String RATE_CLOSED_AFTER_RESOLUTION = "RATE_CLOSEDAFTERRESOLUTION";

    public static final List<String> NOTIFICATION_ENABLE_FOR_STATUS = Collections
            .unmodifiableList(Arrays.asList(SENDBACK_PENDINGFORASSIGNMENT,ASSIGN_PENDINGRESOLUTION,ASSIGN_RMS_DEVICE_PENDINGRESOLUTION,APPLY_PENDING_FOR_REASSIGNMENT,RESOLVE_RESOLVED,REOPEN_PENDING_FOR_ASSIGNMENT,REASSIGN_PENDINGATLME,
                    REJECT_REJECTED,ASSIGN_CITIZEN_PENDINGATLME,ASSIGN_EMPLOYEE_PENDINGATLME,CLOSE_EMPLOYEE_CLOSED_AFTER_RESOLUTION,
                    REASSIGN_CITIZEN_PENDINGATLME,REASSIGN_EMPLOYEE_PENDINGATLME,REJECT_CITIZEN_REJECTED,REOPEN_CITIZEN_PENDINGFORASSIGNMENT,
                    REOPEN_EMPLOYEE_PENDINGFORASSIGNMENT,RESOLVE_CITIZEN_RESOLVED,APPLY_PENDINGFORASSIGNMENT,
                    APPLY_RMS_DEVICE_PENDINGFORASSIGNMENT_RMS_DEVICE, APPLY_THEFT_PENDINGFORASSIGNMENT_THEFT,
                    COMMENT, COMMENT_DEFAULT, DEFAULT,
                    REASSIGN_PENDING_FOR_REASSIGNMENT, ASSIGN_PENDING_AT_LME, RATE_CLOSED_AFTER_REJECTION, RATE_CLOSED_AFTER_RESOLUTION));

    public static final String NOTIFICATION_LOCALE = "en_IN";


    public static final String COMMON_MODULE = "rainmaker-common";

    public static final String DATE_PATTERN = "dd/MM/yyyy";

    public static final String IM_WF_RESOLVE = "RESOLVE";
    
    public static final String IM_WF_SENDBACK = "SENDBACK";

    public static final String USREVENTS_EVENT_TYPE = "SYSTEMGENERATED";

    public static final String USREVENTS_EVENT_NAME = "im";

    public static final String USREVENTS_EVENT_POSTEDBY = "SYSTEM-im";

    public static final String IMAGE_DOCUMENT_TYPE = "PHOTO";
    // Workflow document type of the FIR / complaint letter mandatory on a theft ticket
    public static final String FIR_DOCUMENT_TYPE = "FIR";

    public static final String MDMS_DATA_JSONPATH = "$.MdmsRes.RAINMAKER-im.ServiceDefs";

    public static final String MDMS_DATA_SERVICE_CODE_KEYWORD = "serviceCode";

    public static final String MDMS_DATA_SLA_KEYWORD = "slaHours";

    public static final String COMPLAINTS_RESOLVED = "complaintsResolved";

    public static final String AVERAGE_RESOLUTION_TIME = "averageResolutionTime";

    public static final String TENANTID_MDC_STRING = "TENANTID";

    public static String SCHEMA_REPLACE_STRING = "{schema}";

    public static final String DESIGNATION = "designation";

    public static final String DEPARTMENT = "department";


    public static final String PENDING_ASSIGNMENT_PREFIX = "PENDING_ASSIGNMENT_";

    public static final String PENDING_RESOLUTION_PREFIX = "PENDING_RESOLUTION_";

    public static final String ROLE_COMPLAINANT = "COMPLAINANT";
    public static final String ROLE_COMPLAINT_ASSESSOR = "COMPLAINT_ASSESSOR";
    public static final String ROLE_COMPLAINT_RESOLVER = "COMPLAINT_RESOLVER";
    public static final String ROLE_COMPLAINT_FACILITATOR_1 = "COMPLAINT_FACILITATOR_1";
    public static final String ROLE_COMPLAINT_FACILITATOR_2 = "COMPLAINT_FACILITATOR_2";

    // STATE_LEVEL_ROLES removed: HRMS searches now walk the ticket's ancestor chain, so there is no
    // list of roles-held-above-the-facility to keep in sync. Any role may be held at any level.

    // Placeholder indexed for a ticket that has never been assigned to a COMPLAINT_RESOLVER.
    public static final String MAPPED_VENDOR_NOT_APPLICABLE = "Not Applicable";

    // currentOwner indexed for a ticket in OUT_OF_WARRANTY_ON_HOLD: it is waiting on no one.
    public static final String CURRENT_OWNER_NOT_APPLICABLE = "Not Applicable";

    public static final String PENDING_RESOLUTION_OUT_OF_WARRANTY = "PENDING_RESOLUTION_OUT_OF_WARRANTY";

    public static final String PENDING_RESOLUTION_SPARE_PART_NEEDED = "PENDING_RESOLUTION_SPARE_PART_NEEDED";

    public static final String OUT_OF_WARRANTY_ACTION = "OUT_OF_WARRANTY";
    public static final String MARK_OUT_OF_SCOPE_ACTION = "MARK_OUT_OF_SCOPE";
    public static final String REVISE_ACTION = "REVISE";
    public static final String SUBMIT_ACTION = "SUBMIT";
    public static final String APPROVE_ACTION = "APPROVE";
    /** State SPOC: not out of scope, back to the same vendor (capped by ActionLimits). */
    public static final String OOS_SEND_BACK = "OOS_SEND_BACK";
    /** Tech PoC: not out of warranty, back to the same vendor (capped by ActionLimits). */
    public static final String OOW_SEND_BACK = "OOW_SEND_BACK";
    /** Vendor's out-of-warranty submission after a spare-part change; it has its own form. */
    public static final String OOW_SPARE_PART = "OOW_SPARE_PART";
    public static final String REQUEST_UPDATED_QUOTATION = "REQUEST_UPDATED_QUOTATION";
    public static final String SUBMIT_UPDATED_QUOTATION = "SUBMIT_UPDATED_QUOTATION";
    /** Tech PoC declines an RMS Device ticket, to RMS_DEVICE_REJECTED. */
    public static final String DECLINE_ACTION = "DECLINE";

    public static final String ASIA_KOLKATA = "Asia/Kolkata";

    public static final Set<String> SLA_CLOCK_STOPPED_STATUSES =
            Set.of(REJECTED, RMS_DEVICE_REJECTED, CLOSED_AFTER_REJECTION, RESOLVED, CLOSED_AFTER_RESOLUTION);

    // A ticket counts as nearing SLA once this share of its state SLA (or less) is left.
    public static final double NEARING_SLA_REMAINING_RATIO = 0.3;

    public static final String PENDINGFORASSIGNMENT_PREFIX = "PENDINGFORASSIGNMENT_";

    /**
     * State SPOC on an out-of-scope ticket: give it to a vendor from another organisation, landing in
     * PENDINGRESOLUTION. A SPOC action in the business service since SEM 4.0 (#3380); the send-back
     * counts in Incident.ActionLimits reset on it.
     */
    public static final String ASSIGN_NEW_VENDOR = "ASSIGN_NEW_VENDOR";

    /**
     * Roles whose work is pooled rather than owned: a ticket waiting on one of them is left with no
     * assignee, so that every holder of the role with jurisdiction over the ticket's boundary sees it
     * and can act on it, and every one of them is sent the SMS for it. A holder may be posted at state,
     * district or block level, so several of them can cover the same ticket.
     *
     * @see org.egov.im.service.WorkflowService#clearAssigneesForPooledState
     */
    public static final List<String> POOLED_ROLES = Collections.unmodifiableList(Arrays.asList(
            ROLE_COMPLAINT_ASSESSOR,        // CRM - kept in step with the inbox's POOLED_ROLES
            ROLE_COMPLAINT_FACILITATOR_1,   // State SPOC
            ROLE_COMPLAINT_FACILITATOR_2)); // Tech POC

    // Machine roles - the ones no real user holds - moved to im.workflow.machine.roles. They now
    // decide whether an action skips the jurisdiction check, and the workflow definition that grants
    // them is a database row that can change without a release, so the list is configuration.

    /**
     * Statuses in which a vendor holds the ticket. The most recent transition into one of them names
     * the vendor that was working the ticket - there is no vendor column on the incident, the
     * assignment lives only in the workflow history.
     */
    public static final List<String> VENDOR_HOLDING_STATUSES = Collections.unmodifiableList(Arrays.asList(
            PENDINGATVENDOR,                        // "PENDINGRESOLUTION"
            RMS_DEVICE_PENDINGRESOLUTION,
            PENDING_RESOLUTION_OUT_OF_SCOPE,
            PENDING_RESOLUTION_OUT_OF_WARRANTY,
            PENDING_RESOLUTION_SPARE_PART_NEEDED,
            PENDING_RESOLUTION_SENT_BACK,
            PENDING_REVISION,
            PENDING_REVISION_ROUND_2,
            PENDING_REVISION_ROUND_3,
            PENDING_UPDATED_QUOTATION,
            PENDING_UPDATED_QUOTATION_ROUND_2,
            PENDING_UPDATED_QUOTATION_ROUND_3));

    /** Vendor actions whose assigner is the vendor working the ticket (the fallback for the previous vendor). */
    public static final Set<String> VENDOR_SUBMISSION_ACTIONS = Set.of(MARK_OUT_OF_SCOPE_ACTION, OUT_OF_WARRANTY_ACTION,
            OOW_SPARE_PART, SUBMIT_ACTION, SUBMIT_UPDATED_QUOTATION);
}
