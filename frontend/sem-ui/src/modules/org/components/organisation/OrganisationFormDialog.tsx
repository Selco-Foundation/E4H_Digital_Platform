import { translateOr, useAuthStore, useTranslate } from "@/shared";
import { Dialog, DialogContent, DialogHeader, DialogTitle, cn, toast, DIALOG_CONTENT, DIALOG_TITLE } from "@/ui";
import { useSaveOrganisation } from "../../hooks/use-save-organisation";
import type { Organisation, OrgType } from "../../types/organisation";
import { isOrgPlatformAdmin } from "../../utils/access";
import { orgSaveErrorText } from "../../utils/org-errors";
import type { OrganisationFormValues } from "../../utils/organisation-form";
import { OrganisationForm } from "./OrganisationForm";

interface OrganisationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgType: OrgType;
  /** The organisation to edit; none to add one. */
  organisation?: Organisation;
}

/** Add or Edit Organisation. A failed save keeps the form open with what was typed. */
export function OrganisationFormDialog({ open, onOpenChange, orgType, organisation }: OrganisationFormDialogProps) {
  const { t } = useTranslate();
  const roles = useAuthStore((state) => state.user?.roles);
  const save = useSaveOrganisation(orgType, organisation?.id);

  let title = translateOr(t, "EDIT_ORGANIZATION", "Edit Organisation");
  if (!organisation) {
    title =
      orgType === "PLATFORM"
        ? translateOr(t, "ADD_PLATFORM_ORG", "Add Platform Organisation")
        : translateOr(t, "ADD_VENDOR_ORG", "Add Vendor Organisation");
  }

  const handleSubmit = (values: OrganisationFormValues) => {
    save.mutate(values, {
      onSuccess: () => {
        toast.success(
          organisation
            ? translateOr(t, "ORG_UPDATE_SUCCESS", "Organisation updated successfully")
            : translateOr(t, "ORG_CREATE_SUCCESS", "Organisation created successfully"),
        );
        onOpenChange(false);
      },
      onError: (error) => {
        toast.error(
          organisation
            ? translateOr(t, "ORG_UPDATE_FAILED", "Failed to update organisation")
            : translateOr(t, "ORG_CREATE_FAILED", "Failed to create organisation"),
          { description: orgSaveErrorText(t, error) },
        );
      },
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!save.isPending) {
          onOpenChange(next);
        }
      }}
    >
      <DialogContent aria-describedby={undefined} className={cn(DIALOG_CONTENT, "sm:max-w-2xl")}>
        <DialogHeader className="text-left">
          <DialogTitle className={DIALOG_TITLE}>{title}</DialogTitle>
        </DialogHeader>
        {/* Mounted only while open, so each opening starts from the saved values. */}
        <OrganisationForm
          organisation={organisation}
          canChangeStatus={isOrgPlatformAdmin(roles)}
          isSaving={save.isPending}
          onSubmit={handleSubmit}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
