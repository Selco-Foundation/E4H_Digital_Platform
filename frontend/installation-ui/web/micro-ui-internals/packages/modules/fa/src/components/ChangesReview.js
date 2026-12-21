import React from "react";
import { Button } from "@egovernments/digit-ui-react-components";

/**
 * The review step of an edit dialog, for a change with consequences beyond the form: what is
 * changing (`children`), the warnings that apply, then Back and Confirm. It replaces the form in
 * the same dialog instead of opening a second one, and Back returns to the form with its input.
 */
const ChangesReview = ({ t, description, warnings = [], onConfirm, onBack, confirmLabel, style = {}, children }) => (
  <div style={{ maxHeight: "70vh", overflow: "auto", ...style }}>
    {description && <p style={{ margin: "0 0 16px", fontSize: "16px", color: "#505A5F" }}>{t(description)}</p>}
    {children}
    {warnings.length > 0 && (
      <div
        style={{
          margin: "16px 0 0",
          padding: "12px 16px",
          backgroundColor: "#FFF4E5",
          borderLeft: "4px solid #F19C3B",
          fontSize: "15px",
          color: "#0B0C0C",
        }}
      >
        {warnings.map((warning, index) => (
          <p key={index} style={{ margin: index ? "8px 0 0" : 0 }}>
            {warning}
          </p>
        ))}
      </div>
    )}
    <div style={{ display: "flex", justifyContent: "flex-end", gap: "16px", marginTop: "24px" }}>
      <Button variation={"secondary"} label={t("CORE_COMMON_BACK")} onButtonClick={onBack} />
      <Button variation={"primary"} label={t(confirmLabel || "CORE_COMMON_CONFIRM")} onButtonClick={onConfirm} />
    </div>
  </div>
);

export default ChangesReview;
