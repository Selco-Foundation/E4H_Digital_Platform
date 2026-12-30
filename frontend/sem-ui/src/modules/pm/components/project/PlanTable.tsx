import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import type { PlanKind, PlanListItem } from "../../types/plan";
import { planStatusLabel } from "../../utils/project-labels";
import { ActivityChips } from "./ActivityChips";

/** Where a plan's row leads. */
export interface PlanLink {
  to: string;
  search?: Record<string, string>;
}

interface PlanTableProps {
  kind: PlanKind;
  plans: PlanListItem[];
  /** The Name column's header, which differs per plan kind. */
  nameLabel: string;
  /** The Status column's header, which differs per plan kind. */
  statusLabel: string;
  linkFor: (plan: PlanListItem) => PlanLink;
}

// Every cell stays on one line, so header and rows keep the design's 40px height.
const HEADER_CELL = "h-10 px-5 py-0 text-left text-body-13 whitespace-nowrap text-neutral-950";
const BODY_CELL = "px-5 py-0 align-middle whitespace-nowrap";
// Free text stops growing its column here and ends in "…", full text on hover (as the project list).
const LONG_TEXT = "block max-w-60 truncate";

/**
 * A project's plans in the style guide's table: a white card (12px corners, default shadow, 24px
 * 16px padding), a white 40px header and 40px rows with 12px 20px cells and 12px text, every other
 * row Primary_50 starting with the first, columns sized to their content. Assessment plans add the
 * number of facilities, as in installation-ui.
 */
export function PlanTable({ kind, plans, nameLabel, statusLabel, linkFor }: PlanTableProps) {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const showFacilities = kind === "assessment";

  const columns = [
    { key: "name", label: nameLabel },
    { key: "activities", label: translateOr(t, "ACTIVITIES", "Activities") },
    { key: "startDate", label: translateOr(t, "START_DATE", "Start Date") },
    { key: "endDate", label: translateOr(t, "END_DATE", "End Date") },
    ...(showFacilities
      ? [{ key: "facilities", label: translateOr(t, "NUMBER_OF_HEALTH_FACILITIES", "No. of Health Facilities") }]
      : []),
    { key: "status", label: statusLabel },
  ];

  return (
    <div className="overflow-x-auto rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} className={HEADER_CELL}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {plans.map((plan, index) => {
            const link = linkFor(plan);
            return (
              <tr
                key={plan.id}
                className={cn(
                  "h-10 cursor-pointer text-body-12 text-neutral-950 hover:bg-primary-100",
                  index % 2 === 0 && "bg-primary-50",
                )}
                onClick={() => {
                  navigate(link).catch(() => {});
                }}
              >
                <td className={BODY_CELL}>
                  <Link
                    to={link.to}
                    search={link.search}
                    title={plan.name}
                    className={cn(LONG_TEXT, "hover:text-primary-500 hover:underline")}
                    onClick={(event) => event.stopPropagation()}
                  >
                    {plan.name}
                  </Link>
                </td>
                <td className={BODY_CELL}>
                  <ActivityChips activities={plan.activities} oneLine />
                </td>
                <td className={BODY_CELL}>{plan.startDate}</td>
                <td className={BODY_CELL}>{plan.endDate}</td>
                {showFacilities ? <td className={BODY_CELL}>{plan.healthFacilitiesCount ?? 0}</td> : null}
                <td className={BODY_CELL}>{planStatusLabel(t, kind, plan.status)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
