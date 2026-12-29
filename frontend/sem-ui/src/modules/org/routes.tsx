import { contextPath, employeeHomePath, translateOr, useAuthStore, useModuleI18n, useTranslate } from "@/shared";
import { BuildingIcon, HandshakeIcon, UsersIcon } from "@/ui";
import type { AnyRoute } from "@tanstack/react-router";
import { createRoute, notFound, Outlet, redirect } from "@tanstack/react-router";
import { OrgKpis } from "./components/OrgOverview";
import { ORG_ROUTES } from "./constants/routes";
import { MyOrganisationPage } from "./pages/employee/MyOrganisationPage";
import { OrganisationDetailPage } from "./pages/employee/OrganisationDetailPage";
import { PlatformOrganisationListPage, VendorOrganisationListPage } from "./pages/employee/OrganisationListPage";
import {
  hasOrgAccess,
  isOrgPlatformAdmin,
  isSingleOrgAdmin,
  showsOrgLists,
} from "./utils/access";
import { toOrgListSearch, toOrgUsersSearch } from "./utils/route-search";

/** Parent route component for all org pages. Blocks rendering until the rainmaker-org translations load. */
export function OrgModuleWrapper() {
  const { isLoading } = useModuleI18n("org");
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

/** Sends a user who fails `check` back to Overview before the page renders. */
function requireRole(check: typeof hasOrgAccess) {
  return () => {
    if (!check(useAuthStore.getState().user?.roles)) {
      throw redirect({ to: employeeHomePath() });
    }
  };
}

export function createOrgRoutes(_rootRoute: AnyRoute, employeeLayoutRoute: AnyRoute) {
  const basePath = contextPath();
  const orgRootPath = `/${basePath}${ORG_ROUTES.orgRoot}`;
  const platformsPath = `/${basePath}${ORG_ROUTES.platforms}`;
  const vendorsPath = `/${basePath}${ORG_ROUTES.vendors}`;
  const organisationsPath = `/${basePath}${ORG_ROUTES.organisations}`;
  const myOrganisationPath = `/${basePath}${ORG_ROUTES.myOrganisation}`;

  const orgParentRoute = createRoute({
    getParentRoute: () => employeeLayoutRoute,
    id: "org-module",
    component: OrgModuleWrapper,
    beforeLoad: requireRole(hasOrgAccess),
  });

  const orgIndexRoute = createRoute({
    getParentRoute: () => orgParentRoute,
    path: orgRootPath,
    // TanStack Router's fuzzy matching runs this for any unmatched path under orgRootPath too, so
    // those are left to the app's not-found handling.
    beforeLoad: ({ location }) => {
      if (location.pathname !== orgRootPath) {
        throw notFound();
      }
      const opensLists = showsOrgLists(useAuthStore.getState().user?.roles);
      throw redirect({ to: opensLists ? platformsPath : myOrganisationPath });
    },
  });

  const platformsRoute = createRoute({
    getParentRoute: () => orgParentRoute,
    path: platformsPath,
    beforeLoad: requireRole(isOrgPlatformAdmin),
    validateSearch: toOrgListSearch,
    component: PlatformOrganisationListPage,
  });

  const vendorsRoute = createRoute({
    getParentRoute: () => orgParentRoute,
    path: vendorsPath,
    beforeLoad: requireRole(isOrgPlatformAdmin),
    validateSearch: toOrgListSearch,
    component: VendorOrganisationListPage,
  });

  const organisationDetailRoute = createRoute({
    getParentRoute: () => orgParentRoute,
    path: `${organisationsPath}/$organisationId`,
    beforeLoad: requireRole(isOrgPlatformAdmin),
    validateSearch: toOrgUsersSearch,
    component: OrganisationDetailPage,
  });

  const myOrganisationRoute = createRoute({
    getParentRoute: () => orgParentRoute,
    path: myOrganisationPath,
    beforeLoad: requireRole(isSingleOrgAdmin),
    validateSearch: toOrgUsersSearch,
    component: MyOrganisationPage,
  });

  return {
    routes: [orgParentRoute, orgIndexRoute, platformsRoute, vendorsRoute, organisationDetailRoute, myOrganisationRoute],
    navItems: [
      {
        id: "org-platforms",
        label: "Platform Orgs",
        labelKey: "ORG_PLATFORM_ORGANIZATION",
        to: platformsPath,
        icon: BuildingIcon,
        isVisible: showsOrgLists,
      },
      {
        id: "org-vendors",
        label: "Vendor Orgs",
        labelKey: "ORG_VENDOR_ORGANIZATION",
        to: vendorsPath,
        icon: HandshakeIcon,
        isVisible: showsOrgLists,
      },
      {
        id: "org-my-organisation",
        label: "My Organisation",
        labelKey: "ORG_MY_ORGANISATION",
        to: myOrganisationPath,
        icon: UsersIcon,
        isVisible: isSingleOrgAdmin,
      },
    ],
  };
}

export function createOrgModule(rootRoute: AnyRoute, employeeLayoutRoute: AnyRoute) {
  const { routes, navItems } = createOrgRoutes(rootRoute, employeeLayoutRoute);

  return { id: "org", order: 3, routes, navItems, overview: { kpis: OrgKpis } };
}
