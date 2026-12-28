import React from "react";
import { RectificationCardBadge, getRectificationCardStyle } from "../Custom/RectificationBadge";

const InfoCard = ({ t, facilityDetails }) => {

  if (!facilityDetails) return <div></div>;

  const InfoCardItem = (infoName, infoValue) => (
    <div style={{display: "flex", alignItems: "center", marginTop: "15px"}}>
      <div style={{width: "30%"}}><strong>{infoName}</strong></div>
      <span>{infoValue}</span>
    </div>
  )

  return (
    <div style={{
      marginTop: "15px",
      width: "95%",
      padding: "20px",
      background: "white",
      borderRadius: "4px",
      boxShadow: "0px 0px 4px rgba(0, 0, 0, 0.25)",
      border: "1px solid #eee",
      minWidth: "900px",
      ...getRectificationCardStyle(facilityDetails.isRectificationSite),
    }}>
      <RectificationCardBadge show={facilityDetails.isRectificationSite} />
      {InfoCardItem(t("INSTALLATION_PLAN_NAME"), facilityDetails.fieldPlanName || "-")}
      {InfoCardItem(t("CS_DISTRICT"), facilityDetails.district ? t(`Boundary_${facilityDetails.district}`) : "-")}
      {InfoCardItem(t("CS_BLOCK"), facilityDetails.block ? t(`Boundary_${facilityDetails.block}`) : "-")}
      {InfoCardItem(t("CS_HEALTH_FACILITY_TYPE"), facilityDetails.facilityType ? t(facilityDetails.facilityType) : "-")}
      {InfoCardItem(t("CS_STATUS"), facilityDetails.status ? t(`CS_${facilityDetails.status}`) : "-")}
      {InfoCardItem(t("PM_SYSTEM_TYPE"), facilityDetails.systemType ? t(facilityDetails.systemType) : "-")}
      {InfoCardItem(t("PM_SOLUTION_DESIGN_TYPE"), facilityDetails.solarSolutionDesignType ? t(facilityDetails.solarSolutionDesignType) : "-")}
      {InfoCardItem(t("PM_SYSTEM_CAPACITY"), facilityDetails.totalSystemCapacity ? `${t(facilityDetails.totalSystemCapacity)} kWp` : "-")}
    </div>
  );
}

export default InfoCard;
