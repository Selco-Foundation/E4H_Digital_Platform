import { getModuleOverviews } from "@/module-registry";
import { isProjectManager, translateOr, useAuthStore, useTranslate } from "@/shared";
import { TopBar } from "@/ui";
import { WalkthroughVideoLibrary } from "../../components/WalkthroughVideoLibrary";

export function HomePage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const { kpis, banner, actions } = getModuleOverviews();
  const fullName = user?.name ?? user?.userName ?? "";
  const displayName = fullName.trim().split(/\s+/)[0];

  return (
    <div className="space-y-6">
      <TopBar
        title={
          <>
            {translateOr(t, "CORE_HOME_WELCOME", "Welcome")}
            {displayName ? <span>, {displayName}</span> : null}
          </>
        }
        description={
          isProjectManager(user?.roles)
            ? translateOr(t, "ES_PM_MANAGE_PROJECTS", "Manage Projects")
            : undefined
        }
        actions={actions.map(({ Component, moduleId }) => (
          <Component key={moduleId} />
        ))}
      />
      {banner.map(({ Component, moduleId }) => (
        <Component key={moduleId} />
      ))}
      {kpis.length > 0 ? (
        // Home design: 28px between the stat tiles on desktop.
        <div className="flex gap-3 lg:flex-wrap lg:gap-7">
          {kpis.map(({ Component, moduleId }) => (
            <Component key={moduleId} />
          ))}
        </div>
      ) : null}
      <WalkthroughVideoLibrary />
    </div>
  );
}
