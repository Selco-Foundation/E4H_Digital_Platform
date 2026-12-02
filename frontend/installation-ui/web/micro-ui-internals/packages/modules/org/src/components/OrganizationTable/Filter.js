import React, { useEffect, useMemo, useState } from "react";
import { TextInput } from "@egovernments/digit-ui-react-components";
import CustomDropdown from "../Custom/CustomDropdown";

/**
 * The organisation list's filters, as one row above the table: a name-or-code search and a
 * Status dropdown, with Clear All while either is set. Owns the UI selection and reports it with
 * the backend query through one onFilterChange call; the search is debounced.
 */
const Filter = ({ t, onFilterChange, projectQueryFilter }) => {
  const savedSearch = projectQueryFilter?.organizationSearch?.searchText || "";
  const savedStatus = projectQueryFilter?.organizationFilter?.orgStatus || "";

  const [searchText, setSearchText] = useState(savedSearch);
  const [orgStatus, setOrgStatus] = useState(savedStatus);

  useEffect(() => setSearchText(savedSearch), [savedSearch]);
  useEffect(() => setOrgStatus(savedStatus), [savedStatus]);

  const { data: statusCodes = [] } = Digit.Hooks.useCustomMDMS(
    Digit.ULBService.getCurrentTenantId(),
    "Organisation",
    [{ name: "OrgStatus" }],
    { select: (data) => (data?.Organisation?.OrgStatus || []).map((status) => status.code).filter(Boolean) }
  );

  // CustomDropdown shows names as given, so they are translated here, with the same keys as the
  // table's Status column.
  const statusOptions = useMemo(
    () => [
      { code: "", name: t("ORG_STATUS_ALL") },
      ...statusCodes.map((code) => ({ code, name: t(`ORGANIZATION_STATUS_${code}`) })),
    ],
    [statusCodes, t]
  );
  const selectedStatus = statusOptions.find((option) => option.code === orgStatus) || statusOptions[0];

  useEffect(() => {
    const id = setTimeout(() => {
      const trimmed = (searchText || "").trim();
      onFilterChange({
        organizationSearch: { searchText: searchText || "" },
        organizationSearchQuery: trimmed ? { searchText: trimmed } : {},
        organizationFilter: { orgStatus },
        organizationFilterQuery: orgStatus ? { orgStatus } : {},
      });
    }, 350);

    return () => clearTimeout(id);
  }, [searchText, orgStatus]);

  const isFiltered = !!searchText.trim() || !!orgStatus;

  return (
    // Top-aligned: the dropdown's wrapper carries a bottom margin the text input doesn't. Both
    // controls cap at 540px themselves, so the columns are sized to sit side by side.
    <div style={{ display: "flex", gap: "24px", alignItems: "flex-start", flexWrap: "wrap" }}>
      <div style={{ flex: "0 1 480px", minWidth: "240px" }}>
        <div className="filter-label">{t("ORG_SEARCH_NAME_OR_CODE")}</div>
        <TextInput
          value={searchText}
          onChange={(e) => setSearchText((e && e.target && e.target.value) || "")}
          placeholder={t("ORG_SEARCH_NAME_OR_CODE_PLACEHOLDER")}
        />
      </div>
      <div style={{ flex: "0 1 280px", minWidth: "200px" }}>
        <div className="filter-label">{t("ORGANIZATION_STATUS")}</div>
        <CustomDropdown
          t={t}
          option={statusOptions}
          optionKey={"name"}
          selected={selectedStatus}
          select={(option) => setOrgStatus(option?.code || "")}
        />
      </div>
      {isFiltered && (
        <button
          type="button"
          onClick={() => {
            setSearchText("");
            setOrgStatus("");
          }}
          style={{
            background: "none",
            border: "none",
            color: "#C84C0E",
            fontWeight: 700,
            fontSize: "16px",
            cursor: "pointer",
            padding: "8px 0",
            marginTop: "24px",
            whiteSpace: "nowrap",
          }}
        >
          {t("ES_COMMON_CLEAR_ALL")}
        </button>
      )}
    </div>
  );
};

export default Filter;
