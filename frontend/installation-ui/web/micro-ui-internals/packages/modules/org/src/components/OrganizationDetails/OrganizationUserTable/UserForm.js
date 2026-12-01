import React, {Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FormComposerV2, Loader, Table, TextInput, Toast, Button } from "@egovernments/digit-ui-react-components";
import useBoundary from "../../../hooks/useBoundary";
import CommonUtils from "../../../utilities/CommonUtils";
import CustomDustbinIcon from "../../Custom/CustomDustbinIcon";
import CustomUndoIcon from "../../Custom/CustomUndoButton";
import CustomEditIcon from "../../Custom/CustomEditIcon";
import AppliesToSelector from "./AppliesToSelector";
import {
  appliesToAllRoles,
  buildRolesFromGroups,
  collapseRoleCodesToGroups,
  isScopedGroup,
  pruneAssignmentGroups,
  rolesNotAllowedAtLevel,
  allRolesUnscoped,
  scopedRolesWithoutJurisdiction,
} from "../../../utilities/jurisdictionRoles";
import { getAssignableRoleGroups } from "../../../utilities/orgAdminRoles";
import { CONFIRM_PASSWORD_FIELD, PASSWORD_FIELD, getPasswordFieldsConfig, getPasswordPairError } from "../../../utilities/orgUserPassword";
import { getOrgUserPasswordLabel } from "./orgUserPasswordLabels";

/**
 * A saved jurisdiction stores only its own boundary code and type. The add-assignment
 * cascade needs the whole chain above it, and every selector matches its options on
 * parentCode, so the ancestors have to be the boundaryData entries themselves rather than
 * bare codes - otherwise each selector drops the value it was given as stale.
 */
const buildBoundaryCascade = (boundary, boundaryType, boundaryData, t) => {
  const cascade = { country: null, state: null, district: null, block: null, facility: null };
  const levels = [
    { key: "country", type: "Country", list: boundaryData?.countries },
    { key: "state", type: "State", list: boundaryData?.states },
    { key: "district", type: "District", list: boundaryData?.districts },
    { key: "block", type: "Block", list: boundaryData?.blocks },
    { key: "facility", type: "Facility", list: boundaryData?.facilities },
  ];

  let index = levels.findIndex((level) => level.type === boundaryType);
  let code = boundary;
  while (index >= 0 && code) {
    const match = (levels[index].list || []).find((entry) => entry.code === code);
    if (!match) break;
    cascade[levels[index].key] = { ...match, name: t(`Boundary_${match.code}`) };
    code = match.parentCode;
    index -= 1;
  }
  return cascade;
};

/** The deepest level the cascade has a value for is the jurisdiction's boundary. */
const resolveCascadeBoundary = (assignment) => {
  const levels = [
    { key: "facility", type: "Facility" },
    { key: "block", type: "Block" },
    { key: "district", type: "District" },
    { key: "state", type: "State" },
    { key: "country", type: "Country" },
  ];
  const level = levels.find(({ key }) => assignment?.[key]?.code);
  return level ? { boundary: assignment[level.key].code, boundaryType: level.type } : null;
};

const UserForm = ({ t, createdUser = {}, onFormSubmit, wrapperStyle = {}, organizationType, organizationSubType, formToast, setFormToast, allowPasswordChange = false, focusPassword = false }) => {

  // Password + Confirm Password - always on create (blank = backend makes one), and on
  // edit only where the caller may reset this user's password (utilities/orgAdminRoles.js).
  // focusPassword = opened from the row's "Reset password" action: same form, fields focused.
  const showPasswordFields = !createdUser?.orgUserId || allowPasswordChange;
  const formAccessorsRef = useRef(null); // FormComposerV2's { setValue, getValues } - the validators read the other field
  const formWrapperRef = useRef(null);
  const hasFocusedPasswordRef = useRef(false);
  // the signed-in admin's roles - decide which role groups they may assign (getAssignableRoleGroups).
  const currentUserRoles = Digit.UserService.getUser()?.info?.roles;

  const tenantId = Digit.ULBService.getCurrentTenantId();
  const [defaultValues, setDefaultValues] = useState({});
  const [mobileView, setMobileView] = useState(window.innerWidth <= 640);
  const [assignments, setAssignments] = useState([]);
  const [savedAssignments, setSavedAssignments] = useState([]);
  const [savedAssignmentsToDisplay, setSavedAssignmentsToDisplay] = useState([]);
  const [pageSize, setPageSize] = useState(10);
  const [pageOffset, setPageOffset] = useState(0);
  const [jurisdictionSearch, setJurisdictionSearch] = useState("");
  const [debouncedJurisdictionSearch, setDebouncedJurisdictionSearch] = useState("");
  const [totalAssignmentsToDisplay, setTotalAssignmentsToDisplay] = useState(0);
  const [selectedRoleGroups, setSelectedRoleGroups] = useState([]);

  useEffect(() => {
    const handleResize = () => setMobileView(window.innerWidth <= 640);
    window.addEventListener("resize", handleResize);

    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const { data: boundaryData, isLoading: boundaryLoading } = useBoundary();

  const { data: mdmsResponse, isLoading: mdmsLoading } = Digit.Hooks.useCustomMDMS(
    tenantId,
    "Organisation",
    [
      {
        name: "OrgRoles",
      },
      {
        name: "OrgRoleGroups",
      },
    ],
    {
      select: (data) => data,
      enabled: !!tenantId,
    }
  );

  const roles = (mdmsResponse?.Organisation?.OrgRoles || [])
    .filter((role) => (role.orgType === organizationType && ((!role.orgSubType && !organizationSubType) || role.orgSubType === organizationSubType)));

  const roleGroups = (mdmsResponse?.Organisation?.OrgRoleGroups || [])
    .filter((role) => (role.orgType === organizationType && ((!role.orgSubType && !organizationSubType) || role.orgSubType === organizationSubType)));

  // Selected roles that jurisdiction doesn't decide: left out of "Applies to", so the form says why.
  const unscopedRoleGroups = selectedRoleGroups.filter((group) => !isScopedGroup(group, mdmsResponse?.Organisation?.OrgRoles));

  useEffect(() => {
    if (createdUser?.orgUserId && mdmsResponse) {
      const roleCodes = createdUser.roles.map(role => role.code);
      setDefaultValues({
        name: createdUser.name,
        userName: createdUser.userName,
        contact: createdUser.mobileNumber,
        email: createdUser.emailId,
        roles: roleGroups.filter((roleGroup) => roleGroup.roleCodes.every((roleCode) => roleCodes.includes(roleCode))),
      });
      setSelectedRoleGroups(roleGroups.filter((roleGroup) => roleGroup.roleCodes.every((roleCode) => roleCodes.includes(roleCode))));
    }
  }, [mdmsResponse]);

  useEffect(() => {
    if (!mdmsResponse) return;
    const createdAssessments = [];
    (createdUser?.jurisdiction || []).forEach(jurisdiction => {
      createdAssessments.push({
        ...jurisdiction,
        // Stored as role codes; the form works in groups. An empty list stays empty, which
        // is "all roles" and must not be confused with "no match found".
        roles: jurisdiction.roles?.length ? collapseRoleCodesToGroups(jurisdiction.roles, roleGroups) : null,
      });
    })
    setSavedAssignments(createdAssessments);
  }, [mdmsResponse]);

  useEffect(() => {
    const timeout = setTimeout(() => {setDebouncedJurisdictionSearch(jurisdictionSearch)}, 500);
    return () => clearTimeout(timeout);
  }, [jurisdictionSearch]);

  useEffect(() => {
    const filteredSavedAssignments = savedAssignments
      .filter((savedAssignment) => {
        if(!debouncedJurisdictionSearch) return true;
        const name = t(`Boundary_${savedAssignment.boundary}`)?.toUpperCase();
        const code = savedAssignment.boundary?.toUpperCase();
        const searchedValue = debouncedJurisdictionSearch?.toUpperCase();
        return name.includes(searchedValue) || code.includes(searchedValue);
      });
    setTotalAssignmentsToDisplay(filteredSavedAssignments.length);
    setSavedAssignmentsToDisplay(filteredSavedAssignments.slice(pageOffset, Math.min(filteredSavedAssignments.length, pageOffset + pageSize)));
  }, [t, savedAssignments, debouncedJurisdictionSearch, pageOffset, pageSize]);

  /**
   * Dropping a role group strips it from every assignment scoped to it.
   *
   * An assignment left with no groups is **not** removed. Empty means "applies to every role
   * the user holds", so it widens - but that is the admin's decision to make, and the row says
   * so in plain sight with an `All roles` chip. Deleting access on their behalf, or marking the
   * row deleted for them, takes a choice away that they can make themselves with the bin.
   *
   * Pruning runs over the current lists rather than inside a setState updater: React runs an
   * updater during the next render, so anything computed in there is not available to the rest
   * of the effect. An assignment whose roles did not change is returned by identity, so the
   * lists are only replaced on a real change and this effect cannot re-trigger itself.
   */
  useEffect(() => {
    if (!mdmsResponse) return;
    /**
     * Don't prune while the form has reported no roles for a user who demonstrably has some.
     * selectedRoleGroups is seeded from createdUser in an effect above, and this one runs in
     * the same commit, where the state is still its initial [] - pruning against that reads as
     * "holds no roles at all" and would strip the scoping off every jurisdiction they have.
     */
    if (createdUser?.orgUserId && !selectedRoleGroups.length && createdUser.roles?.length) return;

    const prune = (list) => list.map((assignment) => {
      const retained = pruneAssignmentGroups(assignment, selectedRoleGroups);
      if (retained === null || retained.length === assignment.roles.length) return assignment;
      return { ...assignment, roles: retained };
    });

    const changed = (next, prev) => next.some((item, i) => item !== prev[i]);

    const nextAssignments = prune(assignments);
    if (changed(nextAssignments, assignments)) setAssignments(nextAssignments);

    const nextSaved = prune(savedAssignments);
    if (changed(nextSaved, savedAssignments)) setSavedAssignments(nextSaved);
  }, [selectedRoleGroups, mdmsResponse, assignments, savedAssignments]);

  const setAssignmentRoles = useCallback((index, roles) => {
    setAssignments((prev) => prev.map((assignment, i) => (i === index ? { ...assignment, roles } : assignment)));
  }, []);

  const isFormLoading = boundaryLoading || mdmsLoading;

  const userFormConfig = useMemo(
    () => [
      {
        key: "USER_UPSERT",
        body: [
          {
            inline: true,
            label: "ORG_USER_NAME",
            isMandatory: true,
            key: "name",
            type: "text",
            populators: {
              name: "name",
              error: t("CORE_COMMON_REQUIRED"),
            },
          },
          {
            inline: true,
            label: "ORG_USER_USERNAME",
            isMandatory: true,
            key: "userName",
            type: "text",
            populators: {
              name: "userName",
              error: t("CORE_COMMON_REQUIRED"),
            },
          },
          {
            inline: true,
            label: "ORG_USER_CONTACT",
            isMandatory: true,
            key: "contact",
            type: "text",
            populators: {
              name: "contact",
              error: t("CORE_COMMON_REQUIRED"),
              validation: { minlength: 10, maxlength: 10, pattern: { value: /^[0-9]\d{9}$/, message: "Enter a valid mobile number" } },
            },
          },
          {
            inline: true,
            label: "ORG_USER_EMAIL",
            isMandatory: true,
            key: "email",
            type: "text",
            populators: {
              name: "email",
              error: t("CORE_COMMON_REQUIRED"),
              validation: { pattern: { value: Digit.Utils.getPattern("Email"), message: t("CS_PROFILE_EMAIL_ERRORMSG") } },
            },
          },
          {
            inline: true,
            label: "ORG_USER_ROLES",
            isMandatory: true,
            key: "roles",
            type: "multiselectdropdown",
            populators: {
              name: "roles",
              error: t("CORE_COMMON_REQUIRED"),
              optionsKey: "name",
              required: true,
              // ORG_PLATFORM_ADMIN is not offered (the API refuses it), except when editing a user who
              // already has it. Only the OPTIONS are filtered - `roleGroups` itself still
              // drives the edit defaults and the jurisdiction role chips unchanged.
              options: getAssignableRoleGroups(roleGroups, currentUserRoles, createdUser?.roles),
            },
          },
          // optional password pair (never pre-filled - defaultValues has no password).
          ...(showPasswordFields
            ? getPasswordFieldsConfig({ t, isEdit: !!createdUser?.orgUserId, getValues: () => formAccessorsRef.current?.getValues?.() })
            : []),
        ],
      },
    ],
    [t, mdmsResponse, createdUser, showPasswordFields]
  );

  /**
   * After every render (FormComposerV2 remounts when the edit defaults arrive):
   *  - mark the password boxes autocomplete="new-password", so the browser does not fill in the
   *    ADMIN's own saved password - FormComposerV2 has no prop for it;
   *  - when opened from "Reset password", focus the Password box once the user's values are in.
   */
  useEffect(() => {
    const wrapper = formWrapperRef.current;
    if (!wrapper) return; // still loading
    wrapper.querySelectorAll('input[type="password"]').forEach((input) => input.setAttribute("autocomplete", "new-password"));

    if (!focusPassword || !showPasswordFields || hasFocusedPasswordRef.current) return;
    if (createdUser?.orgUserId && !Object.keys(defaultValues || {}).length) return; // wait for the remount with the user's values
    const input = wrapper.querySelector(`input[name="${PASSWORD_FIELD}"]`) || wrapper.querySelector('input[type="password"]');
    if (!input) return;
    hasFocusedPasswordRef.current = true;
    if (typeof input.scrollIntoView === "function") input.scrollIntoView({ block: "center" });
    input.focus();
  });

  const assignmentsConfig = useCallback((disable) => [
    {
      key: "FACILITY_CREATE",
      body: [
        {
          inline: true,
          label: "CS_COUNTRY",
          isMandatory: false,
          key: "country",
          type: "component",
          component: "ORGCountrySelector",
          customProps: {
            name: "country",
            t,
            boundaryData,
            disable: disable,
          },
          populators: {
            name: "country",
            error: t("CORE_COMMON_REQUIRED"),
          },
        },
        {
          inline: true,
          label: "CS_STATE",
          isMandatory: false,
          key: "state",
          type: "component",
          component: "ORGStateSelector",
          customProps: {
            name: "state",
            countryIdentifier: "country",
            t,
            boundaryData,
            disable: disable,
          },
          populators: {
            name: "state",
            error: t("CORE_COMMON_REQUIRED"),
          },
        },
        {
          inline: true,
          label: "CS_DISTRICT",
          isMandatory: false,
          key: "district",
          type: "component",
          component: "ORGDistrictSelector",
          customProps: {
            name: "district",
            stateIdentifier: "state",
            t,
            boundaryData,
            disable: disable,
          },
          populators: {
            name: "district",
            error: t("CORE_COMMON_REQUIRED"),
          },
        },
        {
          inline: true,
          label: "CS_BLOCK",
          isMandatory: false,
          key: "block",
          type: "component",
          component: "ORGBlockSelector",
          customProps: {
            name: "block",
            districtIdentifier: "district",
            t,
            boundaryData,
            disable: disable,
          },
          populators: {
            name: "block",
            error: t("CORE_COMMON_REQUIRED"),
          },
        },
        {
          inline: true,
          label: "CS_FACILITY",
          isMandatory: false,
          key: "facility",
          type: "component",
          component: "ORGFacilitySelector",
          customProps: {
            name: "facility",
            blockIdentifier: "block",
            t,
            boundaryData,
            disable: disable,
          },
          populators: {
            name: "facility",
            error: t("CORE_COMMON_REQUIRED"),
          },
        },
      ],
    },
  ], [boundaryData])

  const handleFormSubmit = useCallback((formData) => {
    // the field validators already block this; checked again so a bad pair can never be sent.
    const passwordError = showPasswordFields ? getPasswordPairError(formData?.[PASSWORD_FIELD], formData?.[CONFIRM_PASSWORD_FIELD]) : null;
    if (passwordError) {
      setFormToast({ key: "error", label: getOrgUserPasswordLabel(t, passwordError.key) });
      return;
    }
    if (formData?.roles?.length) {

      // Every code the chosen groups name, not just the ones OrgRoles describes - see
      // buildRolesFromGroups. The user's roles and their jurisdictions' roles must be built
      // the same way, because HRMS requires the second to be a subset of the first.
      const userRoles = buildRolesFromGroups(formData.roles, roles);
      const formattedFormData = {
        ...formData,
        roles: userRoles,
      }

      // §1.3: an incoming jurisdiction with an id and roles == null keeps its stored roles,
      // so every row the form rendered sends `roles` explicitly. [] is "all roles", and is
      // what clears stored scoping; omitting the key would mean "unchanged".
      const jurisdictions = (savedAssignments || [])
        .map((savedAssignment) => ({
          ...savedAssignment,
          isActive: !savedAssignment.isDeleted,
          roles: appliesToAllRoles(savedAssignment) ? [] : buildRolesFromGroups(savedAssignment.roles, roles),
        }));

      for (const assignment of assignments) {
        const resolved = resolveCascadeBoundary(assignment);
        let jurisdiction = resolved && {
          hierarchy: "SELCO",
          boundary: resolved.boundary,
          boundaryType: resolved.boundaryType,
          tenantId: tenantId,
          isActive: !assignment.isDeleted,
        };
        // A row lifted out of the table carries the stored identity, but takes its boundary
        // from the cascade like any other - so moving it edits the grant instead of looking
        // edited and saving the old boundary back.
        if (assignment.id) {
          if (!jurisdiction) {
            setFormToast({ key: "error", label: t("ORG_ASSIGNMENT_BOUNDARY_REQUIRED") });
            return;
          }
          jurisdiction = {
            ...jurisdiction,
            id: assignment.id,
            orgId: assignment.orgId,
            code: assignment.code,
            additionalDetails: assignment.additionalDetails,
            auditDetails: assignment.auditDetails,
          };
        }
        if (jurisdiction) {
          jurisdiction.roles = appliesToAllRoles(assignment) ? [] : buildRolesFromGroups(assignment.roles, roles);
          jurisdictions.push(jurisdiction);
        }
      }

      const orgRoles = mdmsResponse?.Organisation?.OrgRoles;

      // A user whose every role is outside jurisdiction scoping has nothing to scope, but HRMS
      // and vendor-registry still require one active jurisdiction. Send a Country-level grant for
      // them rather than make the admin pick one that means nothing. It names the user's roles
      // instead of being "all roles", so a scoped role added later is not silently covered by it.
      if (!jurisdictions.some((jurisdiction) => jurisdiction.isActive) && allRolesUnscoped(userRoles, orgRoles)) {
        const country = boundaryData?.countries?.[0]?.code;
        if (!country) {
          setFormToast({ key: "error", label: t("ORG_ASSIGNMENT_BOUNDARY_REQUIRED") });
          return;
        }
        jurisdictions.push({
          hierarchy: "SELCO",
          boundary: country,
          boundaryType: "Country",
          tenantId: tenantId,
          isActive: true,
          roles: userRoles,
        });
      }

      // Rule 4 (Q9): a user with no active jurisdiction sees nothing. This holds on update as
      // well as create - removing the last assignment is the easiest way to produce such a
      // user, and the backend refuses it too (ORG_USER_JURISDICTION_REQUIRED).
      if (!jurisdictions.some((jurisdiction) => jurisdiction.isActive)) {
        setFormToast({ key: "error", label: t("ORG_USER_AT_LEAST_ONE_ASSIGNMENT") });
        return;
      }

      // Each role may only be granted at the levels its OrgRoles record allows (for example the
      // vendor at facility level only). Checked on every active row, saved ones included, so a
      // stored grant at a disallowed level has to be moved or scoped to other roles before the
      // user can be saved.
      for (const jurisdiction of jurisdictions) {
        if (!jurisdiction.isActive) continue;
        const [notAllowed] = rolesNotAllowedAtLevel(jurisdiction, userRoles, orgRoles);
        if (notAllowed) {
          setFormToast({
            key: "error",
            label: t("ORG_JURISDICTION_LEVEL_NOT_ALLOWED_FOR_ROLE", {
              role: notAllowed.name || notAllowed.code,
              level: jurisdiction.boundaryType,
            }),
          });
          return;
        }
      }

      // Every jurisdiction-scoped role needs a grant that covers it, not just any active grant.
      const [uncovered] = scopedRolesWithoutJurisdiction(jurisdictions, userRoles, orgRoles);
      if (uncovered) {
        setFormToast({
          key: "error",
          label: t("ORG_JURISDICTION_REQUIRED_FOR_ROLE", { role: uncovered.name || uncovered.code }),
        });
        return;
      }

      onFormSubmit(formattedFormData, jurisdictions);
    } else {
      setFormToast({ key: "error", label: t("USER_CREATION_SELECT_ROLE_ERROR") });
    }
  }, [assignments, mdmsResponse, savedAssignments, createdUser, boundaryData, showPasswordFields]);

  const handleAssignmentFormChange = useCallback((index, _, formData) => {
    if (CommonUtils.isNotEqual(assignments[index].country, formData.country) ||
      CommonUtils.isNotEqual(assignments[index].state, formData.state) ||
      CommonUtils.isNotEqual(assignments[index].district, formData.district) ||
      CommonUtils.isNotEqual(assignments[index].block, formData.block) ||
      CommonUtils.isNotEqual(assignments[index].facility, formData.facility)) {
      setAssignments((prevAssignments) => prevAssignments.map((assignment, i) => (i === index ? {...assignment, ...formData} : assignment)));
    }
  }, [assignments]);

  const handleAssignmentAddition = () => {
    setAssignments((prevAssignments) => [{ country: null, state: null, district: null, block: null, facility: null }, ...prevAssignments]);
  }

  const deleteAssignment = (index) => {
    setAssignments((prevAssignments) => prevAssignments.reduce(
      (aggregate, assignment, i) => {
        if (i !== index) {
          aggregate.push(assignment);
        }
        return aggregate;
      }, []
    ));
  }

  /**
   * Editing a saved assignment lifts it out of the table into the same card used for adding
   * one, with the boundary cascade pre-filled from its stored boundary. It keeps its id, so
   * on save it updates the jurisdiction it came from rather than adding a second one.
   */
  const editSavedAssignment = (id) => {
    const target = savedAssignments.find((savedAssignment) => savedAssignment.id === id);
    if (!target) return;
    setSavedAssignments((prev) => prev.filter((savedAssignment) => savedAssignment.id !== id));
    setAssignments((prev) => [
      { ...target, ...buildBoundaryCascade(target.boundary, target.boundaryType, boundaryData, t) },
      ...prev,
    ]);
  };

  /** Put it back in the table. Edits are kept — nothing is written until the form is saved. */
  const returnSavedAssignmentToTable = (index) => {
    const target = assignments[index];
    if (!target) return;
    // The table reads boundary/boundaryType, so a boundary changed in the card has to be
    // written back onto them or the row would keep showing the one it was saved with.
    const resolved = resolveCascadeBoundary(target);
    if (!resolved) {
      setFormToast({ key: "error", label: t("ORG_ASSIGNMENT_BOUNDARY_REQUIRED") });
      return;
    }
    setAssignments((prev) => prev.filter((_, i) => i !== index));
    setSavedAssignments((prev) => [...prev, { ...target, ...resolved }]);
  };

  const deleteSavedAssignment = (id) => {
    setSavedAssignments((prevSavedAssignments) => prevSavedAssignments.reduce(
      (aggregate, savedAssignment) => {
        if (savedAssignment.id === id) {
          aggregate.push({ ...savedAssignment, isDeleted: true });
        } else {
          aggregate.push(savedAssignment);
        }
        return aggregate;
      }, []
    ));
  }

  const undoSavedAssignmentDeletion = (id) => {
    setSavedAssignments((prevSavedAssignments) => prevSavedAssignments.reduce(
      (aggregate, savedAssignment) => {
        if (savedAssignment.id === id) {
          aggregate.push({ ...savedAssignment, isDeleted: false });
        } else {
          aggregate.push(savedAssignment);
        }
        return aggregate;
      }, []
    ));
  }

  /** Scoping as read-only chips, matching how the users table lists a user's roles. */
  const GetRoleTags = (groups, isDeleted) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
      {appliesToAllRoles({ roles: groups }) ? (
        <span style={{ backgroundColor: "#EEEEEE", color: isDeleted ? "#bc210a" : "#505A5F", width: "fit-content", padding: "5px 10px" }}>
          {t("ORG_ASSIGNMENT_ALL_ROLES")}
        </span>
      ) : (
        groups.map((group) => (
          <span
            key={group.code}
            style={{
              backgroundColor: "#F1FFF8",
              color: isDeleted ? "#bc210a" : "#00703C",
              width: "fit-content",
              padding: "5px 10px",
            }}
          >
            {group.name}
          </span>
        ))
      )}
    </div>
  );

  const GetCell = (value, isDeleted) => (
    <span className="cell-text" style={{ color: isDeleted ? "#bc210a" : "#000000" }}>
      {value}
    </span>
  );

  const columns = [
    {
      Header: t("BOUNDARY_NAME"),
      Cell: ({ row }) => {
        return GetCell(row.original["boundary"] ? t(`Boundary_${row.original["boundary"]}`) : "-", row.original["isDeleted"]);
      },
    },
    {
      Header: t("BOUNDARY_TYPE"),
      Cell: ({ row }) => {
        return GetCell(row.original["boundaryType"] ? row.original["boundaryType"] : "-", row.original["isDeleted"]);
      },
    },
    {
      Header: t("BOUNDARY_CODE"),
      Cell: ({ row }) => {
        return GetCell(row.original["boundary"] ? row.original["boundary"] : "-", row.original["isDeleted"]);
      },
    },
    {
      Header: t("ORG_ASSIGNMENT_APPLIES_TO"),
      Cell: ({ row }) => GetRoleTags(row.original["roles"], row.original["isDeleted"]),
    },
    {
      Header: t("CS_COMMON_ACTIONS"),
      Cell: ({ row }) => {
        return GetCell(
          row.original["isDeleted"] ?
            (
              <button
                type="button"
                style={{background: "none"}}
                onClick={() => undoSavedAssignmentDeletion(row.original["id"])}
              >
                <CustomUndoIcon colourFill={"#00703C"} height={"18"} strokeWidth={"3"} />
              </button>
            )
            :
            (
              <div>
                <button
                  type="button"
                  style={{paddingTop: "3px", backgroundColor: "white", marginRight: "5px"}}
                  onClick={() => editSavedAssignment(row.original["id"])}
                >
                  <CustomEditIcon width={"18"} height={"18"} viewBox={"0 0 20 20"} />
                </button>
                <button
                  type="button"
                  style={{background: "none"}}
                  onClick={() => deleteSavedAssignment(row.original["id"])}
                >
                  <CustomDustbinIcon colourFill={"#bc210a"} />
                </button>
              </div>
            )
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

  if (isFormLoading) {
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
      ref={formWrapperRef}
      style={{
        position: "relative",
        padding: "15px 15px 30px",
        maxHeight: "70vh",
        overflow: "auto",
        ...wrapperStyle,
      }}
    >
      <FormComposerV2
        key={JSON.stringify(defaultValues)}
        defaultValues={defaultValues}
        config={userFormConfig}
        onFormValueChange={(_, formData) => {
          if (CommonUtils.isNotEqual(selectedRoleGroups, formData?.roles || [])) {
            setSelectedRoleGroups(formData?.roles || []);
          }
        }}
        onSubmit={handleFormSubmit}
        getFormAccessors={(accessors) => { formAccessorsRef.current = accessors; }}
        label={t("CORE_COMMON_SAVE")}
        heading={""}
        cardStyle={{ boxShadow: "none" }}
        submitInForm={false}
        actionClassName={"reverse-actionbar-fixed"}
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
      <div style={{ marginBottom: "30px", padding: "10px" }}>
        <h2 style={{
          margin: 0,
          fontSize: "24px",
          fontWeight: "bold",
          marginBottom: "20px",
        }}>
          {t("ASSIGNMENTS")}
        </h2>
        {unscopedRoleGroups.length > 0 && (
          <div style={{ display: "flex", gap: "10px", alignItems: "flex-start", backgroundColor: "#E8F1F8", border: "1px solid #A6C8E3", color: "#0B3B63", padding: "10px 14px", marginBottom: "15px", fontSize: "15px" }}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" style={{ flex: "none", marginTop: "2px" }}>
              <circle cx="9" cy="9" r="8" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <rect x="8.1" y="7.6" width="1.8" height="5.4" fill="currentColor" />
              <circle cx="9" cy="5.4" r="1.1" fill="currentColor" />
            </svg>
            <div>
              {t("ORG_ASSIGNMENT_UNSCOPED_ROLES_NOTE", { roles: unscopedRoleGroups.map((group) => group.name).join(", ") })}
              {unscopedRoleGroups.length === selectedRoleGroups.length && ` ${t("ORG_ASSIGNMENT_UNSCOPED_ROLES_AUTO")}`}
            </div>
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
          {createdUser?.orgUserId && (
            <TextInput
              t={t}
              onChange={(e) => setJurisdictionSearch(e.target.value)}
              placeholder={t("SEARCH_ASSIGNMENTS")}
              textInputStyle={{ maxWidth: "300px", marginBottom: "0" }}
              style={{ marginBottom: "0" }}
            />
          )}
          <Button
            variation="secondary"
            label={t("ADD_ASSIGNMENT")}
            onButtonClick={handleAssignmentAddition}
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
            }}
          />
        </div>
        {assignments
          .map((assignment, index) => !assignment.isDeleted && (
            <div
              className={"org-user-assignment"}
              style={{
                border: "1px solid #ccc",
                padding: "20px 20px 0",
                marginBottom: "10px",
                borderRadius: "10px",
              }}
            >
              <div style={{display: "flex", justifyContent: "space-between", marginBottom: "10px"}}>
                <h2 style={{
                  margin: 0,
                  fontSize: "18px",
                  fontWeight: "bold",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                }}>
                  {assignment.id ? t("EDIT_ASSIGNMENT") + ":" : t("NEW_ASSIGNMENT") + ":"}
                  {assignment.id && (
                    <span style={{
                      backgroundColor: "#EEEEEE",
                      color: "#505A5F",
                      padding: "4px 12px",
                      borderRadius: "4px",
                      fontSize: "13px",
                      fontWeight: 500,
                    }}>
                      {t("ORG_ASSIGNMENT_SAVED_EARLIER")}
                    </span>
                  )}
                </h2>
                {assignment.id ? (
                  <Button
                    variation="secondary"
                    label={t("CORE_COMMON_DONE")}
                    onButtonClick={() => returnSavedAssignmentToTable(index)}
                    style={{ height: "32px" }}
                  />
                ) : (
                  <button onClick={() => deleteAssignment(index)} style={{background: 'none', border: 'none', fontSize: 18, cursor: 'pointer'}}>
                    <CustomDustbinIcon colourFill={"#bc210a"} />
                  </button>
                )}
              </div>
              <FormComposerV2
                key={JSON.stringify({ ...assignment, roles: undefined })}
                defaultValues={assignment}
                config={assignmentsConfig(false)}
                onFormValueChange={(_, formData) => handleAssignmentFormChange(index, _, formData)}
                label={""}
                heading={""}
                cardStyle={{ boxShadow: "none" }}
                submitInForm={false}
              />
              <div style={{ padding: "0 0 20px" }}>
                <div style={{ fontWeight: 700, marginBottom: "8px" }}>{t("ORG_ASSIGNMENT_APPLIES_TO")}</div>
                <AppliesToSelector
                  t={t}
                  value={assignment.roles}
                  // Only roles jurisdiction applies to. Pruning still runs against every held
                  // group, so a saved grant scoped to a hidden role keeps it.
                  options={selectedRoleGroups.filter((group) => isScopedGroup(group, mdmsResponse?.Organisation?.OrgRoles))}
                  onChange={(roles) => setAssignmentRoles(index, roles)}
                />
              </div>
            </div>
          ))
        }
        {!!savedAssignmentsToDisplay?.length ? (
          <Fragment>
            <div
              style={{
                backgroundColor: "white",
              }}
            >
              <div
                className={"health-facility-table-wrapper"}
                style={{
                  margin: "0",
                  overflow: "auto",
                }}
              >
                <Table
                  t={t}
                  customTableWrapperClassName={"user-jurisdictions-table"}
                  data={savedAssignmentsToDisplay}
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
                  totalRecords={totalAssignmentsToDisplay}
                  onPageSizeChange={onPageSizeChange}
                  pageSizeLimit={pageSize}
                />
              </div>
            </div>
          </Fragment>
        ) : (!assignments?.length && createdUser?.orgUserId) && (
          <div style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            height: "200px",
            fontSize: "18px",
            color: "#666"
          }}>
            {t("NO_ASSIGNMENTS_FOUND")}
          </div>
        )}
      </div>
    </div>
  );
};

export default UserForm;
