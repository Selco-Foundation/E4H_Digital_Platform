import { translateOr, useTranslate } from "@/shared";
import { toast } from "@/ui";
import { useState } from "react";
import { useCreateFacility } from "../../hooks/use-save-facility";
import { useVendorOrganisations } from "../../hooks/use-vendors";
import { apiErrorText, duplicateIdentifiers } from "../../utils/fa-errors";
import type { FacilityFormValues, IdentifierField } from "../../utils/facility-form";
import { FacilityDialog } from "./FacilityDialog";
import { FacilityForm } from "./FacilityForm";

interface AddFacilityDialogProps {
  open: boolean;
  onClose: () => void;
}

/** Add Facility. A failed save keeps the form open with what was entered. */
export function AddFacilityDialog({ open, onClose }: AddFacilityDialogProps) {
  const { t } = useTranslate();
  const create = useCreateFacility();
  const { data: vendors } = useVendorOrganisations();
  const [duplicates, setDuplicates] = useState<IdentifierField[]>([]);

  const close = () => {
    setDuplicates([]);
    onClose();
  };

  const save = (values: FacilityFormValues) => {
    create.mutate(values, {
      onSuccess: () => {
        toast.success(translateOr(t, "FACILITY_CREATION_SUCCESS", "Facility created successfully"));
        close();
      },
      onError: (error) => {
        setDuplicates(duplicateIdentifiers(error));
        toast.error(translateOr(t, "FACILITY_CREATION_FAILED", "Failed to create facility"), {
          description:
            apiErrorText(error) ?? translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again."),
        });
      },
    });
  };

  return (
    <FacilityDialog
      open={open}
      title={translateOr(t, "ADD_FACILITY", "Add Facility")}
      isSaving={create.isPending}
      onClose={close}
    >
      {(lookups) => (
        <FacilityForm
          {...lookups}
          vendors={vendors}
          duplicates={duplicates}
          isSaving={create.isPending}
          onSubmit={save}
          onCancel={close}
        />
      )}
    </FacilityDialog>
  );
}
