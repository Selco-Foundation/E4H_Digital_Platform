import { getModuleNavItems } from "@/module-registry";
import {
  contextPath,
  employeeLoginPath,
  employeeProfilePath,
  getConfigString,
  logoutUser,
  tenantId,
  translateOr,
  useAuthStore,
  useJurisdictionStore,
  useRefreshJurisdictions,
  useTranslate,
  type NavItem,
} from "@/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  LanguageSwitcher,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  cn,
  toast,
  CircleHelpIcon,
  HomeIcon,
  LogOutIcon,
  MenuIcon,
} from "@/ui";
import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import { CORE_ROUTES } from "../constants/routes";
import { useCurrentUserPhoto } from "../hooks/use-current-user-photo";

function isNavItemActive(item: NavItem, pathname: string, homePath: string): boolean {
  const matchAgainst = [item.to, ...(item.matchPrefixes ?? [])];
  return item.to === homePath
    ? pathname === item.to
    : matchAgainst.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

// Navigation bar design: a 1px white rule under the logo, a 1px Neutral_400 rule above "Log out".
const NAV_LOGO_RULE_CLASS = "mx-0 h-px w-full bg-white";
const NAV_FOOTER_RULE_CLASS = "mx-0 h-px w-full bg-neutral-400";
// "Log out": a white outline button on the blue bar (40px, 8px corners, 16px Semi Bold, 20px icon).
const NAV_LOGOUT_BUTTON_CLASS =
  "w-full border border-white text-white hover:bg-white/10 hover:text-white active:bg-white/20";

export function AppShell() {
  const basePath = `/${contextPath()}`;
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const navItems = getModuleNavItems(user?.roles);
  const accessToken = useAuthStore((state) => state.accessToken);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  const clearSession = useAuthStore((state) => state.clearSession);
  const clearJurisdiction = useJurisdictionStore((state) => state.clearJurisdiction);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { t } = useTranslate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  useRefreshJurisdictions();
  const photoUrl = useCurrentUserPhoto();

  const initials =
    user?.name?.slice(0, 2).toUpperCase() ??
    user?.userName?.slice(0, 2).toUpperCase() ??
    "LU";

  const homePath = `${basePath}/employee`;
  const allNavItems: NavItem[] = [
    {
      id: "overview",
      label: "Overview",
      labelKey: "CORE_COMMON_OVERVIEW",
      to: homePath,
      icon: HomeIcon,
    },
    ...navItems,
    {
      id: "help",
      label: "Help Section",
      labelKey: "CORE_HELP_SECTION",
      to: `${basePath}${CORE_ROUTES.employeeHelp}`,
      icon: CircleHelpIcon,
    },
  ];

  return (
    <SidebarProvider className="h-svh overflow-hidden bg-sidebar">
      <Sidebar
        collapsible="none"
        style={{ borderRight: "none" }}
        className="hidden w-(--sidebar-width-icon) items-center md:w-(--sidebar-width) md:items-stretch lg:flex"
      >
        <SidebarHeader className="items-center gap-6 px-2 pt-12 pb-5 md:px-7">
          {/* Design: the logo is 44px tall, centred, 48px from the top. */}
          <img
            src={getConfigString("LOGO_WHITE")}
            alt={translateOr(t, "CORE_LOGO_ALT", "SEM Logo")}
            className="h-10 w-10 object-contain md:h-11 md:w-auto md:max-w-full"
          />
          <SidebarSeparator className={NAV_LOGO_RULE_CLASS} />
        </SidebarHeader>
        <SidebarContent className="px-2 md:px-7">
          <SidebarGroup className="p-0">
            <SidebarGroupContent>
              <SidebarMenu className="gap-4">
                {allNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = isNavItemActive(item, pathname, homePath);
                  const label = item.labelKey
                    ? translateOr(t, item.labelKey, item.label)
                    : item.label;

                  return (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        // Design: 36px items, 12px side padding, 20px icons (1.5 stroke), 14px Medium
                        // labels, Semi Bold when active. Long labels wrap instead of truncating: h-auto
                        // with a 36px minimum lets a two-line label grow.
                        className="h-auto min-h-9 justify-center rounded-lg px-3 py-1.5 text-body-10 hover:bg-transparent hover:text-sidebar-foreground hover:underline active:bg-transparent active:text-sidebar-foreground data-[active=true]:font-semibold md:justify-start [&>svg]:size-5 [&>svg]:stroke-[2px]"
                      >
                        <Link to={item.to} aria-label={label}>
                          {Icon ? <Icon /> : null}
                          {/* whitespace-normal! beats the menu button's own [&>span:last-child]:truncate. */}
                          <span className="hidden whitespace-normal! md:inline">{label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="gap-5 px-2 pb-12 md:px-7">
          <Link
            to={employeeProfilePath()}
            className="flex items-center justify-center gap-2 rounded-lg transition-opacity hover:opacity-80 md:justify-start md:px-3"
          >
            {/* Design: a 44px avatar with a 1.5px Neutral_300 ring drawn outside it. */}
            <Avatar className="h-11 w-11 ring-[1.5px] ring-neutral-300">
              <AvatarImage src={photoUrl} alt="" className="object-cover" />
              <AvatarFallback className="bg-white/15 text-sidebar-foreground">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="hidden min-w-0 flex-1 md:block">
              <p className="truncate text-body-10">
                {user?.name ?? user?.userName ?? translateOr(t, "CORE_COMMON_USER_FALLBACK", "User")}
              </p>
            </div>
          </Link>
          <SidebarSeparator className={NAV_FOOTER_RULE_CLASS} />
          <Button
            variant="ghost"
            size="lg"
            className={NAV_LOGOUT_BUTTON_CLASS}
            onClick={() => setConfirmOpen(true)}
          >
            <LogOutIcon />
            <span className="hidden md:inline">
              {translateOr(t, "CORE_COMMON_LOGOUT_DIALOGUE_HEADER", "Sign out")}
            </span>
          </Button>
        </SidebarFooter>
      </Sidebar>

      <div className="flex min-h-0 w-full flex-1 flex-col lg:contents">
        <header className="flex shrink-0 items-center justify-between bg-sidebar px-4 py-4 text-sidebar-foreground lg:hidden">
          <div className="flex items-center gap-2">
            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={translateOr(t, "CORE_NAV_OPEN_MENU", "Open menu")}
                  className="text-current hover:bg-white/10 hover:text-current"
                >
                  <MenuIcon className="size-5" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                showCloseButton={false}
                className="w-[280px] border-none bg-sidebar p-0 text-white"
              >
                <SheetTitle className="sr-only">
                  {translateOr(t, "CORE_APP_TITLE", "Setu")}
                </SheetTitle>
                <SheetDescription className="sr-only">
                  {translateOr(t, "CORE_NAV_MENU_DESCRIPTION", "App navigation menu")}
                </SheetDescription>
                <div className="flex h-full flex-col justify-between px-7 pt-12 pb-7">
                  <div className="flex flex-col gap-5">
                    <div className="flex flex-col items-center gap-6">
                      <img
                        src={getConfigString("LOGO_WHITE")}
                        alt={translateOr(t, "CORE_LOGO_ALT", "SEM Logo")}
                        className="h-8.5 w-auto object-contain"
                      />
                      <div className={NAV_LOGO_RULE_CLASS} />
                    </div>
                    <nav className="flex flex-col gap-4">
                      {allNavItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = isNavItemActive(item, pathname, homePath);
                        const label = item.labelKey
                          ? translateOr(t, item.labelKey, item.label)
                          : item.label;

                        return (
                          <Link
                            key={item.id}
                            to={item.to}
                            onClick={() => setMobileNavOpen(false)}
                            className={cn(
                              "flex items-center gap-2 rounded-lg px-3 py-2 text-sm",
                              isActive
                                ? "bg-white font-semibold text-sidebar-accent-foreground"
                                : "font-medium text-white",
                            )}
                          >
                            {Icon ? <Icon className="size-5 stroke-[1.5]" /> : null}
                            {label}
                          </Link>
                        );
                      })}
                    </nav>
                  </div>

                  {/* Menu design: a Neutral_400 rule, then the user row (32px avatar with a 1.5px
                      Neutral_300 ring, 14px Medium name) with a 20px log-out icon at its right end. */}
                  <div className="flex flex-col gap-3">
                    <div className={NAV_FOOTER_RULE_CLASS} />
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={employeeProfilePath()}
                        onClick={() => setMobileNavOpen(false)}
                        className="flex min-w-0 items-center gap-2 transition-opacity hover:opacity-80"
                      >
                        <Avatar className="h-8 w-8 border-[1.5px] border-neutral-300">
                          <AvatarImage src={photoUrl} alt="" className="object-cover" />
                          <AvatarFallback className="bg-white/15 text-white">
                            {initials}
                          </AvatarFallback>
                        </Avatar>
                        <span className="truncate text-sm font-medium text-white">
                          {user?.name ?? user?.userName ?? translateOr(t, "CORE_COMMON_USER_FALLBACK", "User")}
                        </span>
                      </Link>
                      <button
                        type="button"
                        aria-label={translateOr(t, "CORE_COMMON_LOGOUT_DIALOGUE_HEADER", "Sign out")}
                        className="flex size-9 shrink-0 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 active:bg-white/20"
                        onClick={() => {
                          setMobileNavOpen(false);
                          setConfirmOpen(true);
                        }}
                      >
                        <LogOutIcon className="size-5 stroke-[1.5]" />
                      </button>
                    </div>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
            <img
              src={getConfigString("LOGO_WHITE")}
              alt={translateOr(t, "CORE_LOGO_ALT", "SEM Logo")}
              className="h-5 w-auto object-contain"
            />
          </div>
          <LanguageSwitcher compact />
        </header>

        {/* A page that scrolls in its own inner region (data-inner-scroll) doesn't overflow this box,
            so the reserved gutter is dropped and its scrollbar can sit at the right edge. */}
        <SidebarInset className="min-h-0 flex-1 [scrollbar-gutter:stable] has-[[data-inner-scroll]]:[scrollbar-gutter:auto] overflow-y-auto bg-page px-4 py-4 lg:rounded-tl-[48px] lg:rounded-bl-[48px] lg:pt-12 lg:pr-8 lg:pb-10 lg:pl-8">
          <Outlet />
        </SidebarInset>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {translateOr(t, "CORE_COMMON_LOGOUT_DIALOGUE_HEADER", "Sign out")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {translateOr(
                t,
                "CORE_COMMON_LOGOUT_DIALOGUE_MESSAGE",
                "Are you sure you want to sign out?",
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                try {
                  if (accessToken) {
                    await logoutUser(accessToken, employeeTenantId ?? tenantId());
                  }
                } catch {
                  // best-effort: proceed with local sign-out even if the server call fails
                } finally {
                  clearSession();
                  clearJurisdiction();
                  toast.success(translateOr(t, "CORE_LOGOUT_SUCCESS_TOAST", "Signed out successfully"));
                  void navigate({ to: employeeLoginPath() });
                }
              }}
            >
              {translateOr(t, "CORE_COMMON_LOGOUT_DIALOGUE_HEADER", "Sign out")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SidebarProvider>
  );
}
