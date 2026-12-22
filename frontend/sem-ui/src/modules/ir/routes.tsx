import { contextPath, employeeHomePath, translateOr, useAuthStore, useModuleI18n, useTranslate } from "@/shared";
import type { AnyRoute } from "@tanstack/react-router";
import { createRoute, notFound, Outlet, redirect } from "@tanstack/react-router";
import { ClipboardCheck } from "lucide-react";
import { IrKpis } from "./components/IrOverview";
import { IR_ROUTES } from "./constants/routes";
import { FacilityReview } from "./pages/employee/FacilityReview";
import { InstallationPlanInbox } from "./pages/employee/InstallationPlanInbox";
import { ReviewFacilityWorklist } from "./pages/employee/ReviewFacilityWorklist";
import { hasIrAccess, IR_ROLES } from "./utils/access";

export interface InstallationPlansRouteSearch {
  /** Plan name typed into the search box. The page size is fixed at 10, so it isn't in the URL. */
  search?: string;
  pageOffset: number;
}

export interface ReviewFacilitiesRouteSearch {
  /** Facility name typed into the search box. */
  search?: string;
  pageOffset: number;
  /** District codes. */
  district?: string[];
  /** Block codes. */
  block?: string[];
  /** The Status filter's codes. */
  status?: string[];
}

function toOptionalString(value: unknown): string | undefined {
  // The router JSON-parses search values, so a purely numeric text arrives as a number.
  return value === undefined || value === null || value === "" ? undefined : String(value);
}

/** A list of codes from the URL, or undefined when there are none. */
function toCodeList(value: unknown): string[] | undefined {
  const codes = Array.isArray(value) ? value.filter((code) => code !== null && code !== "").map(String) : [];
  return codes.length ? codes : undefined;
}

function toFiniteNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Parent route component for all IR pages. Blocks rendering until the QC translations load: the
 * screens reuse installation-ui's QC keys, which live in rainmaker-qc.
 */
export function IrModuleWrapper() {
  const { isLoading } = useModuleI18n("qc");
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

export function createIrRoutes(rootRoute: AnyRoute, employeeLayoutRoute: AnyRoute) {
  const basePath = contextPath();
  const irRootPath = `/${basePath}${IR_ROUTES.irRoot}`;
  const installationPlansPath = `/${basePath}${IR_ROUTES.installationPlans}`;

  // Gates the whole IR subtree behind IR_ROLES before any IR page renders, so a user without the
  // role (e.g. after a login redirect straight into an IR page) lands back on Overview instead of
  // a blank page.
  const irParentRoute = createRoute({
    getParentRoute: () => employeeLayoutRoute,
    id: "ir-module",
    component: IrModuleWrapper,
    beforeLoad: () => {
      const user = useAuthStore.getState().user;
      if (!hasIrAccess(user?.roles)) {
        throw redirect({ to: employeeHomePath() });
      }
    },
  });

  const irIndexRoute = createRoute({
    getParentRoute: () => irParentRoute,
    path: irRootPath,
    // Fuzzy matching runs this for unmatched paths under irRootPath too; only the exact path
    // redirects, the rest fall through to the app's not-found handling.
    beforeLoad: ({ location }) => {
      if (location.pathname !== irRootPath) {
        throw notFound();
      }
      throw redirect({ to: installationPlansPath });
    },
  });

  const installationPlansRoute = createRoute({
    getParentRoute: () => irParentRoute,
    path: installationPlansPath,
    validateSearch: (search: Record<string, unknown>): InstallationPlansRouteSearch => ({
      search: toOptionalString(search.search),
      pageOffset: toFiniteNumber(search.pageOffset, 0),
    }),
    component: InstallationPlanInbox,
  });

  // `$planId` is the activity assignment's id, as installation-ui's QC routes use it.
  const reviewFacilitiesRoute = createRoute({
    getParentRoute: () => irParentRoute,
    path: `${installationPlansPath}/$planId/activities`,
    validateSearch: (search: Record<string, unknown>): ReviewFacilitiesRouteSearch => ({
      search: toOptionalString(search.search),
      pageOffset: toFiniteNumber(search.pageOffset, 0),
      district: toCodeList(search.district),
      block: toCodeList(search.block),
      status: toCodeList(search.status),
    }),
    component: ReviewFacilityWorklist,
  });

  // `$activityId` is the activity facility's id: one installation of the plan.
  const facilityReviewRoute = createRoute({
    getParentRoute: () => irParentRoute,
    path: `${installationPlansPath}/$planId/activities/$activityId/review`,
    component: FacilityReview,
  });

  return {
    routes: [irParentRoute, irIndexRoute, installationPlansRoute, reviewFacilitiesRoute, facilityReviewRoute],
    navItems: [
      {
        id: "ir-installation-plans",
        label: "Installation Plans",
        labelKey: "QC_INSTALLATION_PLANS",
        to: installationPlansPath,
        icon: ClipboardCheck,
        roles: [...IR_ROLES],
      },
    ],
  };
}

export function createIrModule(rootRoute: AnyRoute, employeeLayoutRoute: AnyRoute) {
  const { routes, navItems } = createIrRoutes(rootRoute, employeeLayoutRoute);

  return {
    id: "ir",
    order: 2,
    routes,
    navItems,
    overview: { kpis: IrKpis },
  };
}
