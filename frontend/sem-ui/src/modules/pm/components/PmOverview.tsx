import { loadModules, translateOr, useAuthStore, useTranslate } from "@/shared";
import { StatTile } from "@/ui";
import { FolderKanban } from "lucide-react";
import { useEffect } from "react";
import { useProjects } from "../hooks/use-projects";
import { hasPmAccess } from "../utils/access";
import { pmProjectsPath } from "../utils/paths";
import { NewProjectButton } from "./NewProjectButton";

/** Home page KPI: how many projects there are, opening My Projects. */
export function PmKpis() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const canSee = hasPmAccess(user?.roles);
  // One row is enough: only the total is read.
  const { data, isLoading } = useProjects({ pageSize: 1 });

  useEffect(() => {
    if (canSee) {
      void loadModules(["rainmaker-pm"]);
    }
  }, [canSee]);

  if (!canSee) {
    return null;
  }

  return (
    <StatTile
      icon={<FolderKanban className="size-6" aria-hidden="true" />}
      label={translateOr(t, "ES_PM_TOTAL_PROJECTS", "Total Projects")}
      value={isLoading ? "-" : (data?.totalCount ?? "-")}
      link={pmProjectsPath()}
    />
  );
}

/** Home page top-bar action: New Project, for the project manager. */
export function PmOverviewActions() {
  const user = useAuthStore((state) => state.user);

  if (!hasPmAccess(user?.roles)) {
    return null;
  }

  return <NewProjectButton />;
}
