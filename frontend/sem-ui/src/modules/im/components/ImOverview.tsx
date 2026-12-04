import {
  contextPath,
  getConfigString,
  loadModules,
  translateOr,
  useAuthStore,
  useTranslate,
} from "@/shared";
import {
  Button,
  StatTile,
  CheckCircle2Icon,
  ClockIcon,
  FileTextIcon,
  ImageIcon,
  PlusIcon,
} from "@/ui";
import { Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { EndUserAssetsList } from "./EndUserAssetsList";
import { RESOLVED_APPLICATION_STATUSES } from "../constants/workflow";
import { buildDefaultInboxRoleFilters } from "../hooks/inbox-defaults";
import { useEndUserAssets } from "../hooks/use-end-user-assets";
import { useImInboxSummary } from "../hooks/use-im-inbox-summary";
import { canCreateIncident, hasImAccess, isEndUser } from "../utils/access";
import { buildFilterQueryFromState } from "../utils/inbox-filters";

export function ImKpis() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const basePath = `/${contextPath()}/employee/im`;
  const { data, isLoading } = useImInboxSummary();

  useEffect(() => {
    void loadModules(["rainmaker-im"]);
  }, []);

  if (!hasImAccess(user?.roles)) {
    return null;
  }

  // Same filter shape InboxFilter produces when the user ticks the resolved
  // statuses, on top of the role defaults the inbox would otherwise apply.
  const { wfFilters, pgrfilters: defaultPgrFilters } = buildDefaultInboxRoleFilters(user);
  const pgrfilters = {
    ...defaultPgrFilters,
    applicationStatus: RESOLVED_APPLICATION_STATUSES.map((code) => ({ code })),
  };
  const resolvedFilter = {
    ...buildFilterQueryFromState({ pgrfilters, wfFilters }),
    wfFilters,
    pgrfilters,
  };

  return (
    <>
      <StatTile
        icon={<FileTextIcon className="h-6 w-6" />}
        iconClassName="bg-info text-info-foreground"
        label={translateOr(t, "TOTAL_IM", "Total")}
        value={isLoading ? "-" : (data?.totalCount ?? "-")}
        link={`${basePath}/inbox`}
      />
      <StatTile
        icon={<ClockIcon className="h-6 w-6" />}
        iconClassName="bg-warning text-warning-foreground"
        label={translateOr(t, "TOTAL_NEARING_SLA", "Nearing SLA")}
        value={isLoading ? "-" : (data?.nearingSlaCount ?? "-")}
        link={`${basePath}/inbox?nearing=1`}
      />
      <StatTile
        icon={<CheckCircle2Icon className="h-6 w-6" />}
        iconClassName="bg-success text-success-foreground"
        label={translateOr(t, "CS_COMMON_RESOLVED", "Resolved")}
        value={isLoading ? "-" : (data?.resolvedCount ?? "-")}
        link={`${basePath}/inbox?filter=${encodeURIComponent(JSON.stringify(resolvedFilter))}`}
      />
    </>
  );
}

export function ImOverviewActions() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const basePath = `/${contextPath()}/employee/im`;

  if (!hasImAccess(user?.roles) || !canCreateIncident(user?.roles)) {
    return null;
  }

  const bannerImage = getConfigString("IM_RAISE_TICKET_BANNER_IMAGE");

  return (
    // Mobile: text on top, button + image share the bottom row.
    // md+: text and button on the left, image spanning both rows on the right.
    <section className="grid grid-cols-[1fr_auto] items-end gap-x-4 gap-y-3 rounded-lg bg-primary p-4 text-primary-foreground shadow-default md:items-center md:gap-x-6 md:p-6">
      <div className="col-span-2 space-y-1 md:col-span-1">
        <h2 className="text-body-5">
          {translateOr(t, "ES_IM_RAISE_TICKET_BANNER_TITLE", "Facing an issue with solar system?")}
        </h2>
        <p className="text-body-12 text-primary-foreground/80 md:text-body-9">
          {translateOr(t, "ES_IM_RAISE_TICKET_BANNER_DESC", "Raise a ticket and our support team will resolve it.")}
        </p>
      </div>
      <Button
        asChild
        size="sm"
        variant="outline"
        className="col-start-1 gap-1.5 justify-self-start rounded-md text-sm font-semibold"
      >
        <Link to={`${basePath}/incident/create`}>
          <PlusIcon className="size-4" />
          <span>{translateOr(t, "ES_IM_RAISE_TICKET_SHORT", "Raise Ticket")}</span>
        </Link>
      </Button>
      {bannerImage ? (
        <img
          src={bannerImage}
          alt=""
          className="col-start-2 row-start-2 h-20 w-auto object-contain md:row-span-2 md:row-start-1 md:h-24"
        />
      ) : (
        // Placeholder until globalConfigs IM_RAISE_TICKET_BANNER_IMAGE is set
        <div
          aria-hidden="true"
          className="col-start-2 row-start-2 flex h-20 w-28 items-center justify-center rounded-md border border-dashed border-primary-foreground/40 md:row-span-2 md:row-start-1 md:h-24 md:w-40"
        >
          <ImageIcon className="size-8 text-primary-foreground/60" />
        </div>
      )}
    </section>
  );
}

export function ImDetails() {
  const user = useAuthStore((state) => state.user);
  const hasAccess = hasImAccess(user?.roles);
  const endUser = isEndUser(user?.roles);
  const { assets, isLoading: isAssetsLoading } = useEndUserAssets({ enabled: hasAccess && endUser });

  if (!hasAccess || !endUser) {
    return null;
  }

  return <EndUserAssetsList assets={assets} isLoading={isAssetsLoading} />;
}
