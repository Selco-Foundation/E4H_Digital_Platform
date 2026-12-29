import { loadModules, translateOr, useAuthStore, useTranslate } from "@/shared";
import { BuildingIcon, StatTile } from "@/ui";
import { useEffect } from "react";
import { useFacilities } from "../hooks/use-facilities";
import { hasFaAccess } from "../utils/access";
import { facilitiesPath } from "../utils/paths";

function FacilitiesTile() {
  const { t } = useTranslate();
  // Only the total is shown, so one row is enough.
  const { data } = useFacilities({ pageOffset: 0, pageSize: 1 });

  useEffect(() => {
    void loadModules(["rainmaker-fa"]);
  }, []);

  return (
    <StatTile
      icon={<BuildingIcon className="h-6 w-6" />}
      label={translateOr(t, "CS_COMMON_FACILITIES", "Facilities")}
      value={data?.totalCount ?? "-"}
      link={facilitiesPath()}
    />
  );
}

/** Home page tile: how many facilities a Facility Admin can see. */
export function FaKpis() {
  const roles = useAuthStore((state) => state.user?.roles);
  return hasFaAccess(roles) ? <FacilitiesTile /> : null;
}
