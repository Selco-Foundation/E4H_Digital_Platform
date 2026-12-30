import { createRootRoute, isNotFound } from "@tanstack/react-router";
import { afterEach, describe, expect, it } from "vitest";
import { PmKpis, PmOverviewActions } from "./components/PmOverview";
import { PM_ROUTES } from "./constants/routes";
import {
  createPmModule,
  createPmRoutes,
  type AmcConfigurationsRouteSearch,
  type AmcVisitsRouteSearch,
  type AssessmentPlanDetailsRouteSearch,
  type CreateAmcRouteSearch,
  type CreateAssessmentPlanRouteSearch,
  type CreateFieldPlanRouteSearch,
  type CreateProjectRouteSearch,
  type FacilitiesRouteSearch,
  type FacilityDetailsRouteSearch,
  type FieldPlanFacilitiesRouteSearch,
  type FieldPlansRouteSearch,
  type ProjectsRouteSearch,
} from "./routes";
import { PM_ROLES } from "./utils/access";
import { employeeHomePath, useAuthStore } from "@/shared";

const initialAuth = useAuthStore.getState();
const rootRoute = createRootRoute();
const { routes, navItems } = createPmRoutes(rootRoute);
const [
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
] = routes;

const pmRootPath = `/sem-ui${PM_ROUTES.pmRoot}`;
const projectsPath = `/sem-ui${PM_ROUTES.projects}`;
const fieldPlansPath = `/sem-ui${PM_ROUTES.fieldPlans}`;
const amcConfigurationsPath = `/sem-ui${PM_ROUTES.amcConfigurations}`;
const facilitiesPath = `/sem-ui${PM_ROUTES.facilities}`;

type BeforeLoad = (ctx: { location: { pathname: string } }) => void;
type ValidateSearch = (search: Record<string, unknown>) => ProjectsRouteSearch;

function captureThrown(fn: () => unknown): unknown {
  try {
    fn();
  } catch (thrown) {
    return thrown;
  }
  throw new Error("expected the call to throw");
}

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("createPmRoutes", () => {
  it("builds the list, project and project details paths", () => {
    expect((projectsRoute.options as { path?: string }).path).toBe(projectsPath);
    expect((projectRoute.options as { path?: string }).path).toBe(`/sem-ui${PM_ROUTES.project}/$projectId/field-plans`);
    expect((projectDetailsRoute.options as { path?: string }).path).toBe(`/sem-ui${PM_ROUTES.project}/$projectId/details`);
  });

  it("builds the field plans, a plan's facilities and an installation's paths", () => {
    expect((fieldPlansRoute.options as { path?: string }).path).toBe(fieldPlansPath);
    expect((fieldPlanFacilitiesRoute.options as { path?: string }).path).toBe(`${fieldPlansPath}/$fieldPlanId/facilities`);
    expect((facilityActivityDetailsRoute.options as { path?: string }).path).toBe(
      `${fieldPlansPath}/$fieldPlanId/facilities/$facilityId/details`,
    );
  });

  it("reads the project wizard's project and step from the URL, keeping the step within 1 to 3", () => {
    expect((createProjectRoute.options as { path?: string }).path).toBe(`/sem-ui${PM_ROUTES.createProject}`);
    const validateSearch = createProjectRoute.options.validateSearch as (
      search: Record<string, unknown>,
    ) => CreateProjectRouteSearch;

    expect(validateSearch({ projectId: "p1", step: "3" })).toEqual({ projectId: "p1", step: 3 });
    expect(validateSearch({})).toEqual({ projectId: undefined, step: 1 });
    expect(validateSearch({ step: "9" })).toEqual({ projectId: undefined, step: 3 });
    expect(validateSearch({ step: "zero" })).toEqual({ projectId: undefined, step: 1 });
  });

  it("reads the field plan wizard's plan and step from the URL, keeping the step within 1 to 4", () => {
    expect((createFieldPlanRoute.options as { path?: string }).path).toBe(
      `/sem-ui${PM_ROUTES.project}/$projectId/field-plan/create`,
    );
    const validateSearch = createFieldPlanRoute.options.validateSearch as (
      search: Record<string, unknown>,
    ) => CreateFieldPlanRouteSearch;

    expect(validateSearch({ fieldPlanId: "fp1", step: "4" })).toEqual({ fieldPlanId: "fp1", step: 4 });
    expect(validateSearch({})).toEqual({ fieldPlanId: undefined, step: 1 });
    expect(validateSearch({ step: "9" })).toEqual({ fieldPlanId: undefined, step: 4 });
  });

  it("reads the assessment plan wizard's plan and step from the URL, keeping the step within 1 to 3", () => {
    expect((createAssessmentPlanRoute.options as { path?: string }).path).toBe(
      `/sem-ui${PM_ROUTES.project}/$projectId/assessment/create`,
    );
    const validateSearch = createAssessmentPlanRoute.options.validateSearch as (
      search: Record<string, unknown>,
    ) => CreateAssessmentPlanRouteSearch;

    expect(validateSearch({ assessmentId: "ap1", step: "3" })).toEqual({ assessmentId: "ap1", step: 3 });
    expect(validateSearch({})).toEqual({ assessmentId: undefined, step: 1 });
    expect(validateSearch({ step: "9" })).toEqual({ assessmentId: undefined, step: 3 });
  });

  it("reads the AMC wizard's plan and step from the URL, keeping the step within 1 to 3", () => {
    expect((createAmcRoute.options as { path?: string }).path).toBe(`/sem-ui${PM_ROUTES.project}/$projectId/amc/create`);
    const validateSearch = createAmcRoute.options.validateSearch as (search: Record<string, unknown>) => CreateAmcRouteSearch;

    expect(validateSearch({ amcPlanId: "amc1", step: "2" })).toEqual({ amcPlanId: "amc1", step: 2 });
    expect(validateSearch({ step: "9" })).toEqual({ amcPlanId: undefined, step: 3 });
    expect(validateSearch({})).toEqual({ amcPlanId: undefined, step: 1 });
  });

  it("registers one assessment facility's details under its plan", () => {
    expect((assessmentFacilityDetailsRoute.options as { path?: string }).path).toBe(
      `/sem-ui${PM_ROUTES.project}/$projectId/assessment/$assessmentId/facilities/$planFacilityId/details`,
    );
  });

  it("reads an assessment plan's facility search, page and filters from the URL, dropping empty ones", () => {
    expect((assessmentPlanDetailsRoute.options as { path?: string }).path).toBe(
      `/sem-ui${PM_ROUTES.project}/$projectId/assessment/$assessmentId/details`,
    );
    const validateSearch = assessmentPlanDetailsRoute.options.validateSearch as (
      search: Record<string, unknown>,
    ) => AssessmentPlanDetailsRouteSearch;

    expect(
      validateSearch({ search: "PHC", pageOffset: "10", category: ["HOSPITAL"], block: [], result: ["ELIGIBLE", ""] }),
    ).toEqual({
      search: "PHC",
      pageOffset: 10,
      category: ["HOSPITAL"],
      facilityType: undefined,
      district: undefined,
      block: undefined,
      remoteStatus: undefined,
      onSiteStatus: undefined,
      result: ["ELIGIBLE"],
    });
  });

  it("reads the field plans list's search and page from the URL", () => {
    const validateSearch = fieldPlansRoute.options.validateSearch as (
      search: Record<string, unknown>,
    ) => FieldPlansRouteSearch;

    expect(validateSearch({ search: "Bihar", pageOffset: "10" })).toEqual({ search: "Bihar", pageOffset: 10 });
    expect(validateSearch({ pageOffset: "-1" })).toEqual({ search: undefined, pageOffset: 0 });
  });

  it("reads a field plan's facility filters from the URL, dropping empty ones", () => {
    const validateSearch = fieldPlanFacilitiesRoute.options.validateSearch as (
      search: Record<string, unknown>,
    ) => FieldPlanFacilitiesRouteSearch;

    expect(
      validateSearch({ search: "PHC", pageOffset: "20", district: ["D1"], block: [], status: ["SCHEDULED", ""] }),
    ).toEqual({ search: "PHC", pageOffset: 20, district: ["D1"], block: undefined, status: ["SCHEDULED"] });
  });

  it("gates the subtree: redirects a user without the project manager role to Overview", () => {
    useAuthStore.setState({ user: { roles: [{ code: "CRM" }] } });

    const thrown = captureThrown(() => (pmParentRoute.options.beforeLoad as () => void)()) as {
      options?: { to?: string };
    };

    expect(thrown.options?.to).toBe(employeeHomePath());
  });

  it("lets the project manager through", () => {
    useAuthStore.setState({ user: { roles: [{ code: PM_ROLES[0] }] } });

    expect(() => (pmParentRoute.options.beforeLoad as () => void)()).not.toThrow();
  });

  it("redirects the exact pm root to My Projects, and only that path", () => {
    const beforeLoad = pmIndexRoute.options.beforeLoad as BeforeLoad;

    const redirected = captureThrown(() => beforeLoad({ location: { pathname: pmRootPath } })) as {
      options?: { to?: string };
    };
    expect(redirected.options?.to).toBe(projectsPath);
    expect(isNotFound(captureThrown(() => beforeLoad({ location: { pathname: `${pmRootPath}/unknown` } })))).toBe(
      true,
    );
  });

  it("reads the list's search, page and sort from the URL", () => {
    const validateSearch = projectsRoute.options.validateSearch as ValidateSearch;

    expect(validateSearch({ search: 2026, pageOffset: "20", sortBy: "endDate", sortDir: "ASC" })).toEqual({
      search: "2026",
      pageOffset: 20,
      sortBy: "endDate",
      sortDir: "ASC",
    });
  });

  it("falls back to the first page, unsorted, for missing or bad values", () => {
    const validateSearch = projectsRoute.options.validateSearch as ValidateSearch;

    expect(validateSearch({ pageOffset: "-5", pageSize: "50", sortBy: "name", sortDir: "sideways" })).toEqual({
      search: undefined,
      pageOffset: 0,
      sortBy: undefined,
      sortDir: "DESC",
    });
  });

  it("reads the AMCs list's search and page from the URL, never below the first page", () => {
    expect((amcConfigurationsRoute.options as { path?: string }).path).toBe(amcConfigurationsPath);
    const validateSearch = amcConfigurationsRoute.options.validateSearch as (
      search: Record<string, unknown>,
    ) => AmcConfigurationsRouteSearch;

    expect(validateSearch({ search: "Hosur", pageOffset: "20" })).toStrictEqual({ search: "Hosur", pageOffset: 20 });
    expect(validateSearch({ pageOffset: "-5" })).toStrictEqual({ search: undefined, pageOffset: 0 });
    expect(validateSearch({ search: "" })).toStrictEqual({ search: undefined, pageOffset: 0 });
  });

  it("reads a facility's AMC visits search, page and statuses from the URL, dropping empty ones", () => {
    expect((amcVisitsRoute.options as { path?: string }).path).toBe(`${amcConfigurationsPath}/$configurationId/visits`);
    const validateSearch = amcVisitsRoute.options.validateSearch as (
      search: Record<string, unknown>,
    ) => AmcVisitsRouteSearch;

    expect(validateSearch({ search: "PHC", pageOffset: "10", status: ["APPROVED", ""] })).toEqual({
      search: "PHC",
      pageOffset: 10,
      status: ["APPROVED"],
    });
    expect(validateSearch({ status: [] })).toEqual({ search: undefined, pageOffset: 0, status: undefined });
  });

  it("registers one AMC visit's details under its facility's visits", () => {
    expect((amcVisitDetailsRoute.options as { path?: string }).path).toBe(
      `${amcConfigurationsPath}/$configurationId/visits/$visitId/details`,
    );
  });

  it("registers a facility's details under the facilities list, reading a known tab from the URL", () => {
    expect((facilityDetailsRoute.options as { path?: string }).path).toBe(`${facilitiesPath}/$facilityId/details`);
    const validateSearch = facilityDetailsRoute.options.validateSearch as (
      search: Record<string, unknown>,
    ) => FacilityDetailsRouteSearch;

    expect(validateSearch({ tab: "asset" })).toEqual({ tab: "asset" });
    expect(validateSearch({ tab: "activity" })).toEqual({ tab: undefined });
    expect(validateSearch({ tab: "other" })).toEqual({ tab: undefined });
  });

  it("reads the facilities list's search, page and picked places from the URL, dropping empty ones", () => {
    expect((facilitiesRoute.options as { path?: string }).path).toBe(facilitiesPath);
    const validateSearch = facilitiesRoute.options.validateSearch as (
      search: Record<string, unknown>,
    ) => FacilitiesRouteSearch;

    expect(
      validateSearch({
        search: "PHC",
        pageOffset: "10",
        state: ["KA"],
        district: ["KA_BLR", ""],
        block: [],
        facility: ["F1"],
      }),
    ).toEqual({
      search: "PHC",
      pageOffset: 10,
      state: ["KA"],
      district: ["KA_BLR"],
      block: undefined,
      facility: ["F1"],
    });
    expect(validateSearch({ pageOffset: "-5" })).toEqual({
      search: undefined,
      pageOffset: 0,
      state: undefined,
      district: undefined,
      block: undefined,
      facility: undefined,
    });
  });

  it("shows My Projects, Field Plans, AMCs and Facilities in the sidebar for the project manager, each kept active on its pages", () => {
    expect(navItems).toEqual([
      expect.objectContaining({
        id: "pm-my-projects",
        to: projectsPath,
        roles: [...PM_ROLES],
        matchPrefixes: [`/sem-ui${PM_ROUTES.project}`],
      }),
      expect.objectContaining({
        id: "pm-field-plans",
        labelKey: "ES_PM_FIELD_PLANS",
        to: fieldPlansPath,
        roles: [...PM_ROLES],
        matchPrefixes: [fieldPlansPath],
      }),
      expect.objectContaining({
        id: "pm-amcs",
        labelKey: "PM_LABEL_AMCS",
        to: amcConfigurationsPath,
        roles: [...PM_ROLES],
        matchPrefixes: [amcConfigurationsPath],
      }),
      expect.objectContaining({
        id: "pm-facilities",
        labelKey: "FACILITIES",
        to: facilitiesPath,
        roles: [...PM_ROLES],
        matchPrefixes: [facilitiesPath],
      }),
    ]);
  });
});

describe("createPmModule", () => {
  it("puts Total Projects and New Project on the home page", () => {
    const module = createPmModule(rootRoute, rootRoute);

    expect(module.id).toBe("pm");
    expect(module.overview).toEqual({ kpis: PmKpis, actions: PmOverviewActions });
  });
});
