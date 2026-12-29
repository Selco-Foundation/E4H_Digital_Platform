import { fillPlaceholders, translateOr, useTranslate, type BoundaryHierarchy } from "@/shared";
import { Button, InfoIcon, PlusIcon } from "@/ui";
import { useRef } from "react";
import type { OrgRole, OrgRoleGroup } from "../../types/organisation";
import { boundaryPath, type Assignment } from "../../utils/assignments";
import { isScopedGroup } from "../../utils/jurisdiction-rules";
import { roleGroupKey } from "../../utils/role-groups";
import { AssignmentCard } from "./AssignmentCard";
import { SavedAssignmentTable } from "./SavedAssignmentTable";

interface AssignmentsSectionProps {
  assignments: Assignment[];
  onChange: (assignments: Assignment[]) => void;
  /** The role groups picked for the user. */
  heldGroups: OrgRoleGroup[];
  orgRoles: OrgRole[];
  hierarchy: BoundaryHierarchy;
  error?: string;
}

/** Where the user works: cards for the places being added or changed, and a table of the saved ones. */
export function AssignmentsSection({ assignments, onChange, heldGroups, orgRoles, hierarchy, error }: AssignmentsSectionProps) {
  const { t } = useTranslate();
  const nextKey = useRef(0);
  const open = assignments.filter((assignment) => assignment.isOpen);
  const saved = assignments.filter((assignment) => !assignment.isOpen);
  const scopedGroups = heldGroups.filter((group) => isScopedGroup(group, orgRoles));
  const unscopedGroups = heldGroups.filter((group) => !scopedGroups.includes(group));

  const update = (key: string, changes: Partial<Assignment>) =>
    onChange(assignments.map((assignment) => (assignment.key === key ? { ...assignment, ...changes } : assignment)));

  const add = () => {
    nextKey.current += 1;
    onChange([{ key: `new-${nextKey.current}`, groupKeys: [], isRemoved: false, isOpen: true }, ...assignments]);
  };

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-body-8 text-neutral-950">{translateOr(t, "ASSIGNMENTS", "Assignments")}</h3>
        <Button type="button" variant="outline" size="sm" onClick={add}>
          <PlusIcon aria-hidden="true" />
          {translateOr(t, "ADD_ASSIGNMENT", "Add Assignment")}
        </Button>
      </div>

      {unscopedGroups.length ? (
        <p className="flex gap-2 rounded-lg border border-primary-200 bg-info p-3 text-body-9 text-info-foreground">
          <InfoIcon aria-hidden="true" className="size-5 shrink-0" />
          <span className="min-w-0">
            {fillPlaceholders(
              translateOr(
                t,
                "ORG_ASSIGNMENT_UNSCOPED_ROLES_NOTE",
                "Assignments don't affect what these roles can see: {{roles}}.",
              ),
              { roles: unscopedGroups.map((group) => group.name).join(", ") },
            )}
            {scopedGroups.length
              ? null
              : ` ${translateOr(t, "ORG_ASSIGNMENT_UNSCOPED_ROLES_AUTO", "You don't need to add one; it is set automatically.")}`}
          </span>
        </p>
      ) : null}

      {open.map((assignment) => (
        <AssignmentCard
          key={assignment.key}
          assignment={assignment}
          // A saved assignment may name a role that doesn't depend on a place: it is kept, and can be taken off.
          groups={heldGroups.filter(
            (group) => scopedGroups.includes(group) || assignment.groupKeys.includes(roleGroupKey(group)),
          )}
          hierarchy={hierarchy}
          onChange={(changes) => update(assignment.key, changes)}
          onRemove={() => onChange(assignments.filter(({ key }) => key !== assignment.key))}
        />
      ))}

      {saved.length ? (
        <SavedAssignmentTable
          assignments={saved}
          heldGroups={heldGroups}
          onEdit={(assignment) =>
            update(assignment.key, {
              isOpen: true,
              // A place that is no longer listed has to be picked again.
              boundary: Object.keys(boundaryPath(assignment.boundary, hierarchy)).length ? assignment.boundary : undefined,
            })
          }
          onRemovedChange={(assignment, isRemoved) => update(assignment.key, { isRemoved })}
        />
      ) : null}

      {assignments.length ? null : (
        <p className="rounded-lg border border-dashed border-neutral-200 px-4 py-6 text-center text-body-9 text-neutral-500">
          {translateOr(t, "NO_ASSIGNMENTS_FOUND", "No assignments found")}
        </p>
      )}

      {error ? (
        <p role="alert" className="text-body-9 wrap-anywhere text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  );
}
