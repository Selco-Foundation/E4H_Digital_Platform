import { contextPath, employeeHomePath, translateOr, useAuthStore, useModuleI18n, useTranslate } from "@/shared";
import type { AnyRoute } from "@tanstack/react-router";
import { createRoute, notFound, Outlet, redirect } from "@tanstack/react-router";
import { Building2, ClipboardList, FolderKanban, Wrench } from "lucide-react";
import { PmKpis, PmOverviewActions } from "./components/PmOverview";
import { PM_ROUTES } from "./constants/routes";
import { AmcConfigurationsPage } from "./pages/employee/AmcConfigurationsPage";
import { AmcVisitDetailsPage } from "./pages/employee/AmcVisitDetailsPage";
import { AmcVisitsPage } from "./pages/employee/AmcVisitsPage";
import { AssessmentFacilityDetailsPage } from "./pages/employee/AssessmentFacilityDetailsPage";
import { AssessmentPlanDetailsPage } from "./pages/employee/AssessmentPlanDetailsPage";
import { CreateAmcPage } from "./pages/employee/CreateAmcPage";
import { CreateAssessmentPlanPage } from "./pages/employee/CreateAssessmentPlanPage";
import { CreateFieldPlanPage } from "./pages/employee/CreateFieldPlanPage";
import { CreateProjectPage } from "./pages/employee/CreateProjectPage";
import { FacilitiesPage } from "./pages/employee/FacilitiesPage";
import { FacilityDetailsPage } from "./pages/employee/FacilityDetailsPage";
import { FacilityActivityDetailsPage } from "./pages/employee/FacilityActivityDetailsPage";
import { FieldPlanFacilitiesPage } from "./pages/employee/FieldPlanFacilitiesPage";
import { FieldPlansPage } from "./pages/employee/FieldPlansPage";
import { MyProjectsPage } from "./pages/employee/MyProjectsPage";
import { ProjectDetailsPage } from "./pages/employee/ProjectDetailsPage";
import { ProjectPage } from "./pages/employee/ProjectPage";
import type { FacilityDetailsTab } from "./types/facility-details";
import type { ProjectSortField, SortDirection } from "./types/project";
import { hasPmAccess, PM_ROLES } from "./utils/access";
import { toFacilityDetailsTab } from "./utils/facility-details";

export interface ProjectsRouteSearch {
  /** Text typed into the search box: a project's name, type or state. The page size is fixed at 10,
   *  so it isn't in the URL. */
  search?: string;
  pageOffset: number;
  sortBy?: ProjectSortField;
  sortDir: SortDirection;
}

export interface FieldPlansRouteSearch {
  /** Text typed into the search box: a field plan's name. */
  search?: string;
  pageOffset: number;
}

export interface AmcConfigurationsRouteSearch {
  /** Text typed into the search box: a facility's name, or a project's name or number. */
  search?: string;
  pageOffset: number;
}

export interface AmcVisitsRouteSearch {
  /** Text typed into the search box. */
  search?: string;
  pageOffset: number;
  /** Status filter codes (`AMC_VISIT_STATUS_FILTER_CODES`); absent means every visit. */
  status?: string[];
}

export interface FacilitiesRouteSearch {
  /** Text typed into the search box: a facility's name, HFR ID, NIN ID or PoC username. */
  search?: string;
  pageOffset: number;
  /** State codes. */
  state?: string[];
  /** District codes. */
  district?: string[];
  /** Block codes. */
  block?: string[];
  /** Facility boundary codes. */
  facility?: string[];
}

export interface FacilityDetailsRouteSearch {
  /** The open tab; absent means Activity. */
  tab?: FacilityDetailsTab;
}

export interface FieldPlanFacilitiesRouteSearch {
  /** Facility name typed into the search box. */
  search?: string;
  pageOffset: number;
  /** District codes. */
  district?: string[];
  /** Block codes. */
  block?: string[];
  /** Status filter codes (`FACILITY_STATUS_FILTER_CODES`). */
  status?: string[];
}

export interface CreateProjectRouteSearch {
  /** Set once the project is saved, which happens on leaving the geography step. */
  projectId?: string;
  /** The wizard step, 1 to 3. */
  step: number;
}

export interface CreateFieldPlanRouteSearch {
  /** Set once the plan is saved, which happens on leaving the details step. */
  fieldPlanId?: string;
  /** The wizard step, 1 to 4. */
  step: number;
}

export interface CreateAmcRouteSearch {
  /** An AMC plan opened from its project: the upload adds facilities to it. */
  amcPlanId?: string;
  /** The wizard step, 1 to 3. */
  step: number;
}

export interface CreateAssessmentPlanRouteSearch {
  /** Set once the plan is saved, which happens on leaving the details step. */
  assessmentId?: string;
  /** The wizard step, 1 to 3. */
  step: number;
}

export interface AssessmentPlanDetailsRouteSearch {
  /** Facility name typed into the search box. */
  search?: string;
  pageOffset: number;
  /** Facility category codes. */
  category?: string[];
  /** Facility type codes. */
  facilityType?: string[];
  /** District codes. */
  district?: string[];
  /** Block codes. */
  block?: string[];
  /** Remote assessment status codes. */
  remoteStatus?: string[];
  /** On-site assessment status codes. */
  onSiteStatus?: string[];
  /** Result codes. */
  result?: string[];
}

const SORT_FIELDS: ProjectSortField[] = ["startDate", "endDate"];

function toOptionalString(value: unknown): string | undefined {
  // The router JSON-parses search values, so a purely numeric text arrives as a number.
  return value === undefined || value === null || value === "" ? undefined : String(value);
}

function toCodeList(value: unknown): string[] | undefined {
  const codes = Array.isArray(value) ? value.filter((code) => code !== null && code !== "").map(String) : [];
  return codes.length ? codes : undefined;
}

function toFiniteNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Parent route component for all PM pages. Blocks rendering until the PM translations load: the
 * screens reuse installation-ui's PM keys, which live in rainmaker-pm.
 */
export function PmModuleWrapper() {
  const { isLoading } = useModuleI18n("pm");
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

export function createPmRoutes(employeeLayoutRoute: AnyRoute) {
  const basePath = contextPath();
  const pmRootPath = `/${basePath}${PM_ROUTES.pmRoot}`;
  const projectsPath = `/${basePath}${PM_ROUTES.projects}`;
  const createProjectPath = `/${basePath}${PM_ROUTES.createProject}`;
  const projectPrefix = `/${basePath}${PM_ROUTES.project}`;
  const fieldPlansPath = `/${basePath}${PM_ROUTES.fieldPlans}`;
  const amcConfigurationsPath = `/${basePath}${PM_ROUTES.amcConfigurations}`;
  const facilitiesPath = `/${basePath}${PM_ROUTES.facilities}`;

  // Gates the whole PM subtree behind the project manager role before any PM page renders, so a
  // user without it lands back on Overview instead of a blank page.
  const pmParentRoute = createRoute({
    getParentRoute: () => employeeLayoutRoute,
    id: "pm-module",
    component: PmModuleWrapper,
    beforeLoad: () => {
      const user = useAuthStore.getState().user;
      if (!hasPmAccess(user?.roles)) {
        throw redirect({ to: employeeHomePath() });
      }
    },
  });

  const pmIndexRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: pmRootPath,
    // Fuzzy matching runs this for unmatched paths under pmRootPath too; only the exact path
    // redirects, the rest fall through to the app's not-found handling.
    beforeLoad: ({ location }) => {
      if (location.pathname !== pmRootPath) {
        throw notFound();
      }
      throw redirect({ to: projectsPath });
    },
  });

  const projectsRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: projectsPath,
    validateSearch: (search: Record<string, unknown>): ProjectsRouteSearch => ({
      search: toOptionalString(search.search),
      pageOffset: Math.max(0, toFiniteNumber(search.pageOffset, 0)),
      sortBy: SORT_FIELDS.find((field) => field === search.sortBy),
      sortDir: search.sortDir === "ASC" ? "ASC" : "DESC",
    }),
    component: MyProjectsPage,
  });

  // The project wizard; Edit on a project's details page reopens it on a step.
  const createProjectRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: createProjectPath,
    validateSearch: (search: Record<string, unknown>): CreateProjectRouteSearch => ({
      projectId: toOptionalString(search.projectId),
      step: Math.min(3, Math.max(1, Math.trunc(toFiniteNumber(search.step, 1)))),
    }),
    component: CreateProjectPage,
  });

  // `$projectId` is the project's id: its plans' page, as installation-ui opens a project.
  const projectRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: `${projectPrefix}/$projectId/field-plans`,
    component: ProjectPage,
  });

  // The field plan wizard; a plan opened from its project's page comes back to it here.
  const createFieldPlanRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: `${projectPrefix}/$projectId/field-plan/create`,
    validateSearch: (search: Record<string, unknown>): CreateFieldPlanRouteSearch => ({
      fieldPlanId: toOptionalString(search.fieldPlanId),
      step: Math.min(4, Math.max(1, Math.trunc(toFiniteNumber(search.step, 1)))),
    }),
    component: CreateFieldPlanPage,
  });

  // The AMC wizard; an AMC plan opened from its project's page comes back to it here.
  const createAmcRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: `${projectPrefix}/$projectId/amc/create`,
    validateSearch: (search: Record<string, unknown>): CreateAmcRouteSearch => ({
      amcPlanId: toOptionalString(search.amcPlanId),
      step: Math.min(3, Math.max(1, Math.trunc(toFiniteNumber(search.step, 1)))),
    }),
    component: CreateAmcPage,
  });

  // The assessment plan wizard; a plan's details page reopens it here to edit the plan.
  const createAssessmentPlanRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: `${projectPrefix}/$projectId/assessment/create`,
    validateSearch: (search: Record<string, unknown>): CreateAssessmentPlanRouteSearch => ({
      assessmentId: toOptionalString(search.assessmentId),
      step: Math.min(3, Math.max(1, Math.trunc(toFiniteNumber(search.step, 1)))),
    }),
    component: CreateAssessmentPlanPage,
  });

  // `$assessmentId` is the assessment plan's id: its facilities, their assessments and results.
  const assessmentPlanDetailsRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: `${projectPrefix}/$projectId/assessment/$assessmentId/details`,
    validateSearch: (search: Record<string, unknown>): AssessmentPlanDetailsRouteSearch => ({
      search: toOptionalString(search.search),
      pageOffset: Math.max(0, toFiniteNumber(search.pageOffset, 0)),
      category: toCodeList(search.category),
      facilityType: toCodeList(search.facilityType),
      district: toCodeList(search.district),
      block: toCodeList(search.block),
      remoteStatus: toCodeList(search.remoteStatus),
      onSiteStatus: toCodeList(search.onSiteStatus),
      result: toCodeList(search.result),
    }),
    component: AssessmentPlanDetailsPage,
  });

  // `$planFacilityId` is one facility of the assessment plan: its assessments, answers and result.
  const assessmentFacilityDetailsRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: `${projectPrefix}/$projectId/assessment/$assessmentId/facilities/$planFacilityId/details`,
    component: AssessmentFacilityDetailsPage,
  });

  const projectDetailsRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: `${projectPrefix}/$projectId/details`,
    component: ProjectDetailsPage,
  });

  const fieldPlansRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: fieldPlansPath,
    validateSearch: (search: Record<string, unknown>): FieldPlansRouteSearch => ({
      search: toOptionalString(search.search),
      pageOffset: Math.max(0, toFiniteNumber(search.pageOffset, 0)),
    }),
    component: FieldPlansPage,
  });

  const fieldPlanFacilitiesRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: `${fieldPlansPath}/$fieldPlanId/facilities`,
    validateSearch: (search: Record<string, unknown>): FieldPlanFacilitiesRouteSearch => ({
      search: toOptionalString(search.search),
      pageOffset: Math.max(0, toFiniteNumber(search.pageOffset, 0)),
      district: toCodeList(search.district),
      block: toCodeList(search.block),
      status: toCodeList(search.status),
    }),
    component: FieldPlanFacilitiesPage,
  });

  // `$facilityId` is the activity facility's id: one installation of the field plan.
  const facilityActivityDetailsRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: `${fieldPlansPath}/$fieldPlanId/facilities/$facilityId/details`,
    component: FacilityActivityDetailsPage,
  });

  // Every facility under AMC, as installation-ui's AMCs list.
  const amcConfigurationsRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: amcConfigurationsPath,
    validateSearch: (search: Record<string, unknown>): AmcConfigurationsRouteSearch => ({
      search: toOptionalString(search.search),
      pageOffset: Math.max(0, toFiniteNumber(search.pageOffset, 0)),
    }),
    component: AmcConfigurationsPage,
  });

  // `$configurationId` is one facility's AMC: its visits.
  const amcVisitsRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: `${amcConfigurationsPath}/$configurationId/visits`,
    validateSearch: (search: Record<string, unknown>): AmcVisitsRouteSearch => ({
      search: toOptionalString(search.search),
      pageOffset: Math.max(0, toFiniteNumber(search.pageOffset, 0)),
      status: toCodeList(search.status),
    }),
    component: AmcVisitsPage,
  });

  // `$visitId` is one of the facility's AMC visits: its facts, history and report.
  const amcVisitDetailsRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: `${amcConfigurationsPath}/$configurationId/visits/$visitId/details`,
    component: AmcVisitDetailsPage,
  });

  // Every registered facility in the user's area, as installation-ui's Facilities list.
  const facilitiesRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: facilitiesPath,
    validateSearch: (search: Record<string, unknown>): FacilitiesRouteSearch => ({
      search: toOptionalString(search.search),
      pageOffset: Math.max(0, toFiniteNumber(search.pageOffset, 0)),
      state: toCodeList(search.state),
      district: toCodeList(search.district),
      block: toCodeList(search.block),
      facility: toCodeList(search.facility),
    }),
    component: FacilitiesPage,
  });

  // `$facilityId` is a registry facility's id, encoded into one segment ("FAC%2F2026%2F53308").
  const facilityDetailsRoute = createRoute({
    getParentRoute: () => pmParentRoute,
    path: `${facilitiesPath}/$facilityId/details`,
    validateSearch: (search: Record<string, unknown>): FacilityDetailsRouteSearch => {
      const tab = toFacilityDetailsTab(search.tab);
      return { tab: tab === "activity" ? undefined : tab };
    },
    component: FacilityDetailsPage,
  });

  return {
    routes: [
      pmParentRoute,
      pmIndexRoute,
      projectsRoute,
      projectRoute,
      projectDetailsRoute,
      fieldPlansRoute,
      fieldPlanFacilitiesRoute,
      facilityActivityDetailsRoute,
      createProjectRoute,
      createFieldPlanRoute,
      createAssessmentPlanRoute,
      assessmentPlanDetailsRoute,
      assessmentFacilityDetailsRoute,
      createAmcRoute,
      amcConfigurationsRoute,
      amcVisitsRoute,
      amcVisitDetailsRoute,
      facilitiesRoute,
      facilityDetailsRoute,
    ],
    navItems: [
      {
        id: "pm-my-projects",
        label: "My Projects",
        labelKey: "PM_LABEL_MY_PROJECTS",
        to: projectsPath,
        icon: FolderKanban,
        roles: [...PM_ROLES],
        // A project's own pages keep My Projects highlighted.
        matchPrefixes: [projectPrefix],
      },
      {
        id: "pm-field-plans",
        label: "Field Plans",
        labelKey: "ES_PM_FIELD_PLANS",
        to: fieldPlansPath,
        icon: ClipboardList,
        roles: [...PM_ROLES],
        // A field plan's facilities and installations keep Field Plans highlighted.
        matchPrefixes: [fieldPlansPath],
      },
      {
        id: "pm-amcs",
        label: "AMCs",
        labelKey: "PM_LABEL_AMCS",
        to: amcConfigurationsPath,
        icon: Wrench,
        roles: [...PM_ROLES],
        // A facility's AMC visits keep AMCs highlighted.
        matchPrefixes: [amcConfigurationsPath],
      },
      {
        id: "pm-facilities",
        label: "Facilities",
        labelKey: "FACILITIES",
        to: facilitiesPath,
        icon: Building2,
        roles: [...PM_ROLES],
        // A facility's details keep Facilities highlighted.
        matchPrefixes: [facilitiesPath],
      },
    ],
  };
}

export function createPmModule(_rootRoute: AnyRoute, employeeLayoutRoute: AnyRoute) {
  const { routes, navItems } = createPmRoutes(employeeLayoutRoute);

  return {
    id: "pm",
    order: 3,
    routes,
    navItems,
    overview: { kpis: PmKpis, actions: PmOverviewActions },
  };
}
