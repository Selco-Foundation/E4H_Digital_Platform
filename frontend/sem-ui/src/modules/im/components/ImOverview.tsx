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
  ImageIcon,
  NearingSlaStatIcon,
  PlusIcon,
  ResolvedStatIcon,
  TotalStatIcon,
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
        icon={<TotalStatIcon className="size-full" />}
        iconClassName="bg-transparent"
        label={translateOr(t, "TOTAL_IM", "Total")}
        value={isLoading ? "-" : (data?.totalCount ?? "-")}
        link={`${basePath}/inbox`}
      />
      <StatTile
        icon={<NearingSlaStatIcon className="size-full" />}
        iconClassName="bg-transparent"
        label={translateOr(t, "TOTAL_NEARING_SLA", "Nearing SLA")}
        value={isLoading ? "-" : (data?.nearingSlaCount ?? "-")}
        link={`${basePath}/inbox?nearing=1`}
      />
      <StatTile
        icon={<ResolvedStatIcon className="size-full" />}
        iconClassName="bg-transparent"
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
        <PlusIcon aria-hidden="true" />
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
    // md+ (Card.svg, 1096×156): 24px padding, 56px text block, 12px gap, 40px button; the image is
    // pinned 22px from the top and 30px from the right, so it doesn't change the card's height.
    // Card.svg measures from the outer edge, so md+ offsets are 1px less to allow for the border.
    // Home design: no shadow, 12px corners, a 1px #D8E7F3 border (the design's "Saura / Primary / 100",
    // a local swatch slightly off the palette's Primary_100 #D4E7F7).
    <section className="relative isolate grid grid-cols-1 gap-y-3 overflow-hidden rounded-[12px] border border-[#d8e7f3] bg-gradient-banner px-3 pt-3 pb-4 text-primary-foreground md:p-[23px]">
      {/* Design: faint circle behind the illustration. Its centre sits near the bottom-right corner
          (just outside on mobile; on md+ 42px from the right and 17px from the bottom, r≈159, as in
          Card.svg), so only an arc shows. Mobile sizes it from the
          banner height (192%, as in the design) so the arc keeps its shape when the text wraps. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-2 bottom-3 -z-10 aspect-square h-[192%] translate-x-1/2 translate-y-1/2 rounded-full bg-primary-foreground/6 md:right-[41px] md:bottom-[16px] md:h-[318px] md:bg-[#d4e7f7]/8"
      />
      {/* relative: paints the text above the mobile image where the description runs over it. */}
      {/* md:pr-56 keeps long (translated) text clear of the pinned image. */}
      <div className="relative col-start-1 space-y-1 md:space-y-2 md:pr-56">
        {/* Mobile: capped at 192px so the title wraps before the image, as in the design. */}
        <h2 className="max-w-48 text-body-11 md:max-w-none md:text-body-5">
          {translateOr(t, "ES_IM_RAISE_TICKET_BANNER_TITLE", "Facing an issue with solar system?")}
        </h2>
        {/* Mobile design: an 8px/12px description, so it fits on one line to the left of the image. */}
        <p className="text-[8px] leading-3 text-primary-foreground/80 md:text-body-9">
          {translateOr(t, "ES_IM_RAISE_TICKET_BANNER_DESC", "Raise a ticket and our support team will resolve it.")}
        </p>
      </div>
      {/* Secondary button: Small on mobile, Medium (40px, 8px corners, 16px label) on md+. */}
      <Button
        asChild
        size="sm"
        variant="outline"
        className="col-start-1 justify-self-start md:h-10 md:rounded-lg md:px-4 md:py-2 md:text-base"
      >
        <Link to={`${basePath}/incident/create`}>
          <PlusIcon aria-hidden="true" />
          <span>{translateOr(t, "ES_IM_RAISE_TICKET_SHORT", "Raise Ticket")}</span>
        </Link>
      </Button>
      {bannerImage ? (
        <img
          src={bannerImage}
          alt=""
          className="absolute right-3 bottom-4 h-18 w-auto object-contain md:top-[21px] md:right-[29px] md:bottom-auto md:h-[111px] md:w-[193px]"
        />
      ) : (
        // Placeholder until globalConfigs IM_RAISE_TICKET_BANNER_IMAGE is set
        <div
          aria-hidden="true"
          className="absolute right-3 bottom-4 flex h-18 w-32 items-center justify-center rounded-md border border-dashed border-primary-foreground/40 md:top-[21px] md:right-[29px] md:bottom-auto md:h-[111px] md:w-[193px]"
        >
          <ImageIcon className="size-8 text-primary-foreground/60" />
        </div>
      )}
    </section>
  );
}
