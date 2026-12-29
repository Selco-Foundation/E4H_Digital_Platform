import { fillPlaceholders, translateOr, useTranslate } from "@/shared";
import {
  Button,
  CHECKBOX_CLASS,
  Checkbox,
  DIALOG_CONTENT,
  DIALOG_FOOTER,
  DIALOG_FOOTER_BUTTON,
  DIALOG_TITLE,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  SearchInput,
  Skeleton,
  cn,
  toast,
} from "@/ui";
import { useState } from "react";
import { useUpdateFacilityVendors, useVendorOrganisations } from "../../hooks/use-vendors";
import type { CodeName } from "../../types/facility";
import { apiErrorText } from "../../utils/fa-errors";
import { vendorChanges, withMappedVendors } from "../../utils/vendor-options";
import { ChangesReview } from "../ChangesReview";

interface VendorDialogProps {
  facilityId: string;
  /** The vendors mapped to the facility now. */
  mapped: CodeName[];
  onClose: () => void;
}

/** Picks a facility's vendor organisations, then reviews what changes before saving. */
export function VendorDialog({ facilityId, mapped, onClose }: VendorDialogProps) {
  const { t } = useTranslate();
  const { data: active, isLoading } = useVendorOrganisations();
  const update = useUpdateFacilityVendors(facilityId);
  const [picked, setPicked] = useState(() => mapped.map((vendor) => vendor.code));
  const [search, setSearch] = useState("");
  const [isReviewing, setIsReviewing] = useState(false);

  const vendors = withMappedVendors(active ?? [], mapped);
  const selected = vendors.filter((vendor) => picked.includes(vendor.code));
  const { added, removed } = vendorChanges(mapped, selected);

  const review = () => {
    if (added.length || removed.length) {
      setIsReviewing(true);
    } else {
      onClose();
    }
  };

  const save = () => {
    update.mutate(
      selected.map((vendor) => vendor.code),
      {
        onSuccess: () => {
          toast.success(translateOr(t, "FA_VENDOR_DETAILS_UPDATED", "Vendor details updated"));
          onClose();
        },
        onError: (error) => {
          setIsReviewing(false);
          toast.error(translateOr(t, "FA_VENDOR_DETAILS_UPDATE_FAILED", "Failed to update vendor details"), {
            description:
              apiErrorText(error) ?? translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again."),
          });
        },
      },
    );
  };

  const warnings = [
    ...(removed.length
      ? [
          translateOr(
            t,
            "FA_WARN_VENDOR_REMOVED",
            "Vendors that are removed will no longer see this facility's tickets.",
          ),
        ]
      : []),
    ...(selected.length
      ? []
      : [translateOr(t, "FA_WARN_FACILITY_UNMAPPED", "The facility will have no vendor organisation.")]),
  ];

  return (
    <Dialog open onOpenChange={(next) => !next && !update.isPending && onClose()}>
      <DialogContent aria-describedby={undefined} className={cn(DIALOG_CONTENT, "sm:max-w-xl")}>
        <DialogHeader className="text-left">
          <DialogTitle className={DIALOG_TITLE}>
            {isReviewing
              ? translateOr(t, "FA_CONFIRM_VENDOR_CHANGES", "Confirm vendor changes")
              : translateOr(t, "FA_EDIT_VENDOR_DETAILS", "Edit Vendor Details")}
          </DialogTitle>
        </DialogHeader>
        {isReviewing ? (
          <ChangesReview
            warnings={warnings}
            isSaving={update.isPending}
            onBack={() => setIsReviewing(false)}
            onConfirm={save}
          >
            <VendorNames title={translateOr(t, "FA_VENDORS_ADDED", "Added")} vendors={added} />
            <VendorNames title={translateOr(t, "FA_VENDORS_REMOVED", "Removed")} vendors={removed} />
          </ChangesReview>
        ) : (
          <>
            <p className="text-body-9 text-neutral-600">
              {translateOr(t, "FA_EDIT_VENDOR_DETAILS_DESC", "Pick the vendor organisations that serve this facility.")}
            </p>
            <div className="space-y-3">
              <SearchInput
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label={translateOr(t, "FA_SEARCH_VENDOR_ORGANISATIONS", "Search vendor organisations")}
                placeholder={translateOr(t, "FA_SEARCH_VENDOR_ORGANISATIONS", "Search vendor organisations")}
              />
              <p className="text-body-12 text-neutral-500" aria-live="polite">
                {fillPlaceholders(translateOr(t, "FA_VENDOR_ORGANISATIONS_SELECTED", "{{count}} selected"), {
                  count: selected.length,
                })}
              </p>
              {isLoading ? (
                <Skeleton className="h-60 w-full" />
              ) : (
                <VendorCheckboxes vendors={vendors} search={search} picked={picked} onChange={setPicked} />
              )}
            </div>
            <DialogFooter className={DIALOG_FOOTER}>
              <Button type="button" variant="outline" size="lg" className={DIALOG_FOOTER_BUTTON} onClick={onClose}>
                {translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}
              </Button>
              <Button type="button" size="lg" className={DIALOG_FOOTER_BUTTON} onClick={review}>
                {translateOr(t, "CORE_COMMON_SAVE", "Save")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface VendorCheckboxesProps {
  vendors: CodeName[];
  search: string;
  picked: string[];
  onChange: (picked: string[]) => void;
}

/** The vendors whose name or code matches the search. */
function VendorCheckboxes({ vendors, search, picked, onChange }: VendorCheckboxesProps) {
  const { t } = useTranslate();
  const term = search.trim().toLowerCase();
  const visible = vendors.filter(({ code, name }) => [code, name].some((text) => text.toLowerCase().includes(term)));

  return (
    <div className="h-60 overflow-y-auto rounded-sm border border-neutral-300 p-2">
      {visible.length ? (
        <ul>
          {visible.map(({ code, name }) => (
            <li key={code}>
              <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-body-9 text-neutral-950 hover:bg-primary-50">
                <Checkbox
                  className={CHECKBOX_CLASS}
                  checked={picked.includes(code)}
                  onCheckedChange={(checked) =>
                    onChange(checked === true ? [...picked, code] : picked.filter((entry) => entry !== code))
                  }
                />
                <span className="wrap-anywhere">{name}</span>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-2 py-1.5 text-body-9 text-neutral-500">
          {translateOr(t, "FA_NO_VENDOR_ORGANISATIONS_FOUND", "No vendor organisations found")}
        </p>
      )}
    </div>
  );
}

function VendorNames({ title, vendors }: { title: string; vendors: CodeName[] }) {
  if (!vendors.length) {
    return null;
  }
  return (
    <section>
      <h3 className="text-body-10 text-neutral-950">{title}</h3>
      <ul className="mt-1 list-disc pl-5 text-body-9 text-neutral-900">
        {vendors.map((vendor) => (
          <li key={vendor.code}>{vendor.name}</li>
        ))}
      </ul>
    </section>
  );
}
