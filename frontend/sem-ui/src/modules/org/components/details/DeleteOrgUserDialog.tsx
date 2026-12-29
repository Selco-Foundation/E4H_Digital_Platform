import { translateOr, useTranslate } from "@/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  toast,
} from "@/ui";
import { useDeleteOrgUser } from "../../hooks/use-org-user-mutations";
import type { OrgUser } from "../../types/organisation";
import { orgSaveErrorText } from "../../utils/org-errors";

interface DeleteOrgUserDialogProps {
  organisationId: string;
  /** The user to delete; null while the dialog is closed. */
  user: OrgUser | null;
  onClose: () => void;
  onDeleted: () => void;
}

/** Asked before deleting a user: it also stops them logging in. */
export function DeleteOrgUserDialog({ organisationId, user, onClose, onDeleted }: DeleteOrgUserDialogProps) {
  const { t } = useTranslate();
  const remove = useDeleteOrgUser(organisationId);

  const handleConfirm = () => {
    if (!user) return;
    remove.mutate(user, {
      onSuccess: () => {
        toast.success(translateOr(t, "ORGANIZATION_USER_DELETION_SUCCESS", "User deleted successfully"));
        onDeleted();
        onClose();
      },
      onError: (error) => {
        // For example, a user with active or pending assignments can't be deleted.
        toast.error(translateOr(t, "ORGANIZATION_USER_DELETION_FAILED", "Failed to delete user"), {
          description: orgSaveErrorText(t, error),
        });
        onClose();
      },
    });
  };

  return (
    <AlertDialog open={user !== null} onOpenChange={(open) => !open && !remove.isPending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{translateOr(t, "ORG_DELETE_USER_ACTION", "Delete User")}</AlertDialogTitle>
          <AlertDialogDescription className="space-y-2">
            <span className="block font-semibold wrap-anywhere">{user?.name || user?.userName}</span>
            <span className="block">
              {translateOr(
                t,
                "DELETE_ORG_USER_CONFIRMATION_MSG",
                "Are you sure you want to delete this user? They will no longer be able to log in.",
              )}
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>{translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}</AlertDialogCancel>
          <AlertDialogAction
            disabled={remove.isPending}
            onClick={(event) => {
              // Stay open until the request finishes.
              event.preventDefault();
              handleConfirm();
            }}
          >
            {remove.isPending ? translateOr(t, "ORG_DELETING", "Deleting...") : translateOr(t, "CORE_COMMON_DELETE", "Delete")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
