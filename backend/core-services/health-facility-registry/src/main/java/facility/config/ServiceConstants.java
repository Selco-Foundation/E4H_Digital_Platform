package facility.config;



public class ServiceConstants {

    private ServiceConstants() {}

    public static final String EXTERNAL_SERVICE_EXCEPTION = "External Service threw an Exception: ";
    public static final String SEARCHER_SERVICE_EXCEPTION = "Exception while fetching from searcher: ";

    public static final String IDGEN_ERROR = "IDGEN ERROR";

    public static final String FACILITY_ADMIN = "FACILITY_ADMIN";
    public static final String SYSTEM_USER = "SYSTEM_USER";
    /** The CRM: approves/rejects facility users' registered-mobile-number change requests. */
    public static final String ROLE_COMPLAINT_ASSESSOR = "COMPLAINT_ASSESSOR";
    public static final String NO_IDS_FOUND_ERROR = "No ids returned from idgen Service";

    public static final String ERROR_WHILE_FETCHING_FROM_MDMS = "Exception occurred while fetching category lists from mdms: ";

    /** The hierarchy level a facility sits at, as boundary-service spells it. */
    public static final String FACILITY_BOUNDARY_TYPE = "Facility";

    /** The top of the hierarchy: a jurisdiction granted here covers every facility. */
    public static final String COUNTRY_BOUNDARY_TYPE = "Country";

    public static final String URL_SHORTENING_ERROR_CODE = "URL_SHORTENING_ERROR";
    public static final String URL_SHORTENING_ERROR_MESSAGE = "Unable to shorten url: ";

    public static final String DOB_FORMAT_Y_M_D = "yyyy-MM-dd";
    public static final String DOB_FORMAT_D_M_Y = "dd/MM/yyyy";
    public static final String ILLEGAL_ARGUMENT_EXCEPTION_CODE = "IllegalArgumentException";
    public static final String OBJECTMAPPER_UNABLE_TO_CONVERT = "ObjectMapper not able to convertValue in userCall";
    public static final String DOB_FORMAT_D_M_Y_H_M_S = "dd-MM-yyyy HH:mm:ss";
    public static final String CREATED_DATE = "createdDate";
    public static final String LAST_MODIFIED_DATE = "lastModifiedDate";
    public static final String DOB = "dob";
    public static final String PWD_EXPIRY_DATE = "pwdExpiryDate";
    public static final String INVALID_DATE_FORMAT_CODE = "INVALID_DATE_FORMAT";
    public static final String INVALID_DATE_FORMAT_MESSAGE = "Failed to parse date format in user";
    public static final String CITIZEN_UPPER = "CITIZEN";
    public static final String CITIZEN_LOWER = "Citizen";
    public static final String USER = "user";

    public static final String PARSING_ERROR = "PARSING ERROR";
    public static final String FAILED_TO_PARSE_BUSINESS_SERVICE_SEARCH = "Failed to parse response of workflow business service search";
    public static final String BUSINESS_SERVICE_NOT_FOUND = "BUSINESSSERVICE_NOT_FOUND";
    public static final String THE_BUSINESS_SERVICE = "The businessService ";
    public static final String NOT_FOUND = " is not found";
    public static final String TENANTID = "?tenantId=";
    public static final String BUSINESS_SERVICES = "&businessServices=";

    // User-analytics event (shared user-analytics-report index, see FacilityAnalyticsService)
    public static final String USER_ANALYTICS_MODULE = "USER_ANALYTICS";
    public static final String MDMS_MASTER_USER_TYPE = "USER_TYPE";
    public static final String ANALYTICS_APPLICATION = "MANAGEMENT_HUB";
    public static final String ANALYTICS_ENTITY_TYPE_FACILITY = "FACILITY";
    public static final String ANALYTICS_EVENT_FACILITY_CREATE = "FACILITY_CREATE";
    public static final String ANALYTICS_EVENT_FACILITY_UPDATE = "FACILITY_UPDATE";

}
