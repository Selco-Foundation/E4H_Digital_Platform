import { RecordList, type RecordColumn } from "@/ui";
import { translateOr, useTranslate } from "@/shared";
import type { Organisation } from "../../types/organisation";
import { orgDetailPath } from "../../utils/paths";
import { OrgStatusBadge } from "../OrgStatusBadge";

/** The organisation list. A row, or a card on phones, opens the organisation. */
export function OrganisationTable({ organisations }: { organisations: Organisation[] }) {
  const { t } = useTranslate();

  const columns: RecordColumn<Organisation>[] = [
    { key: "name", header: translateOr(t, "ORG_NAME", "Organisation Name"), width: "21%", text: (row) => row.name },
    { key: "code", header: translateOr(t, "ORG_CODE", "Organisation Code"), width: "17%", text: (row) => row.code },
    {
      key: "status",
      header: translateOr(t, "ORGANIZATION_STATUS", "Status"),
      width: "13%",
      render: (row) => <OrgStatusBadge status={row.status} />,
    },
    { key: "pocName", header: translateOr(t, "ORGANIZATION_POC_NAME", "PoC Name"), width: "15%", text: (row) => row.pocName },
    {
      key: "pocPhone",
      header: translateOr(t, "ORGANIZATION_POC_PHONE", "PoC Contact"),
      width: "14%",
      text: (row) => row.pocPhone,
    },
    {
      key: "pocEmail",
      header: translateOr(t, "ORGANIZATION_POC_EMAIL", "PoC Email"),
      width: "20%",
      text: (row) => row.pocEmail,
    },
  ];

  return (
    <RecordList
      rows={organisations}
      columns={columns}
      rowKey={(row) => row.id}
      rowPath={(row) => orgDetailPath(row.id)}
      cardBadgeKey="status"
    />
  );
}
