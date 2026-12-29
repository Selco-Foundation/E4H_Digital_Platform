import { translateOr, useTranslate, type BoundaryHierarchy } from "@/shared";
import { Badge, Button, MultiSelect, SearchableSelect } from "@/ui";
import type { OrgRoleGroup } from "../../types/organisation";
import {
  BOUNDARY_LEVELS,
  appliedGroupKeys,
  boundaryName,
  boundaryPath,
  boundaryTypeLabel,
  type Assignment,
} from "../../utils/assignments";
import { roleGroupKey } from "../../utils/role-groups";

interface AssignmentCardProps {
  assignment: Assignment;
  /** The user's role groups the assignment can be limited to. */
  groups: OrgRoleGroup[];
  hierarchy: BoundaryHierarchy;
  onChange: (changes: Partial<Assignment>) => void;
  onRemove: () => void;
}

/** One place being added or changed: Country down to Facility, stopping at any level, and the roles it applies to. */
export function AssignmentCard({ assignment, groups, hierarchy, onChange, onRemove }: AssignmentCardProps) {
  const { t } = useTranslate();
  const path = boundaryPath(assignment.boundary, hierarchy);
  const groupKeys = appliedGroupKeys(assignment, groups.map(roleGroupKey));

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-neutral-200 p-4">
      <div className="flex items-center justify-between gap-4">
        <h4 className="text-body-10 text-neutral-950">
          {assignment.saved
            ? translateOr(t, "EDIT_ASSIGNMENT", "Edit Assignment")
            : translateOr(t, "NEW_ASSIGNMENT", "New Assignment")}
        </h4>
        {assignment.saved ? (
          // Back to the table with the changes; nothing is saved until the form is.
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!assignment.boundary}
            onClick={() => onChange({ isOpen: false })}
          >
            {translateOr(t, "CORE_COMMON_DONE", "Done")}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={translateOr(t, "ORG_REMOVE_ASSIGNMENT", "Remove assignment")}
            onClick={onRemove}
          >
            {translateOr(t, "ES_COMMON_REMOVE", "Remove")}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {BOUNDARY_LEVELS.map((level, index) => {
          const parentCode = index > 0 ? path[BOUNDARY_LEVELS[index - 1].type] : undefined;
          const nodes = hierarchy[level.list] ?? [];
          const options = index === 0 ? nodes : parentCode ? nodes.filter((node) => node.parentCode === parentCode) : [];
          return (
            <SearchableSelect
              key={level.type}
              label={boundaryTypeLabel(t, level.type)}
              disabled={index > 0 && !parentCode}
              value={path[level.type] ?? ""}
              options={options.map((node) => ({ code: node.code, name: boundaryName(t, node.code) }))}
              // Picking a level again also clears the ones below it.
              onChange={(option) => option && onChange({ boundary: { code: option.code, type: level.type } })}
            />
          );
        })}
      </div>

      <div className="flex flex-col gap-2">
        <MultiSelect
          label={translateOr(t, "ORG_ASSIGNMENT_APPLIES_TO", "Applies to")}
          placeholder={translateOr(t, "ORG_ASSIGNMENT_NARROW_TO_ROLE", "Limit to specific roles")}
          options={groups.map((group) => ({ code: roleGroupKey(group), name: group.name }))}
          selected={groupKeys}
          onChange={(keys) => onChange({ groupKeys: keys })}
        />
        {/* An empty list reads as "none", but means the opposite. */}
        {groupKeys.length ? null : (
          <p className="flex flex-wrap items-center gap-2 text-body-12 text-neutral-500">
            <Badge variant="secondary">{translateOr(t, "ORG_ASSIGNMENT_ALL_ROLES", "All roles")}</Badge>
            {groups.map((group) => group.name).join(" + ")}
          </p>
        )}
      </div>
    </div>
  );
}
