import React, {useCallback, useEffect, useState} from 'react';
import { Loader, Button, Toast } from "@egovernments/digit-ui-react-components";
import useOrganizationDetails from "../../hooks/useOrganizationDetails";
import {useTranslation} from "react-i18next";
import OrganizationUserTable from "../../components/OrganizationDetails/OrganizationUserTable";
import {populateWorkingOrganization} from "../../redux/actions";
import {useDispatch} from "react-redux";
import OrganizationModal from "../../components/OrganizationModal";
import {useQueryClient} from "react-query";
import {OrganizationService} from "../../services/Organization";
import CommonUtils from "../../utilities/CommonUtils";
import OrganizationStatusBadge from "../../components/OrganizationStatusBadge";
import Section from "../../components/OrganizationDetails/Section";
import { isPlatformAdmin } from "../../utilities/orgAdminRoles";
import { getOrgUserErrorMessage } from "../../utilities/orgUserPassword";

const OrganizationDetails = () => {

  const { t } = useTranslation();
  const url = window.location.href;
  const organizationId = url.split("organizations/")[1].split("/")[0];
  const dispatch = useDispatch();
  const [toast, setToast] = useState(null);
  const [formToast, setFormToast] =  useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [mobileView, setMobileView] = useState(window.innerWidth <= 640);
  const [blockUI, setBlockUI] = useState(null);
  const queryClient = useQueryClient();

  const { isLoading: organizationDataLoading, data: organizationData } = useOrganizationDetails({ id: organizationId });

  useEffect(() => {
    if (toast) {
      setTimeout(() => {
        setToast(null);
      }, 2500);
    }
  }, [toast]);

  useEffect(() => {
    if (formToast) {
      setTimeout(() => {
        setFormToast(null);
      }, 2500);
    }
  }, [formToast]);

  useEffect(() => {
    const handleResize = () => setMobileView(window.innerWidth <= 640);
    window.addEventListener("resize", handleResize);

    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (organizationData) {
      dispatch(populateWorkingOrganization(organizationData));
    }
  }, [organizationData]);

  const InfoItem = ({ title, value }) => (
    <div style={{ display: "grid", gridTemplateColumns: "160px minmax(0, 1fr)", gap: "15px" }}>
      <div style={{ fontWeight: "bold" }}>{title}</div>
      <div style={{ overflowWrap: "anywhere" }}>{value || t("CORE_COMMON_NOT_APPLICABLE")}</div>
    </div>
  );

  const cardStyle = { backgroundColor: "white", padding: "20px" };

  // Only a platform admin changes an organisation's status; the API refuses it from ORG_ADMIN and VENDOR_ADMIN.
  const canChangeStatus = isPlatformAdmin(Digit.UserService.getUser()?.info?.roles);

  const handleOrganizationEdit = useCallback(async (formData) => {
    try {
      setBlockUI(true);
      setFormToast(null);

      const payload = {
        organisations: [
          {
            ...organizationData,
            name: formData.orgName,
            orgStatus: canChangeStatus ? formData.orgStatus?.code : organizationData?.orgStatus,
            orgPocName: formData.orgPocName,
            orgPocPhone: formData.orgPocPhone,
            orgPocEmail: formData.orgPocEmail,
            orgPocUsername: formData.orgPocUsername,
              ...(formData.orgPocPassword ? {orgPocPassword : formData.orgPocPassword} : {}),
            isActive: true,
            orgAddress: [],
          },
        ],
      };

      await OrganizationService.updateOrganization(payload);
      await queryClient.invalidateQueries(["ORGANIZATIONS"]);
      await queryClient.invalidateQueries(["ORGANISATION_DETAILS"]);

      setBlockUI(false);
      setShowEditModal(false);
      setToast({ key: "success", label: t("ORG_UPDATE_SUCCESS") });

    } catch (e) {
      setBlockUI(false);
      setFormToast({
        key: "error",
        label: getOrgUserErrorMessage(t, e) || CommonUtils.getApiErrorMessage(e) || t("ORG_UPDATE_FAILED"),
      });
    }
  }, [t, organizationData, canChangeStatus])

  if (organizationDataLoading) {
    return <Loader />;
  }

  return (
    <div style={{ marginTop: "20px", padding: "0px 10px", display: "flex", flexDirection: "column", gap: "16px" }}>
      {blockUI && (
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            height: "100%",
            width: "100%",
            zIndex: 10000005,
            backgroundColor: "gray",
            opacity: 0.5,
            position: "fixed",
            top: 0,
            left: 0,
          }}
        >
          <Loader />
        </div>
      )}
      {/* The organisation's name heads the page; code, type and status sit under it. */}
      <div style={cardStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", marginBottom: "24px" }}>
          <div style={{ minWidth: 0 }}>
            <h1
              style={{
                fontSize: "40px",
                fontWeight: "bold",
                fontFamily: "Roboto Condensed",
                margin: "0 0 8px",
                color: "#0B0C0C",
                overflowWrap: "anywhere",
              }}
            >
              {organizationData?.name || organizationData?.applicationNumber}
            </h1>
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px 12px", color: "#505A5F", fontSize: "16px" }}>
              <span>
                {[
                  organizationData?.code,
                  organizationData?.orgType && t(`ORGANIZATION_TYPE_${organizationData.orgType}`),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <OrganizationStatusBadge t={t} status={organizationData?.orgStatus} />
            </div>
          </div>
          <Button
            variation="secondary"
            label={t("CORE_COMMON_EDIT")}
            onButtonClick={() => setShowEditModal(true)}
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
              flexShrink: 0,
            }}
          />
        </div>
        {/* The PoC's fields under one heading, labelled like the users table's columns. */}
        <Section title={t("ORG_POC_SECTION")}>
          <div style={{ display: "grid", gridTemplateColumns: mobileView ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))", gap: "12px 40px" }}>
            <InfoItem title={t("ORG_USER_NAME")} value={organizationData?.orgPocName} />
            <InfoItem title={t("ORG_USER_USERNAME")} value={organizationData?.orgPocUsername} />
            <InfoItem title={t("ORG_USER_CONTACT")} value={organizationData?.orgPocPhone} />
            <InfoItem title={t("ORG_USER_EMAIL")} value={organizationData?.orgPocEmail} />
          </div>
        </Section>
      </div>
      <div style={cardStyle}>
        <OrganizationUserTable
          t={t}
          organizationId={organizationId}
          organizationType={organizationData?.orgType}
          organizationSubType={organizationData?.orgSubType}
          orgStatus={organizationData?.orgStatus}
        />
      </div>
      {showEditModal && (
        <OrganizationModal
          t={t}
          onSubmit={handleOrganizationEdit}
          heading={t("EDIT_ORGANIZATION")}
          onClose={() => setShowEditModal(false)}
          createdOrganization={organizationData}
          orgType={organizationData?.orgType}
          canChangeStatus={canChangeStatus}
          formToast={formToast}
          setFormToast={setFormToast}
        />
      )}
      {toast && (
        <Toast
          error={toast.key === "error"}
          warning={toast.key === "warning"}
          style={{
            zIndex: 100000000,
            ...(toast.key === "error" ? { backgroundColor: "#B91900" } : {}),
            ...(mobileView ? { bottom: "120px" } : {}),
          }}
          label={toast.label}
          isDleteBtn={true}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
};

export default OrganizationDetails;