import React from "react";

const COLOURS = {
  ACTIVE: { color: "#00703C", backgroundColor: "#E5F2EA" },
  SUSPENDED: { color: "#8A5300", backgroundColor: "#FFF4E5" },
  INACTIVE: { color: "#B91900", backgroundColor: "#FBEAE7" },
};

/** An organisation's status (MDMS Organisation.OrgStatus) as a status badge; "-" when it has none. */
const OrganizationStatusBadge = ({ t, status }) =>
  status ? (
    <span
      style={{
        display: "inline-block",
        borderRadius: "4px",
        padding: "4px 12px",
        fontSize: "13px",
        fontWeight: 500,
        lineHeight: "normal",
        ...(COLOURS[status] || { color: "#505A5F", backgroundColor: "#EEEEEE" }),
      }}
    >
      {t(`ORGANIZATION_STATUS_${status}`)}
    </span>
  ) : (
    "-"
  );

export default OrganizationStatusBadge;
