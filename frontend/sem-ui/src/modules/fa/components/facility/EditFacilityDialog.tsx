import { fillPlaceholders, translateOr, useTranslate } from "@/shared";
import { toast } from "@/ui";
import { useNavigate } from "@tanstack/react-router";
import type { TFunction } from "i18next";
import { useState } from "react";
import { useUpdateFacility } from "../../hooks/use-save-facility";
import type { FacilityRecord } from "../../types/facility";
import { apiErrorText, duplicateIdentifiers } from "../../utils/fa-errors";
import { facilityEdit, type FacilityChange, type FacilityEdit } from "../../utils/facility-edit";
import { toFacilityFormValues, type FacilityFormValues, type IdentifierField } from "../../utils/facility-form";
import { boundaryName } from "../../utils/facility-list";
import { facilitiesPath } from "../../utils/paths";
import { ChangesReview } from "../ChangesReview";
import { FacilityDialog } from "./FacilityDialog";
import { FacilityForm } from "./FacilityForm";

interface EditFacilityDialogProps {
  open: boolean;
  onClose: () => void;
  facility: FacilityRecord;
}

interface PendingEdit {
  values: FacilityFormValues;
  edit: FacilityEdit;
}

/** The knock-on effects to warn about before saving. */
function editWarnings(t: TFunction, { loginChange, newBlock }: FacilityEdit): string[] {
  const warnings: string[] = [];
  if (loginChange?.to) {
    warnings.push(
      fillPlaceholders(
        translateOr(
          t,
          "FA_WARN_POC_LOGIN_CHANGES",
          "The PoC's login username will change from {{from}} to {{to}}.",
        ),
        { from: loginChange.from || "-", to: loginChange.to },
      ),
    );
  } else if (loginChange) {
    warnings.push(translateOr(t, "FA_WARN_POC_LOGIN_REMOVED", "The PoC will no longer be able to log in."));
  }
  if (newBlock) {
    warnings.push(
      translateOr(
        t,
        "FA_WARN_FACILITY_MOVES",
        "The facility, its tickets and its users' jurisdictions will move to the new block.",
      ),
    );
  }
  return warnings;
}

/**
 * Edit Facility. A change to an identifier (which the PoC signs in with) or to the block is reviewed
 * before saving; anything else saves straight away.
 */
export function EditFacilityDialog({ open, onClose, facility }: EditFacilityDialogProps) {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const update = useUpdateFacility(facility);
  const [pending, setPending] = useState<PendingEdit | null>(null);
  const [duplicates, setDuplicates] = useState<IdentifierField[]>([]);

  const close = () => {
    setPending(null);
    setDuplicates([]);
    onClose();
  };

  const save = ({ values, edit }: PendingEdit) => {
    update.mutate(
      { values, newBlock: edit.newBlock },
      {
        onSuccess: () => {
          close();
          if (values.isOperational === "NO") {
            // As in installation-ui, closing down a facility leads back to the list.
            navigate({ to: facilitiesPath() }).catch(() => {});
            return;
          }
          toast.success(translateOr(t, "FACILITY_UPDATION_SUCCESS", "Facility updated successfully"));
        },
        onError: (error) => {
          setPending(null);
          setDuplicates(duplicateIdentifiers(error));
          toast.error(translateOr(t, "FACILITY_UPDATION_FAILED", "Failed to update facility"), {
            description:
              apiErrorText(error) ?? translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again."),
          });
        },
      },
    );
  };

  const handleSubmit = (values: FacilityFormValues) => {
    const next = { values, edit: facilityEdit(toFacilityFormValues(facility), values) };
    if (next.edit.changes.length) {
      setPending(next);
    } else {
      save(next);
    }
  };

  return (
    <FacilityDialog
      open={open}
      title={
        pending
          ? translateOr(t, "FA_CONFIRM_FACILITY_CHANGES", "Confirm changes")
          : translateOr(t, "EDIT_FACILITY", "Edit Facility")
      }
      isSaving={update.isPending}
      onClose={close}
    >
      {(lookups) => (
        <>
          {/* Hidden, not removed, during the review, so Back finds everything as it was typed. */}
          <div className={pending ? "hidden" : "min-w-0"}>
            <FacilityForm
              {...lookups}
              facility={facility}
              duplicates={duplicates}
              isSaving={update.isPending}
              onSubmit={handleSubmit}
              onCancel={close}
            />
          </div>
          {pending ? (
            <ChangesReview
              description={translateOr(
                t,
                "FA_CONFIRM_FACILITY_CHANGES_DESC",
                "Check these changes before saving them.",
              )}
              warnings={editWarnings(t, pending.edit)}
              isSaving={update.isPending}
              onBack={() => setPending(null)}
              onConfirm={() => save(pending)}
            >
              <ChangesTable changes={pending.edit.changes} />
            </ChangesReview>
          ) : null}
        </>
      )}
    </FacilityDialog>
  );
}

function ChangesTable({ changes }: { changes: FacilityChange[] }) {
  const { t } = useTranslate();
  const labels: Record<FacilityChange["field"], string> = {
    hfrId: translateOr(t, "FACILITY_HFR_ID", "HFR ID"),
    ninId: translateOr(t, "FACILITY_NIN_ID", "NIN ID"),
    pocUsername: translateOr(t, "FACILITY_POC_USERNAME", "PoC Username"),
    district: translateOr(t, "CS_DISTRICT", "District"),
    block: translateOr(t, "CS_BLOCK", "Block"),
  };
  const isPlace = (field: FacilityChange["field"]) => field === "district" || field === "block";
  const shown = (field: FacilityChange["field"], value: string) => (isPlace(field) ? boundaryName(t, value) : value);
  const headerCell = "px-3 py-2 text-left text-body-13 text-neutral-950";
  const cell = "px-3 py-2 wrap-anywhere";

  return (
    <table className="w-full table-fixed border-collapse text-body-9 text-neutral-900">
      <thead>
        <tr>
          <th className={headerCell}>{translateOr(t, "FA_FIELD", "Field")}</th>
          <th className={headerCell}>{translateOr(t, "FA_CURRENT_VALUE", "Current value")}</th>
          <th className={headerCell}>{translateOr(t, "FA_NEW_VALUE", "New value")}</th>
        </tr>
      </thead>
      <tbody>
        {changes.map(({ field, from, to }) => (
          <tr key={field} className="odd:bg-primary-50">
            <td className={cell}>{labels[field]}</td>
            <td className={cell}>
              {from ? shown(field, from) : translateOr(t, "CORE_COMMON_NOT_APPLICABLE", "N/A")}
            </td>
            <td className={cell}>{to ? shown(field, to) : translateOr(t, "FA_VALUE_CLEARED", "Cleared")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
