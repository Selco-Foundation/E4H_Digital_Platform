import React, {useEffect, useMemo, useRef, useState} from "react";
import { FormComposerV2, Loader, Toast } from "@egovernments/digit-ui-react-components";
import { PASSWORD_ROW_STYLE } from "../FormComposer/PasswordInput";
import { CONFIRM_PASSWORD_FIELD, PASSWORD_FIELD, getPasswordPairError } from "../../utilities/orgUserPassword";
import { getOrgUserPasswordLabel } from "../OrganizationDetails/OrganizationUserTable/orgUserPasswordLabels";

const OrganizationForm = ({ t, onSubmit, orgType, createdOrganization, formToast, setFormToast, canChangeStatus = true }) => {

  const tenantId = Digit.ULBService.getCurrentTenantId();
  const [defaultValues, setDefaultValues] = useState({});
  const [mobileView, setMobileView] = useState(window.innerWidth <= 640);
  const formAccessors = useRef(null);
  const formContainerRef = useRef(null);

  useEffect(()=>{
    const root = formContainerRef.current;
    if(!root) return;
    root.querySelectorAll('input[name="orgPocPassword"], input[name="orgPocConfirmPassword"]')
        .forEach((input) => input.setAttribute("autocomplete", "new-password"));
    const username = root.querySelector('input[name="orgPocUsername"]');
    if (username) username.setAttribute("autocomplete", "off");
  });

  useEffect(() => {
    const handleResize = () => setMobileView(window.innerWidth <= 640);
    window.addEventListener("resize", handleResize);

    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // The PoC password pair follows the org user form's rules and wording (utilities/orgUserPassword.js).
  // Each field reports only the error that belongs to it, so a message never shows under the wrong box.
  const pocPasswordPairError = (field, password, confirmPassword) => {
    const error = getPasswordPairError(password, confirmPassword);
    return error && error.field === field ? getOrgUserPasswordLabel(t, error.key) : true;
  };
  const currentValue = (name) => formAccessors.current?.getValues(name);
  const validatePocPassword = (value) => pocPasswordPairError(PASSWORD_FIELD, value, currentValue("orgPocConfirmPassword"));
  const validatePocConfirmPassword = (value) => pocPasswordPairError(CONFIRM_PASSWORD_FIELD, currentValue("orgPocPassword"), value);

  const handleSubmit = (data) => {
    // The fields report errors as they are left; checked again so a bad pair is never sent.
    const passwordError = getPasswordPairError(data.orgPocPassword, data.orgPocConfirmPassword);
    if (passwordError) {
      setFormToast({ key: "error", label: getOrgUserPasswordLabel(t, passwordError.key) });
      return;
    }
    onSubmit({ ...defaultValues, ...data });
  };

  const { data: mdmsResponse, isLoading: mdmsLoading } = Digit.Hooks.useCustomMDMS(
    tenantId,
    "Organisation",
    [
      {
        name: "OrgSubType",
      },
      {
        name: "OrgStatus",
      },
    ],
    {
      select: (data) => data,
      enabled: !!tenantId,
    }
  );

  const organizationSubTypes = (mdmsResponse?.Organisation?.OrgSubType || []).filter((orgSubType) => orgSubType.orgType === orgType);
  const organizationStatuses = mdmsResponse?.Organisation?.OrgStatus || [];

  useEffect(() => {
    if (createdOrganization?.id) {
      setDefaultValues({
        orgName: createdOrganization.name,
        orgCode: createdOrganization.code,
        orgStatus: organizationStatuses.find((organizationStatus) => organizationStatus.code === createdOrganization.orgStatus),
        orgPocName: createdOrganization.orgPocName,
        orgPocPhone: createdOrganization.orgPocPhone,
        orgPocEmail: createdOrganization.orgPocEmail,
        orgPocUsername: createdOrganization.orgPocUsername,
      })
    } else {
      setDefaultValues({
        ...(orgType === "VENDOR"
          ? { orgSubType: organizationSubTypes.find((organizationSubType) => organizationSubType.code === "INSTALLATION_VENDOR") }
          : {}),
        orgStatus: organizationStatuses.find((organizationStatus) => organizationStatus.code === "ACTIVE"),
      })
    }
  }, [mdmsResponse]);

  const formConfig = useMemo(
    () => [
      {
        key: "ORG_CREATE",
        body: [
          {
            inline: true,
            label: "ORG_NAME",
            isMandatory: true,
            key: "orgName",
            type: "text",
            populators: {
              name: "orgName",
              error: t("CORE_COMMON_REQUIRED"),
            },
          },
          // Never shown. Create sends the vendor default from here; edit keeps the organisation's own type and sub type.
          {
            inline: true,
            label: "ORG_SUB_TYPE",
            key: "orgSubType",
            type: "dropdown",
            populators: {
              name: "orgSubType",
              hideInForm: true,
              options: organizationSubTypes,
              optionsKey: "name",
              error: t("CORE_COMMON_REQUIRED"),
            },
          },
          {
            inline: true,
            label: "ORG_STATUS",
            isMandatory: true,
            disable: !createdOrganization?.id || !canChangeStatus,
            key: "orgStatus",
            type: "dropdown",
            populators: {
              name: "orgStatus",
              hideInForm: !createdOrganization?.id,
              options: organizationStatuses,
              optionsKey: "name",
              error: t("CORE_COMMON_REQUIRED"),
            },
          },
          {
            inline: true,
            label: "ORG_POC_NAME",
            key: "orgPocName",
            type: "text",
            isMandatory: true,
            populators: {
              name: "orgPocName",
              error: t("CORE_COMMON_REQUIRED"),
            },
          },
          {
            inline: true,
            label: "ORG_POC_PHONE",
            key: "orgPocPhone",
            type: "text",
            isMandatory: true,
            populators: {
              name: "orgPocPhone",
              validation: { minlength: 10, maxlength: 10, pattern: { value: /^[0-9]\d{9}$/, message: "Enter a valid mobile number" } },
              error: t("CORE_COMMON_REQUIRED"),
            },
          },
          {
            inline: true,
            label: "ORG_POC_EMAIL",
            key: "orgPocEmail",
            type: "text",
            isMandatory: true,
            populators: {
              name: "orgPocEmail",
              validation: { pattern: { value: Digit.Utils.getPattern("Email"), message: t("CS_PROFILE_EMAIL_ERRORMSG") } },
              error: t("CORE_COMMON_REQUIRED"),
            },
          },
          {
            inline: true,
            label: "ORG_POC_USERNAME",
            key: "orgPocUsername",
            type: "text",
            isMandatory: true,
            populators: {
              name: "orgPocUsername",
              error: t("CORE_COMMON_REQUIRED"),
            },
          },
          {
            inline: true,
            label: "ORG_POC_PASSWORD",
            key: "orgPocPassword",
            type: "component",
            component: "ORGPasswordInput",
            customProps: {
              name: "orgPocPassword",
              // The user form's hints: a blank PoC password is derived and emailed exactly as a user's is.
              hint: `${getOrgUserPasswordLabel(t, createdOrganization?.id ? "ORG_USER_PWD_HINT_EDIT" : "ORG_USER_PWD_HINT_CREATE")} ${getOrgUserPasswordLabel(t, "ORG_USER_PWD_RULES")}`,
              validate: validatePocPassword,
            },
            isMandatory: false,
            populators: {
              name: "orgPocPassword",
              customStyle: PASSWORD_ROW_STYLE,
            },
          },
          {
            inline: true,
            label: "ORG_POC_CONFIRM_PASSWORD",
            key: "orgPocConfirmPassword",
            type: "component",
            component: "ORGPasswordInput",
            customProps: { name: "orgPocConfirmPassword", validate: validatePocConfirmPassword },
            isMandatory: false,
            populators: {
              name: "orgPocConfirmPassword",
              customStyle: PASSWORD_ROW_STYLE,
            },
          },
        ],
      },
    ],
    [t, orgType, createdOrganization, mdmsResponse, canChangeStatus]
  );

  if (mdmsLoading) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "200px",
        }}
      >
        <Loader />
      </div>
    );
  }

  return (
    <div
      ref={formContainerRef}
      style={{
        position: "relative",
        padding: "15px 15px 30px",
        maxHeight: "70vh",
        overflow: "auto",
      }}
    >
      <FormComposerV2
        key={JSON.stringify(defaultValues)}
        heading={""}
        label={t("CORE_COMMON_SAVE")}
        config={formConfig}
        defaultValues={defaultValues}
        submitInForm={false}
        onSubmit={handleSubmit}
        getFormAccessors={(accessors) =>(formAccessors.current = accessors)}
        actionClassName={"reverse-actionbar-absolute"}
        cardStyle={{ boxShadow: "none" }}
      />
      {formToast && (
        <Toast
          error={formToast.key === "error"}
          warning={formToast.key === "warning"}
          style={{
            zIndex: 100000000,
            ...(formToast.key === "error" ? { backgroundColor: "#B91900" } : {}),
            ...(mobileView ? { bottom: "120px" } : {}),
          }}
          label={formToast.label}
          isDleteBtn={true}
          onClose={() => setFormToast(null)}
        />
      )}
    </div>
  );
};

export default OrganizationForm;
