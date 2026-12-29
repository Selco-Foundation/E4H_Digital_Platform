import { translateOr, useAuthStore, useBoundaryHierarchy, useTranslate } from "@/shared";
import {
  cn,
  Dialog,
  DIALOG_CONTENT,
  DIALOG_TITLE,
  DialogContent,
  DialogHeader,
  DialogScrim,
  DialogTitle,
  Skeleton,
  toast,
  useBodyScrollLock,
} from "@/ui";
import { useState } from "react";
import { EMAIL_FAILED_TOAST_MS } from "../../constants/config";
import { useOrgRoleGroups } from "../../hooks/use-org-role-groups";
import { useOrgRoles } from "../../hooks/use-org-roles";
import { useSaveOrgUser } from "../../hooks/use-org-user-mutations";
import type { Organisation, OrgUser, OrgUserPayload } from "../../types/organisation";
import { canResetOrgUserPassword } from "../../utils/access";
import { isPasswordOutOfScope, orgSaveErrorText } from "../../utils/org-errors";
import { orgUserSavedMessage } from "../../utils/org-user-form";
import { roleGroupsForOrganisation } from "../../utils/role-groups";
import { OrgUserForm } from "./OrgUserForm";

interface OrgUserFormDialogProps {
  open: boolean;
  onClose: () => void;
  organisation: Organisation;
  /** The user to edit; none to add one. */
  user?: OrgUser;
}

/** Add or Edit User. A failed save keeps the form open with what was entered. */
export function OrgUserFormDialog({ open, onClose, organisation, user }: OrgUserFormDialogProps) {
  const { t } = useTranslate();
  const title = user ? translateOr(t, "EDIT_USER", "Edit User") : translateOr(t, "ADD_USER", "Add User");
  const save = useSaveOrgUser(organisation.id);
  // Not modal, so that the long lists opened from the form can be scrolled; see useBodyScrollLock.
  useBodyScrollLock(open);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !save.isPending && onClose()} modal={false}>
      <DialogScrim open={open} onDismiss={() => {}} />
      <DialogContent
        aria-describedby={undefined}
        className={cn(DIALOG_CONTENT, "sm:max-w-4xl")}
        // A click beside a form this long shouldn't throw away what was entered.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader className="text-left">
          <DialogTitle className={DIALOG_TITLE}>{title}</DialogTitle>
        </DialogHeader>
        {/* Mounted only while open, so each opening starts from the saved values. */}
        <OrgUserFormLoader organisation={organisation} user={user} save={save} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

interface OrgUserFormLoaderProps extends Omit<OrgUserFormDialogProps, "open"> {
  save: ReturnType<typeof useSaveOrgUser>;
}

/**
 * Shows the form once everything it needs has loaded: saving without the roles would drop some of the user's.
 * If the places can't be loaded the form still opens, since the saved assignments can be kept as they are.
 */
function OrgUserFormLoader({ organisation, user, save, onClose }: OrgUserFormLoaderProps) {
  const { t } = useTranslate();
  const caller = useAuthStore((state) => state.user);
  const roleGroups = useOrgRoleGroups();
  const orgRoles = useOrgRoles();
  const hierarchy = useBoundaryHierarchy();
  const [isPasswordRefused, setIsPasswordRefused] = useState(false);

  if (roleGroups.isError || orgRoles.isError) {
    return (
      <p role="alert" className="py-10 text-center text-body-9 text-destructive">
        {translateOr(t, "ORG_USER_FORM_LOAD_FAILED", "The form could not be loaded. Please close it and try again.")}
      </p>
    );
  }
  if (!roleGroups.data || !orgRoles.data || (!hierarchy.data && !hierarchy.isError)) {
    return <Skeleton className="h-64 w-full" />;
  }

  const handleSubmit = (payload: OrgUserPayload) => {
    save.mutate(
      { orgUserId: user?.orgUserId, user: payload },
      {
        onSuccess: (response) => {
          const { message, emailFailed } = orgUserSavedMessage(t, {
            isCreate: !user,
            passwordSent: Boolean(payload.password),
            response,
          });
          if (emailFailed) {
            toast.warning(message, { duration: EMAIL_FAILED_TOAST_MS });
          } else {
            toast.success(message);
          }
          onClose();
        },
        onError: (error) => {
          // The password boxes go, so the other changes can still be saved.
          if (user && isPasswordOutOfScope(error)) {
            setIsPasswordRefused(true);
          }
          toast.error(
            user
              ? translateOr(t, "ORGANIZATION_USER_UPDATION_FAILED", "Failed to update user")
              : translateOr(t, "ORGANIZATION_USER_CREATION_FAILED", "Failed to create user"),
            { description: orgSaveErrorText(t, error) },
          );
        },
      },
    );
  };

  return (
    <OrgUserForm
      user={user}
      roleGroups={roleGroupsForOrganisation(roleGroups.data, organisation)}
      orgRoles={orgRoles.data}
      hierarchy={hierarchy.data ?? {}}
      canSetPassword={!user || (canResetOrgUserPassword(caller, user) && !isPasswordRefused)}
      isSaving={save.isPending}
      onSubmit={handleSubmit}
      onCancel={onClose}
    />
  );
}
