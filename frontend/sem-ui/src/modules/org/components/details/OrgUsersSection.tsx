import { translateOr, useTranslate, useRouteFilters } from "@/shared";
import { Button, CheckboxDropdown, Pagination, PlusIcon, FilterBar, LoadingCard, MessageCard } from "@/ui";
import { useState } from "react";
import { ORG_SEARCH_DEBOUNCE_MS } from "../../constants/config";
import { useOrgRoleGroups } from "../../hooks/use-org-role-groups";
import { useOrgUsers } from "../../hooks/use-org-users";
import type { Organisation, OrgUser } from "../../types/organisation";
import { orgNotActiveText } from "../../utils/org-errors";
import { roleCodesOfGroups, roleGroupKey, roleGroupsForOrganisation } from "../../utils/role-groups";
import type { OrgUsersRouteSearch } from "../../utils/route-search";
import { DeleteOrgUserDialog } from "./DeleteOrgUserDialog";
import { OrgUserFormDialog } from "./OrgUserFormDialog";
import { OrgUserTable } from "./OrgUserTable";

/** The Users part of the organisation page: search, role filter, table and paging, and adding, editing and deleting. */
export function OrgUsersSection({ organisation }: { organisation: Organisation }) {
  const { t } = useTranslate();
  const [filters, setFilters] = useRouteFilters<OrgUsersRouteSearch>();
  const { search = "", roles: pickedRoles = [], pageOffset, pageSize } = filters;
  const { data: allRoleGroups, isLoading: isRoleGroupsLoading } = useOrgRoleGroups();
  const roleGroups = roleGroupsForOrganisation(allRoleGroups ?? [], organisation);
  const { data, isLoading, isError } = useOrgUsers(organisation.id, {
    name: search,
    roleCodes: roleCodesOfGroups(roleGroups, pickedRoles),
    // Picked roles mean nothing until the groups that name them have loaded.
    enabled: !(pickedRoles.length && isRoleGroupsLoading),
    pageOffset,
    pageSize,
  });

  // "add" or the user being edited; null while the form is closed.
  const [formTarget, setFormTarget] = useState<OrgUser | "add" | null>(null);
  const [userToDelete, setUserToDelete] = useState<OrgUser | null>(null);
  // The API takes no new users for an inactive organisation; one with no status counts as active.
  const canAddUsers = !organisation.status || organisation.status === "ACTIVE";

  let list;
  if (isLoading || isRoleGroupsLoading) {
    list = <LoadingCard />;
  } else if (isError) {
    list = (
      <MessageCard>{translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results")}</MessageCard>
    );
  } else if (!data?.users.length) {
    list = (
      <MessageCard>
        {search || pickedRoles.length
          ? translateOr(t, "CS_NO_ORG_USERS_MATCH_SEARCH", "No users match your search")
          : translateOr(t, "CS_NO_ORG_USERS_FOUND", "No users have been added to this organisation yet")}
      </MessageCard>
    );
  } else {
    list = (
      <OrgUserTable users={data.users} roleGroups={roleGroups} onEdit={setFormTarget} onDelete={setUserToDelete} />
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-body-4 text-neutral-950">
          {translateOr(t, "ORG_USER_LIST", "Users")}
          {data?.totalCount ? <span className="ml-2 text-body-9 text-muted-foreground">({data.totalCount})</span> : null}
        </h2>
        {/* On a wrapper: a disabled button shows no tooltip of its own. */}
        <span title={canAddUsers ? undefined : orgNotActiveText(t)}>
          <Button type="button" size="sm" disabled={!canAddUsers} onClick={() => setFormTarget("add")}>
            <PlusIcon aria-hidden="true" />
            {translateOr(t, "ADD_USER", "Add User")}
          </Button>
        </span>
      </div>
      <OrgUserFormDialog
        open={formTarget !== null}
        onClose={() => setFormTarget(null)}
        organisation={organisation}
        user={formTarget === "add" || !formTarget ? undefined : formTarget}
      />
      <DeleteOrgUserDialog
        organisationId={organisation.id}
        user={userToDelete}
        onClose={() => setUserToDelete(null)}
        onDeleted={() => {
          // The page is empty once its only user is gone.
          if (data?.users.length === 1 && pageOffset > 0) {
            setFilters({ pageOffset: Math.max(0, pageOffset - pageSize) });
          }
        }}
      />
      <FilterBar
        searchLabel={translateOr(t, "ORG_USER_SEARCH_NAME", "User name")}
        searchPlaceholder={translateOr(t, "ORG_USER_SEARCH_NAME_PLACEHOLDER", "Search by name")}
        search={search}
        onSearchChange={(value) => setFilters({ search: value || undefined, pageOffset: 0 })}
        debounceMs={ORG_SEARCH_DEBOUNCE_MS}
        hasFilter={pickedRoles.length > 0}
        onClear={() => setFilters({ search: undefined, roles: undefined, pageOffset: 0 })}
      >
        <CheckboxDropdown
          label={translateOr(t, "ORG_USER_FILTER_ROLE", "Role")}
          fitOptions
          options={roleGroups
            .map((group) => ({ value: roleGroupKey(group), label: group.name }))
            .sort((a, b) => a.label.localeCompare(b.label))}
          selected={pickedRoles}
          onChange={(roles) => setFilters({ roles: roles.length ? roles : undefined, pageOffset: 0 })}
          emptyText={
            isRoleGroupsLoading
              ? translateOr(t, "CORE_COMMON_LOADING", "Loading...")
              : translateOr(t, "ES_COMMON_NO_OPTIONS", "No options found")
          }
        />
      </FilterBar>
      {list}
      {data?.totalCount ? (
        <Pagination
          currentPage={Math.floor(pageOffset / pageSize)}
          totalRecords={data.totalCount}
          pageSizeLimit={pageSize}
          onNextPage={() => setFilters({ pageOffset: pageOffset + pageSize })}
          onPrevPage={() => setFilters({ pageOffset: Math.max(0, pageOffset - pageSize) })}
          onPageChange={(page) => setFilters({ pageOffset: page * pageSize })}
          onPageSizeChange={(size) => setFilters({ pageSize: size, pageOffset: 0 })}
        />
      ) : null}
    </section>
  );
}
