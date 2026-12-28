import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import type { AmcVisitListItem } from "../../types/amc-visit";
import { boundaryLabel } from "../../utils/project-labels";
import { humanizeStatus } from "../../utils/project-mapping";

type Translate = (key: string) => string;

interface AmcVisitColumn {
  key: string;
  label: string;
  value: (visit: AmcVisitListItem) => string;
}

/** A visit's status under installation-ui's `CS_` keys; the code made readable until translated. */
export function amcVisitStatusLabel(t: Translate, status: string): string {
  return status ? translateOr(t, `CS_${status}`, humanizeStatus(status)) : "-";
}

/** The visits list's columns after the facility's name, as installation-ui's. */
export function amcVisitColumns(t: Translate): AmcVisitColumn[] {
  return [
    {
      key: "block",
      label: translateOr(t, "CS_BLOCK", "Block"),
      value: (visit) => (visit.block ? boundaryLabel(t, visit.block) : "-"),
    },
    {
      key: "district",
      label: translateOr(t, "CS_DISTRICT", "District"),
      value: (visit) => (visit.district ? boundaryLabel(t, visit.district) : "-"),
    },
    {
      key: "assignedTo",
      label: translateOr(t, "CS_ASSIGNED_TO", "Assigned To"),
      value: (visit) => visit.assignedTo,
    },
    {
      key: "status",
      label: translateOr(t, "CS_STATUS", "Status"),
      value: (visit) => amcVisitStatusLabel(t, visit.status),
    },
  ];
}

// The plan tables' cells: one line each, so header and rows keep the design's 40px height.
const HEADER_CELL = "h-10 px-5 py-0 text-left text-body-13 whitespace-nowrap text-neutral-950";
const BODY_CELL = "px-5 py-0 align-middle whitespace-nowrap";
// Free text stops growing its column here and ends in "…", full text on hover.
const LONG_TEXT = "block max-w-60 truncate";

interface AmcVisitListProps {
  visits: AmcVisitListItem[];
  rowPath: (visit: AmcVisitListItem) => string;
}

/** A facility's AMC visits in the style guide's table, as the plan lists draw it; a row opens the visit. */
export function AmcVisitTable({ visits, rowPath }: Readonly<AmcVisitListProps>) {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const columns = amcVisitColumns(t);

  return (
    <div className="overflow-x-auto rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={HEADER_CELL}>{translateOr(t, "CS_HEALTH_FACILITY", "Health Facility")}</th>
            {columns.map((column) => (
              <th key={column.key} className={HEADER_CELL}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visits.map((visit, index) => {
            const to = rowPath(visit);
            return (
              <tr
                key={visit.id}
                className={cn(
                  "h-10 cursor-pointer text-body-12 text-neutral-950 hover:bg-primary-100",
                  index % 2 === 0 && "bg-primary-50",
                )}
                onClick={() => {
                  navigate({ to }).catch(() => {});
                }}
              >
                <td className={BODY_CELL}>
                  <Link
                    to={to}
                    title={visit.facilityName}
                    className={cn(LONG_TEXT, "hover:text-primary-500 hover:underline")}
                    onClick={(event) => event.stopPropagation()}
                  >
                    {visit.facilityName}
                  </Link>
                </td>
                {columns.map((column) => {
                  const value = column.value(visit);
                  return (
                    <td key={column.key} className={BODY_CELL}>
                      <span className={LONG_TEXT} title={value}>
                        {value}
                      </span>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Phone-width visits: one tappable card per visit with the table's columns as "Label: value" lines. */
export function AmcVisitCardList({ visits, rowPath }: Readonly<AmcVisitListProps>) {
  const { t } = useTranslate();
  const columns = amcVisitColumns(t);

  return (
    <ul className="flex flex-col gap-4">
      {visits.map((visit) => (
        <li key={visit.id}>
          <Link
            to={rowPath(visit)}
            className="flex flex-col gap-2 rounded-xl border-[0.5px] border-primary-300 bg-neutral-25 px-3 py-4 hover:border-primary-500"
          >
            <span className="truncate text-body-10 text-neutral-950" title={visit.facilityName}>
              {visit.facilityName}
            </span>
            <dl className="flex flex-col gap-2">
              {columns.map((column) => (
                <div key={column.key} className="flex items-start gap-1">
                  <dt className="shrink-0 text-body-12 text-neutral-500">{column.label}:</dt>
                  <dd className="min-w-0 truncate text-body-13 text-neutral-950">{column.value(visit)}</dd>
                </div>
              ))}
            </dl>
          </Link>
        </li>
      ))}
    </ul>
  );
}
