import { useTranslate } from "@/shared";
import { Link } from "@tanstack/react-router";
import type { AmcConfigurationListItem } from "../../types/amc-plan";
import { pmAmcVisitsPath } from "../../utils/paths";
import { amcConfigurationColumns } from "./AmcConfigurationTable";

/**
 * Phone-width AMCs list: one tappable card per facility with the table's columns as "Label: value"
 * lines, in the plan lists' card style.
 */
export function AmcConfigurationCardList({ configurations }: Readonly<{ configurations: AmcConfigurationListItem[] }>) {
  const { t } = useTranslate();
  const columns = amcConfigurationColumns(t);

  return (
    <ul className="flex flex-col gap-4">
      {configurations.map((configuration) => (
        <li key={configuration.id}>
          <Link
            to={pmAmcVisitsPath(configuration.id)}
            className="flex flex-col gap-2 rounded-xl border-[0.5px] border-primary-300 bg-neutral-25 px-3 py-4 hover:border-primary-500"
          >
            <span className="truncate text-body-10 text-neutral-950" title={configuration.facilityName}>
              {configuration.facilityName}
            </span>
            <dl className="flex flex-col gap-2">
              {columns.map((column) => (
                <div key={column.key} className={column.isChip ? "flex items-center gap-2" : "flex items-start gap-1"}>
                  <dt className="shrink-0 text-body-12 text-neutral-500">{column.label}:</dt>
                  <dd className="min-w-0 truncate text-body-13 text-neutral-950">{column.value(configuration)}</dd>
                </div>
              ))}
            </dl>
          </Link>
        </li>
      ))}
    </ul>
  );
}
