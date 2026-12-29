import { loadModules, translateOr, useAuthStore, useTranslate } from "@/shared";
import { BuildingIcon, HandshakeIcon, StatTile, UsersIcon } from "@/ui";
import { useEffect } from "react";
import { useOrgUsers } from "../hooks/use-org-users";
import { useOrganisations, useOwnOrganisationId } from "../hooks/use-organisations";
import { hasOrgAccess, isSingleOrgAdmin, showsOrgLists } from "../utils/access";
import { myOrganisationPath, orgListPath } from "../utils/paths";

function PlatformAdminTiles() {
  const { t } = useTranslate();
  // Only the totals are shown, so one row each is enough.
  const platforms = useOrganisations({ orgType: "PLATFORM", pageSize: 1 });
  const vendors = useOrganisations({ orgType: "VENDOR", pageSize: 1 });

  return (
    <>
      <StatTile
        icon={<BuildingIcon className="h-6 w-6" />}
        label={translateOr(t, "ORG_TOTAL_PLATFORM_ORGS", "Total Platform Organisations")}
        value={platforms.data?.totalCount ?? "-"}
        link={orgListPath("PLATFORM")}
      />
      <StatTile
        icon={<HandshakeIcon className="h-6 w-6" />}
        iconClassName="bg-info text-info-foreground"
        label={translateOr(t, "ORG_TOTAL_VENDOR_ORGS", "Total Vendor Organisations")}
        value={vendors.data?.totalCount ?? "-"}
        link={orgListPath("VENDOR")}
      />
    </>
  );
}

function SingleOrgAdminTile() {
  const { t } = useTranslate();
  const { data: organisationId } = useOwnOrganisationId();
  const { data } = useOrgUsers(organisationId ?? "", { pageSize: 1 });

  return (
    <StatTile
      icon={<UsersIcon className="h-6 w-6" />}
      iconClassName="bg-warning text-warning-foreground"
      label={translateOr(t, "ORG_TOTAL_USERS", "Total Users")}
      value={data?.totalCount ?? "-"}
      link={myOrganisationPath()}
    />
  );
}

/** Home page tiles: organisation totals for a platform admin, the user total for a single-organisation admin. */
export function OrgKpis() {
  const user = useAuthStore((state) => state.user);

  useEffect(() => {
    if (hasOrgAccess(user?.roles)) {
      void loadModules(["rainmaker-org"]);
    }
  }, [user?.roles]);

  return (
    <>
      {showsOrgLists(user?.roles) ? <PlatformAdminTiles /> : null}
      {isSingleOrgAdmin(user?.roles) ? <SingleOrgAdminTile /> : null}
    </>
  );
}
