package org.egov.util;

public class OrganisationConstant {

    //Roles

    /**
     * The role an org administrator acts as when they are not a platform admin.
     *
     * Their jurisdictions under this role - not the union across every role they hold - are what
     * scopes the users they can see and manage. A constant rather than configuration because the
     * code is structural: it is the role the org screens are built around.
     */
    public static final String VENDOR_ADMIN = "VENDOR_ADMIN";

    //Modules
    public static final String MDMS_TENANT_MODULE_NAME = "tenant";
    public static final String MDMS_COMMON_MASTERS_MODULE_NAME = "common-masters";
    public static final String MDMS_ORGANIZATION_MODULE_NAME = "Organisation";

    //Masters
    public static final String MASTER_TENANTS = "tenants";
//    public static final String MASTER_ORG_TYPE = "OrgType";
    public static final String MASTER_ORG_TYPE = "OrgType";
    public static final String MASTER_ORG_SUB_TYPE = "OrgSubType";
    public static final String MASTER_ORG_STATUS = "OrgStatus";
    public static final String MASTER_ORG_ROLES = "OrgRoles";
    /** The role names the org screens show: each group names the role codes it stands for. */
    public static final String MASTER_ORG_ROLE_GROUPS = "OrgRoleGroups";
    public static final String MASTER_ORG_FUNC_CLASS = "OrgFunctionClass";
    public static final String MASTER_ORG_TAX_IDENTIFIER = "OrgTaxIdentifier";

    //Role
    public static final String ORG_ADMIN_ROLE_CODE = "ORG_ADMIN";
    public static final String ORG_ADMIN_ROLE_NAME = "Organization admin";
    /**
     * The unscoped platform administrator. Note the word order: ORG_ADMIN (one org) and
     * ORG_PLATFORM_ADMIN (every org) differ only by it, so always compare against these constants.
     */
    public static final String ORG_PLATFORM_ADMIN_ROLE_CODE = "ORG_PLATFORM_ADMIN";
    public static final String PLATFORM_ORG_TYPE = "PLATFORM";
    public static final String VENDOR_ORG_TYPE = "VENDOR";

    /** The country-wide grant given to a user whose roles are all outside jurisdiction scoping. */
    public static final String JURISDICTION_HIERARCHY = "SELCO";
    public static final String DEFAULT_COUNTRY_BOUNDARY = "India";
    public static final String DEFAULT_COUNTRY_BOUNDARY_TYPE = "Country";
    public static final String ORG_CITIZEN_TYPE = "CITIZEN";

    // localization contants
    public static final String ORGANISATION_CREATE_LOCALIZATION_CODE="ORGANISATION_NOTIFICATION_ON_CREATE";
    public static final String ORGANISATION_UPDATE_LOCALIZATION_CODE="ORGANISATION_NOTIFICATION_ON_UPDATE";

    public static final String ORGANISATION_NOTIFICATION_ENG_LOCALE_CODE = "en_IN";

    public static final String ORGANISATION_MODULE_CODE = "rainmaker-common-masters";

    public static final String ORGANISATION_LOCALIZATION_CODES_JSONPATH = "$.messages.*.code";
    public static final String ORGANISATION_LOCALIZATION_MSGS_JSONPATH = "$.messages.*.message";

    //HRMS User Constants
    public static final String HRMS_USER_USERNAME_CODE = "$.Employees.*.user.userName";

    public static final String HRMS_USER_MOBILE_NO = "$.Employees.*.user.mobileNumber";

    public static final String ORGANISATION_ENCRYPT_KEY = "Organization";


}
