import { contextPath, employeeHomePath, translateOr, useAuthStore, useModuleI18n, useTranslate } from "@/shared";
import { BuildingIcon } from "@/ui";
import type { AnyRoute } from "@tanstack/react-router";
import { createRoute, notFound, Outlet, redirect } from "@tanstack/react-router";
import { FaKpis } from "./components/FaOverview";
import { FA_ROUTES } from "./constants/routes";
import { ActivityDetailPage } from "./pages/employee/ActivityDetailPage";
import { AssessmentDetailPage } from "./pages/employee/AssessmentDetailPage";
import { BulkAddFacilitiesPage } from "./pages/employee/BulkAddFacilitiesPage";
import { FacilityDetailPage } from "./pages/employee/FacilityDetailPage";
import { FacilityListPage } from "./pages/employee/FacilityListPage";
import { FACILITY_ADMIN, hasFaAccess } from "./utils/access";
import { toFacilityListSearch } from "./utils/facility-list";

/** Parent route component for all fa pages. Blocks rendering until the rainmaker-fa translations load. */
export function FaModuleWrapper() {
  const { isLoading } = useModuleI18n("fa");
  const { t } = useTranslate();

  if (isLoading) {
    return (
      <div className="flex min-h-[200px] items-center justify-center text-sm text-muted-foreground">
        {translateOr(t, "CORE_COMMON_LOADING", "Loading...")}
      </div>
    );
  }

  return <Outlet />;
}

export function createFaRoutes(_rootRoute: AnyRoute, employeeLayoutRoute: AnyRoute) {
  const basePath = contextPath();
  const faRootPath = `/${basePath}${FA_ROUTES.faRoot}`;
  const facilitiesPath = `/${basePath}${FA_ROUTES.facilities}`;

  const faParentRoute = createRoute({
    getParentRoute: () => employeeLayoutRoute,
    id: "fa-module",
    component: FaModuleWrapper,
    // Anyone but a Facility Admin goes back to Overview before a page renders.
    beforeLoad: () => {
      if (!hasFaAccess(useAuthStore.getState().user?.roles)) {
        throw redirect({ to: employeeHomePath() });
      }
    },
  });

  const faIndexRoute = createRoute({
    getParentRoute: () => faParentRoute,
    path: faRootPath,
    // TanStack Router's fuzzy matching runs this for any unmatched path under faRootPath too, so
    // those are left to the app's not-found handling.
    beforeLoad: ({ location }) => {
      if (location.pathname !== faRootPath) {
        throw notFound();
      }
      throw redirect({ to: facilitiesPath });
    },
  });

  const facilitiesRoute = createRoute({
    getParentRoute: () => faParentRoute,
    path: facilitiesPath,
    validateSearch: toFacilityListSearch,
    component: FacilityListPage,
  });

  const bulkAddRoute = createRoute({
    getParentRoute: () => faParentRoute,
    path: `/${basePath}${FA_ROUTES.bulkAdd}`,
    component: BulkAddFacilitiesPage,
  });

  const facilityRoute = createRoute({
    getParentRoute: () => faParentRoute,
    path: `${facilitiesPath}/$facilityId`,
    component: FacilityDetailPage,
  });

  const activityRoute = createRoute({
    getParentRoute: () => faParentRoute,
    path: `${facilitiesPath}/$facilityId/activities/$activityId`,
    component: ActivityDetailPage,
  });

  const assessmentRoute = createRoute({
    getParentRoute: () => faParentRoute,
    path: `${facilitiesPath}/$facilityId/assessments/$planFacilityId`,
    component: AssessmentDetailPage,
  });

  return {
    routes: [
      faParentRoute,
      faIndexRoute,
      facilitiesRoute,
      bulkAddRoute,
      facilityRoute,
      activityRoute,
      assessmentRoute,
    ],
    navItems: [
      {
        id: "fa-facilities",
        label: "Facilities",
        labelKey: "CS_COMMON_FACILITIES",
        to: facilitiesPath,
        icon: BuildingIcon,
        roles: [FACILITY_ADMIN],
      },
    ],
  };
}

export function createFaModule(rootRoute: AnyRoute, employeeLayoutRoute: AnyRoute) {
  const { routes, navItems } = createFaRoutes(rootRoute, employeeLayoutRoute);

  return { id: "fa", order: 4, routes, navItems, overview: { kpis: FaKpis } };
}
