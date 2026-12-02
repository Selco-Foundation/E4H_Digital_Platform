import React, { useEffect, useRef, useState } from "react";
import { Loader, Table } from "@egovernments/digit-ui-react-components";
import { useHistory, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

import Filter from "./Filter";
import OrganizationAdminActions from "./OrganizationAdminActions";
import useOrganizations from "../../hooks/useOrganization";

const pickSearchText = (obj) => {
  if (!obj) return undefined;
  if (typeof obj.searchText === "string") return obj.searchText; // "" = explicit clear, keep it
  if (typeof obj.name === "string") return obj.name;             // URLs saved before searchText
  return undefined;
};
const normalizeOrgFilter = (raw) => {
  const r = raw || {};
  let searchText = pickSearchText(r.organizationSearch);
  if (searchText === undefined) searchText = pickSearchText(r.organizationSearchQuery);
  if (searchText === undefined) searchText = "";
  const trimmed = searchText.trim();
  // A filter saved in the URL before the Status filter existed has no organizationFilter.
  const orgStatus = (r.organizationFilter && typeof r.organizationFilter.orgStatus === "string" && r.organizationFilter.orgStatus) || "";

  return {
    organizationSearch: { searchText },
    organizationSearchQuery: trimmed ? { searchText: trimmed } : {},
    organizationFilter: { orgStatus },
    organizationFilterQuery: orgStatus ? { orgStatus } : {},
  };
};

const STATUS_BADGE_COLOURS = {
  ACTIVE: { color: "#00703C", backgroundColor: "#E5F2EA" },
  SUSPENDED: { color: "#8A5300", backgroundColor: "#FFF4E5" },
  INACTIVE: { color: "#B91900", backgroundColor: "#FBEAE7" },
};

const OrganizationTableBase = ({ orgType }) => {
  const { t } = useTranslation();
  const history = useHistory();
  const location = useLocation();

  const queryParams = new URLSearchParams(window.location.search);
  const [fetchedData, setFetchedData] = useState([]);

  const [projectQueryFilter, setProjectQueryFilter] = useState(() => {
    try {
      const filterParam = queryParams.get("filter");
      const parsed = filterParam ? JSON.parse(filterParam) : null;
      return normalizeOrgFilter(parsed);
    } catch (error) {
      return normalizeOrgFilter(null);
    }
  });

  const prevSearchParamsRef = useRef(JSON.stringify(projectQueryFilter));
  const [pageSize, setPageSize] = useState(queryParams.get("pageSize") || 10);
  const [pageOffset, setPageOffset] = useState(queryParams.get("pageOffset") || 0);
  const prevPageSizeRef = useRef(pageSize);

  useEffect(() => {
    const encodedFilter = encodeURIComponent(JSON.stringify(projectQueryFilter));
    history.replace({
      pathname: location.pathname,
      search: `filter=${encodedFilter}&pageSize=${pageSize}&pageOffset=${pageOffset}`,
    });
  }, [projectQueryFilter, pageSize, pageOffset]);

  useEffect(() => {
    const prevSearchParams = prevSearchParamsRef.current;
    const currentSearchParams = JSON.stringify(projectQueryFilter);

    if (prevSearchParams !== currentSearchParams || prevPageSizeRef.current !== pageSize) {
      setPageOffset(0);
      prevSearchParamsRef.current = currentSearchParams;
      prevPageSizeRef.current = pageSize;
    }
  }, [projectQueryFilter, pageSize]);

  const { isLoading, isError, error, data: orgData } = useOrganizations(
    projectQueryFilter,
    Number(pageSize),
    Number(pageOffset),
    orgType
  );

  useEffect(() => {
    if (orgData && orgData.organizations) setFetchedData(orgData.organizations || []);
  }, [orgData]);

  const handleFilterChange = (filters) => {
    setProjectQueryFilter(normalizeOrgFilter(filters));
  };

  const onPageSizeChange = (e) => {
    setPageSize(parseInt(e.target.value));
    setPageOffset(0);
  };

  const onNextPage = () => setPageOffset(Number(pageOffset) + Number(pageSize));
  const onPrevPage = () => setPageOffset(Math.max(0, Number(pageOffset) - Number(pageSize)));

  const GetCell = (value) => (
    <span className="cell-text" style={{ color: "#000000" }}>
      {value}
    </span>
  );

  const StatusBadge = ({ status }) =>
    status ? (
      <span
        style={{
          display: "inline-block",
          borderRadius: "4px",
          padding: "4px 12px",
          fontSize: "13px",
          fontWeight: 500,
          ...(STATUS_BADGE_COLOURS[status] || { color: "#505A5F", backgroundColor: "#EEEEEE" }),
        }}
      >
        {t(`ORGANIZATION_STATUS_${status}`)}
      </span>
    ) : (
      GetCell("-")
    );

  // The name is in the action colour: a row opens the organisation's details.
  const columns = [
    {
      Header: t("ORG_NAME"),
      Cell: ({ row }) => (
        <span className="cell-text" style={{ color: "#C84C0E", fontWeight: 500 }}>
          {row.original.name || "-"}
        </span>
      ),
    },
    { Header: t("ORG_CODE"), Cell: ({ row }) => GetCell(row.original.code || "-") },
    // Only vendors have a sub-type; platform organisations carry none.
    ...(orgType === "VENDOR"
      ? [
          {
            Header: t("ORGANIZATION_SUB_TYPE"),
            Cell: ({ row }) => GetCell(row.original.orgSubType ? t(`ORGANIZATION_SUB_TYPE_${row.original.orgSubType}`) : "-"),
          },
        ]
      : []),
    { Header: t("ORGANIZATION_POC_NAME"), Cell: ({ row }) => GetCell(row.original.pocName || "-") },
    { Header: t("ORGANIZATION_POC_PHONE"), Cell: ({ row }) => GetCell(row.original.pocPhone || "-") },
    { Header: t("ORGANIZATION_POC_EMAIL"), Cell: ({ row }) => GetCell(row.original.pocEmail || "-") },
    { Header: t("ORGANIZATION_STATUS"), Cell: ({ row }) => <StatusBadge status={row.original.orgStatus} /> },
  ];

  const renderOrganizations = () => {
    if (isLoading) return <Loader />;

    if (isError) {
      const msg =
        (error &&
          (error.message ||
            (error.response &&
              error.response.data &&
              error.response.data.Errors &&
              error.response.data.Errors[0] &&
              error.response.data.Errors[0].message))) ||
        "Unknown error";

      return (
        <div style={{ padding: "20px" }}>
          <div style={{ fontSize: "18px", fontWeight: "bold", marginBottom: "8px" }}>
            {t("ORG_FETCH_FAILED")}
          </div>
          <div style={{ color: "#B91900" }}>{msg}</div>
        </div>
      );
    }

    if (!fetchedData || fetchedData.length === 0) {
      return (
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "200px" }}>
          <div style={{ fontSize: "20px", fontWeight: "bold" }}>
            {t("CS_NO_ORGANIZATIONS_FOUND")}
          </div>
        </div>
      );
    }

    return (
      <div style={{ width: "100%" }}>
        <div className={"admin-org-table-wrapper"} style={{ overflow: "auto" }}>
          <Table
            t={t}
            data={fetchedData}
            columns={columns}
            customTableWrapperClassName={"admin-org-table"}
            getCellProps={() => ({
              style: { maxWidth: "100%", padding: "17.24px 18px", fontSize: "15px", cursor: "pointer" },
            })}
            onNextPage={onNextPage}
            onPrevPage={onPrevPage}
            currentPage={Math.floor(Number(pageOffset) / Number(pageSize))}
            totalRecords={(orgData && orgData.total) || 0}
            onPageSizeChange={onPageSizeChange}
            pageSizeLimit={pageSize}
            onClickRow={(row) => {
              const id = row && row.original && row.original.id ? String(row.original.id) : "";
              history.push(`/${window.contextPath}/employee/org/organizations/${encodeURIComponent(id)}/details`);
            }}
          />
        </div>
      </div>
    );
  };

  return (
    <div style={{ marginTop: "20px", padding: "0px 10px", overflow: "auto" }}>
      <div
        style={{
          padding: "20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <h1
          style={{
            fontSize: "40px",
            fontWeight: "bold",
            fontFamily: "Roboto Condensed",
            margin: 0,
            color: "#0B0C0C",
            flex: 1,
          }}
        >
          {orgType === "PLATFORM" ? t("ORG_PLATFORM_ORGANIZATIONS") : t("ORG_VENDOR_ORGANIZATIONS")}
        </h1>

        <div style={{ flexShrink: 0 }}>
          <OrganizationAdminActions orgType={orgType} />
        </div>
      </div>

      <div style={{ backgroundColor: "white", padding: "20px", display: "flex", flexDirection: "column", gap: "20px" }}>
        <Filter t={t} projectQueryFilter={projectQueryFilter} onFilterChange={handleFilterChange} />
        {renderOrganizations()}
      </div>
    </div>
  );
};

export default OrganizationTableBase;