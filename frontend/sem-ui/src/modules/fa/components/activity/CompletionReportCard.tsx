import { translateOr, useTranslate } from "@/shared";
import { FileTextIcon } from "@/ui";
import type { ReportFile } from "../../hooks/use-activity-report";
import { CollapsibleCard } from "../CollapsibleCard";
import { FileLink } from "../FileLink";

interface CompletionReportCardProps {
  report: ReportFile;
  /** Files sent along with the report. */
  supporting: ReportFile[];
  facilityName: string;
}

/** The installation completion report, named after the facility, and its supporting documents. */
export function CompletionReportCard({ report, supporting, facilityName }: CompletionReportCardProps) {
  const { t } = useTranslate();
  return (
    <CollapsibleCard
      icon={FileTextIcon}
      title={translateOr(t, "QC_INSTALLATION_COMPLETION_REPORT_SUMMARY", "Installation Completion Report")}
    >
      <ul className="space-y-3">
        <li>
          <FileLink url={report.url} name={`${facilityName}.pdf`} size={report.size} />
        </li>
        {supporting.map((file) => (
          <li key={file.fileStoreId}>
            <FileLink url={file.url} name={file.name} size={file.size} />
          </li>
        ))}
      </ul>
    </CollapsibleCard>
  );
}
