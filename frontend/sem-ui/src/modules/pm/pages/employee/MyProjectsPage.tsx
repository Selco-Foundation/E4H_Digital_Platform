import { employeeHomePath, translateOr, useAuthStore, useTranslate } from "@/shared";
import { Pagination, Skeleton, TopBar } from "@/ui";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { ListSearch } from "../../components/ListSearch";
import { NewProjectButton } from "../../components/NewProjectButton";
import { ProjectCardList } from "../../components/projects/ProjectCardList";
import { ProjectTable } from "../../components/projects/ProjectTable";
import { useProjects } from "../../hooks/use-projects";
import type { ProjectsRouteSearch } from "../../routes";
import type { ProjectSortField } from "../../types/project";
import { hasPmAccess } from "../../utils/access";

const PAGE_SIZE = 10;
// No "Items per Page": the list stays at 10 a page. Hidden here so the shared Pagination is unchanged.
const NO_PAGE_SIZE = "[&_div:has(>label[for=pagination-page-size])]:hidden [&>div]:justify-end";

export function MyProjectsPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);

  // The route's path is computed at runtime via contextPath(), so there's no static `Route` export
  // for the typed search API; read/write the current route's search loosely instead.
  const search = useSearch({ strict: false }) as ProjectsRouteSearch;
  const navigate = useNavigate() as (opts: {
    search: (prev: ProjectsRouteSearch) => ProjectsRouteSearch;
    replace?: boolean;
  }) => Promise<void>;

  const { pageOffset, sortBy, sortDir } = search;
  const pageSize = PAGE_SIZE;
  const { data, isLoading, isError } = useProjects({
    searchText: search.search,
    pageOffset,
    pageSize,
    sortBy,
    sortDirection: sortDir,
  });

  if (!hasPmAccess(user?.roles)) {
    return null;
  }

  const projects = data?.projects ?? [];
  const title = translateOr(t, "PM_LABEL_MY_PROJECTS", "My Projects");

  const updateSearch = (next: Partial<ProjectsRouteSearch>) => {
    void navigate({ search: (prev) => ({ ...prev, ...next }), replace: true });
  };

  // A new column sorts newest first; the same column again flips the direction.
  const toggleSort = (field: ProjectSortField) => {
    if (sortBy !== field) {
      updateSearch({ sortBy: field, sortDir: "DESC", pageOffset: 0 });
    } else {
      updateSearch({ sortDir: sortDir === "DESC" ? "ASC" : "DESC", pageOffset: 0 });
    }
  };

  const emptyMessage = (text: string) => (
    <div className="rounded-xl bg-neutral-25 px-6 py-16 text-center text-body-9 text-neutral-500 shadow-default">
      {text}
    </div>
  );

  let list;
  if (isLoading) {
    list = (
      <div className="rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  } else if (isError) {
    list = emptyMessage(translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results"));
  } else if (projects.length === 0) {
    list = emptyMessage(translateOr(t, "CS_NO_PROJECTS_FOUND", "No projects found"));
  } else {
    // Phones get one card per project instead of the wide table.
    list = (
      <>
        <div className="hidden md:block">
          <ProjectTable
            projects={projects}
            sort={{ sortBy, sortDirection: sortDir }}
            onSortChange={toggleSort}
          />
        </div>
        <div className="md:hidden">
          <ProjectCardList projects={projects} />
        </div>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <TopBar
        title={title}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: title },
        ]}
        actions={<NewProjectButton />}
      />

      {/* A project's name, type or state; installation-ui searches 400ms after typing stops. */}
      <ListSearch
        label={translateOr(t, "PM_LABEL_SEARCH_PROJECT", "Search Project")}
        debounceMs={400}
        search={search.search ?? ""}
        onSearchChange={(value) => {
          // A new search starts again from the first page.
          updateSearch({ search: value || undefined, pageOffset: 0 });
        }}
        // Clear Search also resets the sort, as in installation-ui.
        onClear={() => {
          updateSearch({ search: undefined, sortBy: undefined, sortDir: "DESC", pageOffset: 0 });
        }}
      />

      {list}

      <div className={NO_PAGE_SIZE}>
        <Pagination
          currentPage={Math.floor(pageOffset / pageSize)}
          totalRecords={data?.totalCount ?? 0}
          pageSizeLimit={pageSize}
          onNextPage={() => updateSearch({ pageOffset: pageOffset + pageSize })}
          onPrevPage={() => updateSearch({ pageOffset: Math.max(0, pageOffset - pageSize) })}
          onPageChange={(page) => updateSearch({ pageOffset: page * pageSize })}
          onPageSizeChange={() => undefined}
        />
      </div>
    </div>
  );
}
