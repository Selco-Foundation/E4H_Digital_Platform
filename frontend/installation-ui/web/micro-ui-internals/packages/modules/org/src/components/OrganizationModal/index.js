import React from "react";
import { PopUp, Button } from "@egovernments/digit-ui-react-components";
import OrganizationForm from "./OrganizationForm";

const OrganizationModal = ({ t, heading, onClose, onSubmit, formToast, setFormToast, createdOrganization, orgType, canChangeStatus }) => {
  return (
    <PopUp>
      <div
        style={{
          backgroundColor: "white",
          position: "fixed",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: "700px",
          maxWidth: "95%",
          borderRadius: "5px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "20px 30px 0px",
          }}
        >
          <div
            style={{
              fontFamily: "Roboto",
              fontWeight: 700,
              fontSize: "24px",
              color: "#0B0C0C",
            }}
          >
            {heading || t("ADD_ORGANIZATION")}
          </div>

          <Button
            variation="secondary"
            label={t("CORE_COMMON_CLOSE")}
            onButtonClick={onClose}
            style={{
              backgroundColor: "white",
              border: "1px solid #d35400",
              color: "#d35400",
              padding: "8px 20px",
              cursor: "pointer",
              fontWeight: "bold",
              fontSize: "16px",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              gap: "5px",
              height: "40px",
              minWidth: "120px",
            }}
          />
        </div>
        <OrganizationForm t={t} onSubmit={onSubmit} orgType={orgType} formToast={formToast} setFormToast={setFormToast} createdOrganization={createdOrganization} canChangeStatus={canChangeStatus} />
      </div>
    </PopUp>
  );
};

export default OrganizationModal;