import {
  contextPath,
  loadModules,
  translateOr,
  useAuthStore,
  useTranslate,
} from "@/shared";
import { Button, StatTile } from "@/ui";
import { Link } from "@tanstack/react-router";
import { CircleCheck, Clock, FileText, Plus } from "lucide-react";
import { useEffect } from "react";
import { RESOLVED_APPLICATION_STATUSES } from "../constants/workflow";
import { useImInboxSummary } from "../hooks/use-im-inbox-summary";
import { canCreateIncident, hasImAccess } from "../utils/access";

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
        icon={<FileText className="h-6 w-6" />}
        iconClassName="bg-info text-info-foreground"
        label={translateOr(t, "TOTAL_IM", "Total")}
        value={isLoading ? "-" : (data?.totalCount ?? "-")}
        link={`${basePath}/inbox`}
      />
      <StatTile
        icon={<Clock className="h-6 w-6" />}
        iconClassName="bg-warning text-warning-foreground"
        label={translateOr(t, "TOTAL_NEARING_SLA", "Nearing SLA")}
        value={isLoading ? "-" : (data?.nearingSlaCount ?? "-")}
        link={`${basePath}/inbox?nearing=1`}
      />
      <StatTile
        icon={<CircleCheck className="h-6 w-6" />}
        iconClassName="bg-success text-success-foreground"
        label={translateOr(t, "CS_COMMON_RESOLVED", "Resolved")}
        value={isLoading ? "-" : (data?.resolvedCount ?? "-")}
        link={`${basePath}/inbox?filter=${RESOLVED_FILTER}`}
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

  return (
    <Button asChild size="sm" className="gap-1.5 rounded-md text-sm font-semibold">
      <Link to={`${basePath}/incident/create`}>
        <Plus className="size-4" />
        <span className="lg:hidden">{translateOr(t, "ES_IM_RAISE_TICKET_SHORT", "Raise Ticket")}</span>
        <span className="hidden lg:inline">{translateOr(t, "ES_IM_RAISE_NEW_TICKET", "Raise New Ticket")}</span>
      </Link>
    </Button>
  );
}
