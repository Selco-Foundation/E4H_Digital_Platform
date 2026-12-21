const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const filterFunctions = {
  Incident: (filtersArg) => {
    let { uuid } = Digit.UserService.getUser()?.info || {};

    let searchFilters = {};
    const workflowFilters = {};

    const {
      applicationNumber, searchText, mobileNumber, limit,
      offset, sortBy, sortOrder, total,
      applicationStatus, services, incidentType,
      facility, assignee, nearingSLA, state, district, block, isSystemFunctional, mappedVendorName
    } = filtersArg || {};

    if (filtersArg?.IncidentWrappers) {
      searchFilters.applicationNumber = filtersArg?.incidentId;
    }

    // Only what the user ticked. The statuses a role can act on used to be merged in here from
    // `wfStatus`, and an empty overlap between the two produced `[""]` - a status that matches
    // nothing, so the inbox silently came back empty. The backend derives that set per role now.
    if (applicationStatus) {
      let convertStatus = [applicationStatus];
      if (applicationStatus.includes(",")) {
        convertStatus = applicationStatus.split(",");
      }
      workflowFilters.status = convertStatus;
    }

    if(incidentType){
      let convertIncidentType=[incidentType];
      if(incidentType.includes(",")){
        convertIncidentType=incidentType.split(',')
      }
      searchFilters.incidentType=convertIncidentType;
    }


    if (facility) {
      let convertFacility = [facility];
      if(facility.includes(",")){
        convertFacility = facility.split(',');
      }
      searchFilters.facility = convertFacility;

    } else if (block) {
      let convertBlock = [block];
      if (block.includes(",")) {
        convertBlock = block.split(",");
      }
      searchFilters.block = convertBlock;

    } else if (district) {
      let convertDistrict = [district];
      if (district.includes(",")) {
        convertDistrict = district.split(",");
      }
      searchFilters.district = convertDistrict;

    } else if (state) {
      let convertState = [state];
      if (state.includes(",")) {
        convertState = state.split(",");
      }
      searchFilters.state = convertState;
    }

    if (isSystemFunctional) {
      let convertIsSystemFunctional = [isSystemFunctional];
      if (isSystemFunctional.includes(",")) {
        convertIsSystemFunctional = isSystemFunctional.split(",");
      }
      searchFilters.systemFunctional = convertIsSystemFunctional;
    }

    if (mappedVendorName) {
      searchFilters.mappedVendorName = mappedVendorName;
    }

    // Only reaches here in the all-tickets view: useNewInbox drops it when assignedToMe is on,
    // because the backend decides what "mine" means and a client-sent assignee would be a second,
    // weaker opinion about the same thing.
    if (assignee) {
      searchFilters.assignee = assignee;
    }
    if (mobileNumber) {
      searchFilters.mobileNumber = mobileNumber;
    }
    // Free-text "contains" search from the inbox search box. The backend matches it (case-insensitive)
    // against the ticket number, reporter username and mapped vendor name / user name.
    // `applicationNumber` below is a separate, older match and still works for other callers.
    if (typeof searchText === "string" && searchText.trim()) {
      searchFilters.searchText = searchText.trim();
    }
    if (services) {
      workflowFilters.businessService = services;
    }
    searchFilters["tenantId"] = Digit.ULBService.getCurrentTenantId();
    if (nearingSLA) {
      searchFilters["nearingSLA"] = 3 * DAY;
    }
    //searchFilters["sortOrder"] = "DESC";
   // searchFilters["creationReason"] = ["CREATE", "MUTATION", "UPDATE"];
    workflowFilters["moduleName"] = "Incident";
    workflowFilters["tenantId"]=Digit.ULBService.getCurrentTenantId();

    // if (limit) {
    //   searchFilters.limit = limit;
    // }
    // if (offset) {
    //   searchFilters.offset = offset;
    // }

    // workflowFilters.businessService = "PT.CREATE";
    // searchFilters.mobileNumber = "9898568989";
    return { searchFilters, workflowFilters, limit, offset, sortBy, sortOrder, applicationNumber };
  },
};
