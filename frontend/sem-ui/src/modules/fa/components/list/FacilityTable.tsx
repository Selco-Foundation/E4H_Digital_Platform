import { translateOr, useTranslate } from "@/shared";
import { RecordList, type RecordColumn } from "@/ui";
import { masterName, useFacilityMasters } from "../../hooks/use-facility-masters";
import { boundaryName, type FacilityRow } from "../../utils/facility-list";
import { facilityPath } from "../../utils/paths";

export function FacilityTable({ facilities }: { facilities: FacilityRow[] }) {
  const { t } = useTranslate();
  const { data: masters } = useFacilityMasters();
  const place = (code: string | undefined) => code && boundaryName(t, code);

  const columns: RecordColumn<FacilityRow>[] = [
    {
      key: "name",
      header: translateOr(t, "CS_HEALTH_FACILITY", "Facility"),
      width: "25%",
      text: (row) => row.name,
    },
    { key: "state", header: translateOr(t, "CS_STATE", "State"), width: "14%", text: (row) => place(row.state) },
    {
      key: "district",
      header: translateOr(t, "CS_DISTRICT", "District"),
      width: "15%",
      text: (row) => place(row.district),
    },
    { key: "block", header: translateOr(t, "CS_BLOCK", "Block"), width: "15%", text: (row) => place(row.block) },
    {
      key: "category",
      header: translateOr(t, "FACILITY_CATEGORY", "Facility Category"),
      width: "15%",
      text: (row) => masterName(masters?.categories, row.category),
    },
    {
      key: "type",
      header: translateOr(t, "FACILITY_TYPE", "Facility Type"),
      width: "16%",
      text: (row) => masterName(masters?.types, row.type),
    },
  ];

  return (
    <RecordList rows={facilities} columns={columns} rowKey={(row) => row.id} rowPath={(row) => facilityPath(row.id)} />
  );
}
