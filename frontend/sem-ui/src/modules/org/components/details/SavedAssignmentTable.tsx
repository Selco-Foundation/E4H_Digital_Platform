import { translateOr, useTranslate } from "@/shared";
import { Badge, Button, cn, Pagination, SearchInput, MessageCard, RecordList, type RecordColumn } from "@/ui";
import { useState } from "react";
import { ORG_DEFAULT_PAGE_SIZE } from "../../constants/config";
import type { OrgRoleGroup } from "../../types/organisation";
import { appliedGroupKeys, boundaryName, boundaryTypeLabel, type Assignment } from "../../utils/assignments";
import { roleGroupKey } from "../../utils/role-groups";
import { RoleBadge } from "../RoleBadge";

interface SavedAssignmentTableProps {
  assignments: Assignment[];
  /** The role groups picked for the user. */
  heldGroups: OrgRoleGroup[];
  onEdit: (assignment: Assignment) => void;
  onRemovedChange: (assignment: Assignment, isRemoved: boolean) => void;
}

interface AssignmentRow {
  assignment: Assignment;
  code: string;
  name: string;
}

/** The user's saved assignments. A removed one stays listed, struck through, until the form is saved. */
export function SavedAssignmentTable({ assignments, heldGroups, onEdit, onRemovedChange }: SavedAssignmentTableProps) {
  const { t } = useTranslate();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(ORG_DEFAULT_PAGE_SIZE);

  const query = search.trim().toLowerCase();
  const rows: AssignmentRow[] = assignments
    .map((assignment) => {
      const code = assignment.boundary?.code ?? "";
      return { assignment, code, name: code ? boundaryName(t, code) : "-" };
    })
    .filter(({ code, name }) => name.toLowerCase().includes(query) || code.toLowerCase().includes(query));
  // Editing a row takes it out of the table, which can empty the last page.
  const currentPage = Math.min(page, Math.max(0, Math.ceil(rows.length / pageSize) - 1));
  const heldKeys = heldGroups.map(roleGroupKey);
  const searchLabel = translateOr(t, "SEARCH_ASSIGNMENTS", "Search assignments");

  const columns: RecordColumn<AssignmentRow>[] = [
    { key: "name", header: translateOr(t, "BOUNDARY_NAME", "Location"), width: "24%", text: (row) => row.name },
    {
      key: "type",
      header: translateOr(t, "BOUNDARY_TYPE", "Level"),
      width: "13%",
      text: (row) => boundaryTypeLabel(t, row.assignment.boundary?.type ?? ""),
    },
    { key: "code", header: translateOr(t, "BOUNDARY_CODE", "Code"), width: "19%", text: (row) => row.code },
    {
      key: "appliesTo",
      header: translateOr(t, "ORG_ASSIGNMENT_APPLIES_TO", "Applies to"),
      width: "22%",
      render: ({ assignment }) => {
        const applied = appliedGroupKeys(assignment, heldKeys);
        return (
          <div className={cn("flex flex-wrap gap-1", assignment.isRemoved && "opacity-50")}>
            {applied.length ? (
              heldGroups
                .filter((group) => applied.includes(roleGroupKey(group)))
                .map((group) => (
                  <RoleBadge key={roleGroupKey(group)} name={group.name} />
                ))
            ) : (
              <Badge variant="outline">{translateOr(t, "ORG_ASSIGNMENT_ALL_ROLES", "All roles")}</Badge>
            )}
          </div>
        );
      },
    },
  ];

  const renderActions = ({ assignment, name }: AssignmentRow) => {
    if (assignment.isRemoved) {
      const restore = translateOr(t, "ORG_RESTORE_ASSIGNMENT", "Restore assignment");
      return (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="max-md:w-full"
          aria-label={`${restore} ${name}`}
          onClick={() => onRemovedChange(assignment, false)}
        >
          {restore}
        </Button>
      );
    }
    return (
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="max-md:flex-1"
          aria-label={`${translateOr(t, "EDIT_ASSIGNMENT", "Edit Assignment")} ${name}`}
          onClick={() => onEdit(assignment)}
        >
          {translateOr(t, "CORE_COMMON_EDIT", "Edit")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="max-md:flex-1"
          aria-label={`${translateOr(t, "ORG_REMOVE_ASSIGNMENT", "Remove assignment")} ${name}`}
          onClick={() => onRemovedChange(assignment, true)}
        >
          {translateOr(t, "ES_COMMON_REMOVE", "Remove")}
        </Button>
      </div>
    );
  };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <SearchInput
        type="search"
        aria-label={searchLabel}
        placeholder={searchLabel}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(0);
        }}
        wrapperClassName="w-full md:max-w-[360px]"
      />
      {rows.length ? (
        <RecordList
          rows={rows.slice(currentPage * pageSize, (currentPage + 1) * pageSize)}
          columns={columns}
          minWidthClass="min-w-[720px]"
          rowKey={(row) => row.assignment.key}
          textClassName={(row) => (row.assignment.isRemoved ? "text-destructive line-through" : undefined)}
          actions={{ header: translateOr(t, "CS_COMMON_ACTIONS", "Actions"), width: "22%", render: renderActions }}
        />
      ) : (
        <MessageCard>{translateOr(t, "NO_ASSIGNMENTS_FOUND", "No assignments found")}</MessageCard>
      )}
      <Pagination
        currentPage={currentPage}
        totalRecords={rows.length}
        pageSizeLimit={pageSize}
        onNextPage={() => setPage(currentPage + 1)}
        onPrevPage={() => setPage(currentPage - 1)}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(0);
        }}
      />
    </div>
  );
}
