import { contextPath, employeeHomePath, translateOr, useAuthStore, useModuleI18n, useTranslate } from "@/shared";
import type { AnyRoute } from "@tanstack/react-router";
import { createRoute, notFound, Outlet, redirect } from "@tanstack/react-router";
import { PhoneIcon } from "@/ui";
import { Inbox } from "lucide-react";
import { ImKpis, ImOverviewActions, ImOverviewBanner } from "./components/ImOverview";
import { IM_ROUTES } from "./constants/routes";
import { ComplaintDetailsPage } from "./pages/employee/ComplaintDetailsPage";
import { CreateIncidentPage } from "./pages/employee/CreateIncidentPage";
import { InboxPage } from "./pages/employee/InboxPage";
import { MobileChangeRequestsPage } from "./pages/employee/MobileChangeRequestsPage";
import type { ImInboxFilters } from "./types/inbox";
import { canReviewMobileChanges, hasImAccess, IM_ROLES, MOBILE_CHANGE_REVIEWER_ROLES } from "./utils/access";

export interface InboxRouteSearch {
  filter?: ImInboxFilters;
  pageOffset: number;
  pageSize: number;
  nearing?: string;
  /** Ticket number typed into the inbox search box. */
  search?: string;
}

function toFiniteNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Parent route component for all IM pages.
 * Blocks rendering until the rainmaker-im translation module is loaded
 * (either from localStorage cache or fetched from the API on first visit).
 */
function ImModuleWrapper() {
  const { isLoading } = useModuleI18n("im");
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

export function createImRoutes(rootRoute: AnyRoute, employeeLayoutRoute: AnyRoute) {
  const basePath = contextPath();
  const imRoot = `/${basePath}${IM_ROUTES.imRoot}`;
  const inboxPath = `/${basePath}${IM_ROUTES.inbox}`;
  const createPath = `/${basePath}${IM_ROUTES.createIncident}`;
  const complaintDetailsPath = `/${basePath}${IM_ROUTES.complaintDetails}/$incidentId/$tenantId`;
  const mobileChangeRequestsPath = `/${basePath}${IM_ROUTES.mobileChangeRequests}`;

  // Parent route — loads rainmaker-im translations and gates the whole IM
  // subtree behind IM_ROLES before any IM page renders. Without this, a
  // user who lacks access (e.g. after a login redirect straight into an IM
  // page) would reach the page component itself, which does no access
  // check of its own — a fully working page instead of landing back on
  // Overview.
  const imParentRoute = createRoute({
    getParentRoute: () => employeeLayoutRoute,
    id: "im-module",
    component: ImModuleWrapper,
    beforeLoad: () => {
      const user = useAuthStore.getState().user;
      if (!hasImAccess(user?.roles)) {
        throw redirect({ to: employeeHomePath() });
      }
    },
  });

  const imIndexRoute = createRoute({
    getParentRoute: () => imParentRoute,
    path: imRoot,
    // TanStack Router's fuzzy matching runs this beforeLoad for any
    // unmatched path under imRoot too, not just the exact path — without
    // this guard it would hijack those into the inbox instead of letting
    // the app's not-found handling (redirect to Overview) take over.
    beforeLoad: ({ location }) => {
      if (location.pathname !== imRoot) {
        throw notFound();
      }
      throw redirect({ to: inboxPath });
    },
  });

  const inboxRoute = createRoute({
    getParentRoute: () => imParentRoute,
    path: inboxPath,
    validateSearch: (search: Record<string, unknown>): InboxRouteSearch => ({
      // Stored as a plain object — the router's default codec JSON-encodes/decodes
      // object search values natively, so there's no manual stringify/parse to keep
      // in sync (that mismatch is what previously dropped the filter on reload).
      filter:
        search.filter && typeof search.filter === "object"
          ? (search.filter as ImInboxFilters)
          : undefined,
      pageOffset: toFiniteNumber(search.pageOffset, 0),
      pageSize: toFiniteNumber(search.pageSize, 10),
      nearing:
        search.nearing === undefined || search.nearing === null
          ? undefined
          : String(search.nearing),
      // The router JSON-parses search values, so a purely numeric query arrives as a number.
      search:
        search.search === undefined || search.search === null || search.search === ""
          ? undefined
          : String(search.search),
    }),
    component: InboxPage,
  });

  const createIncidentRoute = createRoute({
    getParentRoute: () => imParentRoute,
    path: createPath,
    component: CreateIncidentPage,
  });

  const complaintDetailsRoute = createRoute({
    getParentRoute: () => imParentRoute,
    path: complaintDetailsPath,
    component: ComplaintDetailsPage,
  });

  // CRM only, as in micro-ui, where the route exists only for a CRM.
  const mobileChangeRequestsRoute = createRoute({
    getParentRoute: () => imParentRoute,
    path: mobileChangeRequestsPath,
    beforeLoad: () => {
      const user = useAuthStore.getState().user;
      if (!canReviewMobileChanges(user?.roles)) {
        throw redirect({ to: employeeHomePath() });
      }
    },
    component: MobileChangeRequestsPage,
  });

  return {
    routes: [
      imParentRoute,
      imIndexRoute,
      inboxRoute,
      createIncidentRoute,
      complaintDetailsRoute,
      mobileChangeRequestsRoute,
    ],
    navItems: [
      {
        id: "im-inbox",
        label: "Inbox",
        labelKey: "ES_IM_INBOX",
        to: inboxPath,
        icon: Inbox,
        matchPrefixes: [`/${basePath}${IM_ROUTES.complaintDetails}`],
        roles: [...IM_ROLES],
      },
      {
        id: "im-mobile-change-requests",
        label: "Mobile Number Change Requests",
        labelKey: "MOBILE_CHANGE_CRM_LINK",
        to: mobileChangeRequestsPath,
        icon: PhoneIcon,
        roles: [...MOBILE_CHANGE_REVIEWER_ROLES],
      },
    ],
  };
}

export function createImModule(rootRoute: AnyRoute, employeeLayoutRoute: AnyRoute) {
  const { routes, navItems } = createImRoutes(rootRoute, employeeLayoutRoute);

  return {
    id: "im",
    order: 1,
    routes,
    navItems,
    overview: { kpis: ImKpis, banner: ImOverviewBanner, actions: ImOverviewActions },
  };
}
