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
import { RESOLVED_APPLICATION_STATUSES } from "../constants/workflow";
import { useImInboxSummary } from "../hooks/use-im-inbox-summary";
import { canCreateIncident, hasImAccess, isFacilityUser } from "../utils/access";

// All Tickets filtered to the statuses the Resolved tile counts (the router reads search values as JSON).
const RESOLVED_FILTER = encodeURIComponent(
  JSON.stringify({ pgrQuery: { applicationStatus: RESOLVED_APPLICATION_STATUSES.join(",") } }),
);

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
        link={`${basePath}/inbox?filter=${RESOLVED_FILTER}`}
      />
    </>
  );
}

// Home page top-bar actions slot: CRM raise tickets from here; facility users get the banner instead.
export function ImOverviewActions() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const basePath = `/${contextPath()}/employee/im`;

  if (!hasImAccess(user?.roles) || !canCreateIncident(user?.roles) || isFacilityUser(user?.roles)) {
    return null;
  }

  return (
    // The TopBar's small size, the same as the language switcher beside it.
    <Button asChild size="sm">
      <Link to={`${basePath}/incident/create`}>
        <PlusIcon className="size-4" aria-hidden="true" />
        {translateOr(t, "IM_RAISE_TICKET", "Raise Ticket")}
      </Link>
    </Button>
  );
}

export function ImOverviewBanner() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const basePath = `/${contextPath()}/employee/im`;

  // Only facility users (HCR) get the banner; CRM get the Raise Ticket action in the top bar.
  if (!hasImAccess(user?.roles) || !isFacilityUser(user?.roles)) {
    return null;
  }

  const bannerImage = getConfigString("IM_RAISE_TICKET_BANNER_IMAGE");

  return (
    // Mobile (as in the design): one column, the image pinned to the bottom-right corner under the
    // text, so the description can run the full width on one line.
    // md+: text and button on the left, image spanning both rows on the right.
    <section className="relative isolate grid grid-cols-1 gap-y-3 overflow-hidden rounded-lg bg-gradient-banner px-3 pt-3 pb-4 text-primary-foreground shadow-default md:grid-cols-[1fr_auto] md:items-center md:gap-x-6 md:p-6">
      {/* Design: faint circle behind the illustration. Its centre sits near the bottom-right corner
          (just outside on mobile, 40px inside on md+), so only an arc shows. Mobile sizes it from the
          banner height (192%, as in the design) so the arc keeps its shape when the text wraps. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-2 bottom-3 -z-10 aspect-square h-[192%] translate-x-1/2 translate-y-1/2 rounded-full bg-primary-foreground/6 md:right-10 md:bottom-4 md:h-[316px]"
      />
      {/* relative: paints the text above the mobile image where the description runs over it. */}
      <div className="relative col-start-1 space-y-1">
        {/* Mobile: capped at 192px so the title wraps before the image, as in the design. */}
        <h2 className="max-w-48 text-body-11 md:max-w-none md:text-body-5">
          {translateOr(t, "ES_IM_RAISE_TICKET_BANNER_TITLE", "Facing an issue with solar system?")}
        </h2>
        <p className="text-body-12 text-primary-foreground/80 md:text-body-9">
          {translateOr(t, "ES_IM_RAISE_TICKET_BANNER_DESC", "Raise a ticket and our support team will resolve it.")}
        </p>
      </div>
      {/* Design: white button with a Primary_600 semibold label and 20px icon; 32px with a 14px
          label on mobile, 40px with a 16px label on md+. */}
      <Button
        asChild
        size="sm"
        variant="outline"
        className="col-start-1 gap-2 justify-self-start leading-[21px] text-primary-600 has-[>svg]:px-3 md:h-10 md:rounded-lg md:text-base md:leading-6 md:has-[>svg]:px-4"
      >
        <Link to={`${basePath}/incident/create`}>
          <PlusIcon className="size-5" aria-hidden="true" />
          <span>{translateOr(t, "ES_IM_RAISE_TICKET_SHORT", "Raise Ticket")}</span>
        </Link>
      </Button>
      {bannerImage ? (
        <img
          src={bannerImage}
          alt=""
          className="absolute right-3 bottom-4 h-18 w-auto object-contain md:static md:col-start-2 md:row-span-2 md:row-start-1 md:h-24"
        />
      ) : (
        // Placeholder until globalConfigs IM_RAISE_TICKET_BANNER_IMAGE is set
        <div
          aria-hidden="true"
          className="absolute right-3 bottom-4 flex h-18 w-32 items-center justify-center rounded-md border border-dashed border-primary-foreground/40 md:static md:col-start-2 md:row-span-2 md:row-start-1 md:h-24 md:w-40"
        >
          <ImageIcon className="size-8 text-primary-foreground/60" />
        </div>
      )}
    </section>
  );
}
