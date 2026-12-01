import React, {useEffect, useState} from 'react';
import { Loader, Table, Toast, TextInput, RemoveableTag } from "@egovernments/digit-ui-react-components";
import CustomDropdown from "../../Custom/CustomDropdown";
import useOrganizationUser from "../../../hooks/useOrganizationUser";
import OrganizationUserAdminActions from "./OrganizationUserAdminActions";
import CustomEditIcon from "../../Custom/CustomEditIcon";
import CustomDustbinIcon from "../../Custom/CustomDustbinIcon";
import ConfirmationAlert from "./ConfirmationAlert";
import {useQueryClient} from "react-query";
import UserModal from "./UserModal";
import {VendorService} from "../../../services/Vendor";
import CommonUtils from "../../../utilities/CommonUtils";

import CustomKeyIcon from "../../Custom/CustomKeyIcon";
import { getOrgUserPasswordLabel } from "./orgUserPasswordLabels";
import { canManageOrgUser, canResetOrgUserPassword } from "../../../utilities/orgAdminRoles";
import {
  PASSWORD_OUT_OF_SCOPE_CODE,
  getOrgUserErrorMessage,
  getPasswordPayload,
  getPasswordResultToast,
  hasOrgUserErrorCode,
} from "../../../utilities/orgUserPassword";

const OrganizationUserTable = ({ t, organizationId, organizationType, organizationSubType }) => {

  const tenantId = Digit.ULBService.getCurrentTenantId();
  const [fetchedData, setFetchedData] = useState([]);
  const [pageSize, setPageSize] = useState(10);
  const [pageOffset, setPageOffset] = useState(0);
  const [alert, setAlert] = useState(null);
  const [toast, setToast] = useState(null);
  const [formToast, setFormToast] =  useState(null);
  const [userToEdit, setUserToEdit] = useState(null);
  const [mobileView, setMobileView] = useState(window.innerWidth <= 640);
  const [blockUI, setBlockUI] = useState(null);
  const queryClient = useQueryClient();
  const [searchText, setSearchText] = useState("");
  const [searchName, setSearchName] = useState("");
  const [selectedRoleGroups, setSelectedRoleGroups] = useState([]);
  // "Reset password" opens the same edit form as the pencil, with the password focused.
  const [focusPasswordOnEdit, setFocusPasswordOnEdit] = useState(false);
  const currentUserInfo = Digit.UserService.getUser()?.info;
  // users whose password the API refused to set (PASSWORD_SET_OUT_OF_SCOPE). Their reset
  // action and password fields stay hidden for the rest of this visit.
  const [resetRefusedUserIds, setResetRefusedUserIds] = useState([]);
  const canResetPassword = (targetUser) =>
    canResetOrgUserPassword(currentUserInfo, targetUser) && !resetRefusedUserIds.includes(targetUser?.uuid);

  // However the edit form closes, the next pencil click opens it normally again.
  useEffect(() => {
    if (!userToEdit) setFocusPasswordOnEdit(false);
  }, [userToEdit]);

  useEffect(() => {
    if (toast) {
      setTimeout(() => {
        setToast(null);
      }, toast.duration || 2500); // an "email failed" toast stays longer (orgUserPassword.js)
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
    const id = setTimeout(()=>setSearchName((searchText || "").trim()),350);
    return () => clearTimeout(id);
  },[searchText]);

  useEffect(()=>{
    setPageOffset(0);
  },[searchName, selectedRoleGroups]);

  const selectedRoleCodes = [...new Set(selectedRoleGroups.flatMap((group)=> group.roleCodes || []))];

  const onRoleGroupSelect = (group) => {
    if (group && selectedRoleGroups.every((selected) => selected.code !== group.code)) {
      setSelectedRoleGroups([...selectedRoleGroups, group]);
    }
  };

  const onRoleGroupRemove = (code) => {
    setSelectedRoleGroups(selectedRoleGroups.filter((group) => group.code !== code));
  };

  const { isLoading: organizationUserDataLoading, data: organizationUserData } = useOrganizationUser(
    {organizationIds: [organizationId],name:searchName,roles: selectedRoleCodes}, pageSize, pageOffset
  );

  const { data: mdmsResponse, isLoading: mdmsLoading } = Digit.Hooks.useCustomMDMS(
    tenantId,
    "Organisation",
    [
      {
        name: "OrgRoleGroups",
      },
    ],
    {
      select: (data) => data,
      enabled: !!tenantId,
    }
  );

  const roleGroups = (mdmsResponse?.Organisation?.OrgRoleGroups || []).filter(
    (role) => role.orgType === organizationType && ((!role.orgSubType && !organizationSubType) || role.orgSubType === organizationSubType)
  );

  useEffect(() => {
    if (organizationUserData) {
      setFetchedData(organizationUserData?.organizationUsers || []);
    }
  }, [organizationUserData]);

  const handleUserDeletion = async (orgUserId, userUUID) => {
    try {
      setBlockUI(true);
      const payload = {
        id: orgUserId,
        userId: userUUID,
        organizationId: organizationId,
      }
      await VendorService.deleteOrganizationUser(payload);
      await queryClient.invalidateQueries(["ORGANISATION_USER"]);

      setBlockUI(false);
      setToast({
        key: "success",
        label: t("ORGANIZATION_USER_DELETION_SUCCESS"),
      })
    } catch (e) {
      console.error("Failed to delete user", e);
      setBlockUI(false);
      setToast({
        key: "error",
        label: CommonUtils.getApiErrorMessage(e) || t("ORGANIZATION_USER_DELETION_FAILED"),
      });
    }
  }

  const GetCell = (value) => (
    <span className="cell-text" style={{ color: "#000000" }}>
      {value}
    </span>
  );

  const GetRoleList = (roles) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
      {roles?.map((role) => (
        <span
          key={role}
          style={{
            backgroundColor: "#F1FFF8",
            color: "#00703C",
            width: "fit-content",
            padding: "5px 10px",
          }}
        >
          {role}
        </span>
      ))}
    </div>
  );

  const columns = [
    {
      Header: t("ORG_USER_NAME"),
      Cell: ({ row }) => {
        return GetCell(row.original["name"] ? row.original["name"] : "-");
      },
    },
    {
      Header: t("ORG_USER_USERNAME"),
      Cell: ({ row }) => {
        return GetCell(row.original["userName"] ? row.original["userName"] : "-");
      },
    },
    {
      Header: t("ORG_USER_CONTACT"),
      Cell: ({ row }) => {
        return GetCell(row.original["mobileNumber"] ? row.original["mobileNumber"] : "-");
      },
    },
    {
      Header: t("ORG_USER_EMAIL"),
      Cell: ({ row }) => {
        return GetCell(row.original["emailId"] ? row.original["emailId"] : "-");
      },
    },
    {
      Header: t("ORG_USER_ROLES"),
      Cell: ({ row }) => {
        return GetCell(
          row.original["roles"]?.length
            ? GetRoleList(
              roleGroups.filter((roleGroup) => roleGroup?.roleCodes?.every((roleCode) => row.original["roles"].map((role) => role.code).includes(roleCode)))
                ?.map((role) => role.name)
            ) : "-"
        );
      },
    },
    {
      Header: t("ORG_USER_ACTIONS"),
      Cell: ({ row }) => {
        // an ORG_ADMIN gets no actions on a Platform Admin's row - ORG_PLATFORM_ADMIN is not
        // in their role list, so saving the edit form would silently strip it. Others: unchanged.
        if (!canManageOrgUser(currentUserInfo?.roles, row.original)) return GetCell("-");
        return (
          <div>
            <button
              type="button"
              style={{
                paddingTop: "3px",
                backgroundColor: "white",
                marginRight: "5px",
              }}
              onClick={() => setUserToEdit(row.original)}
            >
              <CustomEditIcon width={"18"} height={"18"} viewBox={"0 0 20 20"} />
            </button>
            <button
              type="button"
              style={{
                background: "none"
              }}
              onClick={() => {
                setAlert({
                  continueAction: () => handleUserDeletion(row.original["orgUserId"], row.original["uuid"]),
                  message: t("DELETE_ORG_USER_CONFIRMATION_MSG"),
                })
              }}
            >
              <CustomDustbinIcon colourFill={"#bc210a"} />
            </button>
            {/* shown only when the role allows the reset - see canResetOrgUserPassword.
                A shortcut, not a second form: it opens the edit form with the password focused. */}
            {canResetPassword(row.original) && (
              <button
                type="button"
                title={getOrgUserPasswordLabel(t, "ORG_RESET_PWD_ACTION")}
                aria-label={getOrgUserPasswordLabel(t, "ORG_RESET_PWD_ACTION")}
                style={{
                  paddingTop: "3px",
                  background: "none",
                  marginLeft: "5px",
                }}
                onClick={() => {
                  setFocusPasswordOnEdit(true);
                  setUserToEdit(row.original);
                }}
              >
                <CustomKeyIcon />
              </button>
            )}
          </div>
        );
      },
    }
  ];

  const onPageSizeChange = (e) => {
    setPageSize(parseInt(e.target.value));
    setPageOffset(0);
  };

  const onNextPage = () => {
    setPageOffset(pageOffset + pageSize);
  };

  const onPrevPage = () => {
    setPageOffset(pageOffset - pageSize);
  };

  const renderOrganizationUsers = () => {
    if (organizationUserDataLoading || mdmsLoading) {
      return <Loader />;
    }

    if (fetchedData.length === 0) {
      const isFiltered = !!searchName || selectedRoleGroups.length>0;
      return (
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "70%", minHeight: "300px" }}>
          <div style={{ fontSize: "20px", fontWeight: "bold" }}>{t(isFiltered ?"CS_NO_ORG_USERS_MATCH_SEARCH" : "CS_NO_ORG_USERS_FOUND")}</div>
        </div>
      );
    }

    return (
      <div
        style={{
          backgroundColor: "white",
          padding: "15px 0px 0px 0px",
        }}
      >
        <div
          className={"health-facility-table-wrapper"}
          style={{
            margin: "0px 20px",
            overflow: "auto",
          }}
        >
          <Table
            t={t}
            customTableWrapperClassName={"org-users-table"}
            data={fetchedData}
            columns={columns}
            getCellProps={() => {
              return {
                style: {
                  maxWidth: "100%",
                  padding: "17.24px 18px",
                  fontSize: "15px",
                },
              };
            }}
            onNextPage={onNextPage}
            onPrevPage={onPrevPage}
            currentPage={Math.floor(pageOffset / pageSize)}
            totalRecords={organizationUserData?.totalCount}
            onPageSizeChange={onPageSizeChange}
            pageSizeLimit={pageSize}
          />
        </div>
      </div>
    );
  };

  const handleOrganizationUserEdit = async (createdUser, userFormData, jurisdictions) => {
    try {
      setBlockUI(true);
      const modifiedJurisdictionsMap = new Map();
      jurisdictions.forEach(jurisdiction => jurisdiction.id && modifiedJurisdictionsMap.set(jurisdiction.id, jurisdiction));
      const modifiedJurisdictions = createdUser.jurisdiction.map((jurisdiction) => ({...jurisdiction, ...(modifiedJurisdictionsMap.get(jurisdiction.id) || {})}))
      const newJurisdictions = jurisdictions.filter((jurisdiction) => !jurisdiction.id);
      const formattedJurisdictions = [...modifiedJurisdictions, ...newJurisdictions];
      const organizationUser = {
        organizationId: organizationId,
        id: createdUser.orgUserId,
        user: {
          name: userFormData.name,
          userName: userFormData.userName,
          mobileNumber: userFormData.contact,
          emailId: userFormData.email,
          tenantId: Digit.ULBService.getCurrentTenantId(),
          roles: userFormData.roles.map(role => ({...role, tenantId: Digit.ULBService.getCurrentTenantId()})),
          jurisdiction: formattedJurisdictions,
          // the reset IS this call - `user.password` only when one was typed (blank = unchanged).
          ...getPasswordPayload(userFormData),
        }
      }
      const passwordSent = !!organizationUser.user.password;
      const response = await VendorService.editOrganizationUser(organizationUser)

      const delayForUserUpdateInSeconds = Math.min((formattedJurisdictions.length / 100) + 1, 5);
      await new Promise((resolve) =>
        setTimeout(resolve, delayForUserUpdateInSeconds * 1000)
      );

      await queryClient.invalidateQueries(["ORGANISATION_USER"]);

      setBlockUI(false);
      setUserToEdit(null);
      // after a password change, say whether the user was emailed (or that the mail failed).
      setToast(getPasswordResultToast({ t, isCreate: false, passwordSent, response }) || {
        key: "success",
        label: t("ORGANIZATION_USER_UPDATION_SUCCESS"),
      })
    } catch (e) {
      console.error("Failed to create organization user", e);
      setBlockUI(false);
      // a refused password -> hide this user's reset from now on (the open form drops its
      // password fields, so the admin can still save the other edits).
      if (hasOrgUserErrorCode(e, PASSWORD_OUT_OF_SCOPE_CODE) && createdUser?.uuid) {
        setResetRefusedUserIds((ids) => (ids.includes(createdUser.uuid) ? ids : [...ids, createdUser.uuid]));
      }
      setFormToast({
        key: "error",
        // known error codes get their own message; anything else as before.
        label: getOrgUserErrorMessage(t, e) || CommonUtils.getApiErrorMessage(e) || t("ORGANIZATION_USER_UPDATION_FAILED"),
      });
    }
  }

  return (
    <div>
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
      <OrganizationUserAdminActions t={t} organizationId={organizationId} organizationType={organizationType} organizationSubType={organizationSubType} />
      <div style={{ display: "flex", gap: "16px", alignItems: "flex-start", margin: "0px 20px 0px", flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 240px" }}>
          <div className="filter-label">{t("ORG_USER_SEARCH_NAME")}</div>
          <TextInput
              value={searchText}
              onChange={(e) => setSearchText((e && e.target && e.target.value) || "")}
              placeholder={t("ORG_USER_SEARCH_NAME_PLACEHOLDER")}
          />
        </div>
        <div style={{ flex: "1 1 240px" }}>
          <div className="filter-label">{t("ORG_USER_FILTER_ROLE")}</div>
          <CustomDropdown
              t={t}
              option={roleGroups.filter((group) => !selectedRoleGroups.some((selected) => selected.code === group.code))}
              optionKey={"name"}
              selected={{ name: "", code: "" }}
              select={onRoleGroupSelect}
          />
          <div className="tag-container" style={{marginTop:"-16px"}}>
            {selectedRoleGroups.map((group) => (
              <RemoveableTag key={group.code} text={group.name} onClick={() => onRoleGroupRemove(group.code)} />
            ))}
          </div>
        </div>
      </div>
      {renderOrganizationUsers()}
      {!!alert && (
        <ConfirmationAlert t={t} alert={alert} setAlert={setAlert} />
      )}
      {userToEdit && (
        <UserModal
          t={t}
          title={"EDIT_USER"}
          onClose={() => setUserToEdit(null)}
          onSubmit={(formData, jurisdictions) => handleOrganizationUserEdit(userToEdit, formData, jurisdictions)}
          organizationType={organizationType}
          organizationSubType={organizationSubType}
          createdUser={userToEdit}
          formToast={formToast}
          setFormToast={setFormToast}
          allowPasswordChange={canResetPassword(userToEdit)}
          focusPassword={focusPasswordOnEdit}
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

export default OrganizationUserTable;
