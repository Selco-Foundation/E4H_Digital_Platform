import { translateOr, useAuthStore, useTranslate } from "@/shared";
import { Button, RecordList, type RecordColumn } from "@/ui";
import type { OrgRoleGroup, OrgUser } from "../../types/organisation";
import { canManageOrgUser } from "../../utils/access";
import { heldRoleGroups } from "../../utils/role-groups";
import { RoleBadge } from "../RoleBadge";

interface OrgUserTableProps {
  users: OrgUser[];
  /** The organisation's own role groups, used to name each user's roles. */
  roleGroups: OrgRoleGroup[];
  onEdit: (user: OrgUser) => void;
  onDelete: (user: OrgUser) => void;
}

/** An organisation's users, with Edit and Delete for those the admin may manage. */
export function OrgUserTable({ users, roleGroups, onEdit, onDelete }: OrgUserTableProps) {
  const { t } = useTranslate();
  const callerRoles = useAuthStore((state) => state.user?.roles);

  const columns: RecordColumn<OrgUser>[] = [
    { key: "name", header: translateOr(t, "ORG_USER_NAME", "Name"), width: "16%", text: (user) => user.name },
    { key: "userName", header: translateOr(t, "ORG_USER_USERNAME", "Username"), width: "15%", text: (user) => user.userName },
    { key: "mobile", header: translateOr(t, "ORG_USER_CONTACT", "Contact"), width: "13%", text: (user) => user.mobileNumber },
    { key: "email", header: translateOr(t, "ORG_USER_EMAIL", "Email"), width: "19%", text: (user) => user.emailId },
    {
      key: "roles",
      header: translateOr(t, "ORG_USER_ROLES", "Roles"),
      width: "18%",
      render: (user) => {
        const groups = heldRoleGroups(roleGroups, user.roleCodes);
        return groups.length ? (
          <div className="flex flex-wrap gap-1">
            {groups.map((group) => (
              <RoleBadge key={group.code ?? group.name} name={group.name} />
            ))}
          </div>
        ) : (
          "-"
        );
      },
    },
  ];

  return (
    <RecordList
      rows={users}
      columns={columns}
      rowKey={(user) => user.orgUserId}
      actions={{
        header: translateOr(t, "ORG_USER_ACTIONS", "Actions"),
        width: "19%",
        render: (user) =>
          canManageOrgUser(callerRoles, user) ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="max-md:flex-1"
                aria-label={`${translateOr(t, "EDIT_USER", "Edit User")} ${user.name ?? ""}`.trim()}
                onClick={() => onEdit(user)}
              >
                {translateOr(t, "CORE_COMMON_EDIT", "Edit")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="max-md:flex-1"
                aria-label={`${translateOr(t, "ORG_DELETE_USER_ACTION", "Delete User")} ${user.name ?? ""}`.trim()}
                onClick={() => onDelete(user)}
              >
                {translateOr(t, "CORE_COMMON_DELETE", "Delete")}
              </Button>
            </div>
          ) : (
            "-"
          ),
      }}
    />
  );
}
