import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import type { InstallationPlan } from "../../types/installation-plan";
import { irActivitiesPath } from "../../utils/paths";

interface InstallationPlanTableProps {
  plans: InstallationPlan[];
}

const HEADER_CELL = "h-10 px-5 py-0 text-left text-body-13 text-neutral-950";
const BODY_CELL = "px-5 py-0 align-middle";

/**
 * The style guide's table: a white card (12px corners, default shadow, 24px 16px padding), 40px
 * header and rows with 12px 20px cells and 12px text, every other row Primary_50 starting with the
 * first. A row opens the plan's facility worklist.
 */
export function InstallationPlanTable({ plans }: InstallationPlanTableProps) {
  const { t } = useTranslate();
  const navigate = useNavigate();

  const columns = [
    { key: "plan", label: translateOr(t, "QC_INSTALLATION_PLAN", "Installation Plan"), width: "22%" },
    { key: "activityType", label: translateOr(t, "CS_ACTIVITY_TYPE", "Activity Type"), width: "16%" },
    { key: "facilities", label: translateOr(t, "CS_HEALTH_FACILITIES", "Facilities"), width: "11%" },
    { key: "startDate", label: translateOr(t, "CS_START_DATE", "Start Date"), width: "13%" },
    { key: "endDate", label: translateOr(t, "CS_END_DATE", "End Date"), width: "13%" },
    { key: "pending", label: translateOr(t, "QC_PENDING_REVIEW", "Pending Review"), width: "13%" },
    { key: "completion", label: translateOr(t, "CS_COMPLETION_RATE", "Completion"), width: "12%" },
  ];

  return (
    <div className="overflow-x-auto rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
      <table className="w-full min-w-[880px] table-fixed border-collapse">
        <colgroup>
          {columns.map((column) => (
            <col key={column.key} style={{ width: column.width }} />
          ))}
        </colgroup>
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
            const path = irActivitiesPath(plan.id);
            return (
              <tr
                key={plan.id}
                className={cn(
                  "h-10 cursor-pointer text-body-12 text-neutral-950 hover:bg-primary-100",
                  index % 2 === 0 && "bg-primary-50",
                )}
                onClick={() => {
                  navigate({ to: path }).catch(() => {});
                }}
              >
                <td className={BODY_CELL}>
                  <Link
                    to={path}
                    title={plan.name}
                    className="block truncate hover:text-primary-500 hover:underline"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {plan.name}
                  </Link>
                </td>
                <td className={BODY_CELL}>
                  <div className="truncate" title={plan.activityType}>
                    {plan.activityType || "-"}
                  </div>
                </td>
                <td className={BODY_CELL}>{plan.facilitiesCount}</td>
                <td className={BODY_CELL}>{plan.startDate}</td>
                <td className={BODY_CELL}>{plan.endDate}</td>
                <td className={BODY_CELL}>
                  {/* The design's chip: 40x24, 2px 8px padding, 16px corners, failure text on #FFEDED. */}
                  <span className="inline-flex h-6 min-w-10 items-center justify-center rounded-2xl bg-failure-50 px-2 py-0.5 text-body-13 text-failure-100">
                    {plan.pendingReviewCount}
                  </span>
                </td>
                <td className={BODY_CELL}>{plan.completionRate}%</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
