import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import type { FacilityListItem } from "../../types/facility-registry";
import { pmFacilityDetailsPath } from "../../utils/paths";
import { boundaryLabel } from "../../utils/project-labels";

type Translate = (key: string) => string;

interface FacilityColumn {
  key: string;
  label: string;
  value: (facility: FacilityListItem) => string;
}

function place(t: Translate, code: string) {
  return code ? boundaryLabel(t, code) : "-";
}

/** The facilities list's columns besides the facility's name, as installation-ui's. */
function facilityColumns(t: Translate): FacilityColumn[] {
  return [
    { key: "state", label: translateOr(t, "CS_STATE", "State"), value: (facility) => place(t, facility.state) },
    { key: "district", label: translateOr(t, "CS_DISTRICT", "District"), value: (facility) => place(t, facility.district) },
    { key: "block", label: translateOr(t, "CS_BLOCK", "Block"), value: (facility) => place(t, facility.block) },
    { key: "pocName", label: translateOr(t, "CS_POC_NAME", "PoC Name"), value: (facility) => facility.pocName },
  ];
}

// The plan tables' cells: one line each, so header and rows keep the design's 40px height.
const HEADER_CELL = "h-10 px-5 py-0 text-left text-body-13 whitespace-nowrap text-neutral-950";
const BODY_CELL = "px-5 py-0 align-middle whitespace-nowrap";
// Free text stops growing its column here and ends in "…", full text on hover.
const LONG_TEXT = "block max-w-60 truncate";

/** The facilities in the style guide's table, as the plan lists draw it; a row opens the facility. */
export function FacilityRegistryTable({ facilities }: Readonly<{ facilities: FacilityListItem[] }>) {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const columns = facilityColumns(t);

  return (
    <div className="overflow-x-auto rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={HEADER_CELL}>{translateOr(t, "CS_FACILITY_ID", "Facility ID")}</th>
            <th className={HEADER_CELL}>{translateOr(t, "CS_HEALTH_FACILITY", "Health Facility")}</th>
            {columns.map((column) => (
              <th key={column.key} className={HEADER_CELL}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {facilities.map((facility, index) => {
            const to = pmFacilityDetailsPath(facility.id);
            return (
              <tr
                key={facility.id || index}
                className={cn(
                  "h-10 cursor-pointer text-body-12 text-neutral-950 hover:bg-primary-100",
                  index % 2 === 0 && "bg-primary-50",
                )}
                onClick={() => {
                  navigate({ to }).catch(() => {});
                }}
              >
                <td className={BODY_CELL}>{facility.id || "-"}</td>
                <td className={BODY_CELL}>
                  <Link
                    to={to}
                    title={facility.facilityName}
                    className={cn(LONG_TEXT, "hover:text-primary-500 hover:underline")}
                    onClick={(event) => event.stopPropagation()}
                  >
                    {facility.facilityName}
                  </Link>
                </td>
                {columns.map((column) => {
                  const value = column.value(facility);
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

/** Phone-width facilities: one tappable card per facility with the table's columns as "Label: value" lines. */
export function FacilityRegistryCardList({ facilities }: Readonly<{ facilities: FacilityListItem[] }>) {
  const { t } = useTranslate();
  const columns = [
    { key: "id", label: translateOr(t, "CS_FACILITY_ID", "Facility ID"), value: (facility: FacilityListItem) => facility.id || "-" },
    ...facilityColumns(t),
  ];

  return (
    <ul className="flex flex-col gap-4">
      {facilities.map((facility, index) => (
        <li key={facility.id || index}>
          <Link
            to={pmFacilityDetailsPath(facility.id)}
            className="flex flex-col gap-2 rounded-xl border-[0.5px] border-primary-300 bg-neutral-25 px-3 py-4 hover:border-primary-500"
          >
            <span className="truncate text-body-10 text-neutral-950" title={facility.facilityName}>
              {facility.facilityName}
            </span>
            <dl className="flex flex-col gap-2">
              {columns.map((column) => (
                <div key={column.key} className="flex items-start gap-1">
                  <dt className="shrink-0 text-body-12 text-neutral-500">{column.label}:</dt>
                  <dd className="min-w-0 truncate text-body-13 text-neutral-950">{column.value(facility)}</dd>
                </div>
              ))}
            </dl>
          </Link>
        </li>
      ))}
    </ul>
  );
}
