import { useQuery, useQueryClient } from "react-query";
import { REVIEWER_ROLE } from "../constants/Roles";
import { ActivityService } from "../services/Activity";
import { isRectificationSite } from "../components/Custom/RectificationBadge";

const formatFacilities = (facilities) => {
  return facilities?.map((row) => ({
      id: row?.activityFacility?.id,
      facilityName: row?.activityFacility?.facility?.facility_name,
      facilityId: row?.activityFacility?.facilityId,
      status: row?.activityFacility?.status,
      block: row?.activityFacility?.facility?.boundary?.block,
      district: row?.activityFacility?.facility?.boundary?.district,
      assigned: row?.activityFacility?.staffVendorName,
      isRectificationSite: isRectificationSite(row?.activityFacility?.additionalDetails),
      // Whether the signed-in user is the reviewer this installation is assigned to; decided by the backend.
      canAct: row?.activityFacility?.canAct === true,
  }));
}

const fetchFacilities = async (filter, limit, offset) => {
  const facilitiesResponse = await ActivityService.fetchActivityFacilities(filter, limit, offset);
  return {
    facilities: formatFacilities(facilitiesResponse.facility),
    totalCount: facilitiesResponse.TotalCount,
  }
}

const useFacility = (projectQueryFilter, pageSize, pageOffset) => {

  const { project, facilityFilterQuery, facilitySearchQuery } = projectQueryFilter;

  const filter = {
    ActivityFacility: {
      tenantId: Digit.ULBService.getCurrentTenantId(),
      // Only installations the user reviews, not ones they see through another role.
      assignedRoles: [REVIEWER_ROLE],
    },
    moduleSearchCriteria: {}
  };

  if (project?.fieldPlanId) {
    filter.ActivityFacility.fieldPlanIds = project.fieldPlanId;
  }

  if (project?.activityCode) {
    filter.ActivityFacility.activityCodes = project.activityCode;
  }

  if (project?.tenantId) {
    filter.ActivityFacility.tenantId = project.tenantId;
  }

  if (project?.id?.length) {
    filter.ActivityFacility.ids = project.id;
  }

  if (facilityFilterQuery?.boundary) {
    filter.ActivityFacility.boundaryCodes = facilityFilterQuery.boundary;
  }

  if (facilityFilterQuery?.status) {
    filter.ActivityFacility.statuses = facilityFilterQuery.status;
  }

  // Partial, case-insensitive match. `name` is how filters saved in the URL before searchText kept it.
  // Bulk approve with "select all" (ActivityService.bulkApproveActivityFacilities) sends the same term.
  const searchText = facilitySearchQuery?.searchText || facilitySearchQuery?.name;
  if (searchText) {
    filter.ActivityFacility.searchText = searchText;
  }

  const limit = pageSize || 10;
  const offset = pageOffset || 0;

  const queryClient = useQueryClient();
  const { isLoading, isFetching, isError, error, data } = useQuery(
    ["FACILITY", filter, limit, offset],
    () => fetchFacilities(filter, limit, offset)
  );

  return {
    isLoading, isFetching, isError, error, data,
    revalidate: () => queryClient.invalidateQueries(["FACILITY"]),
    revalidateFacilityDetails: () => queryClient.invalidateQueries(["FACILITY_DETAILS"])
  }
}

export default useFacility;
