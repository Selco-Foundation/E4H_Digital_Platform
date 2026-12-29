import { translateOr, useTranslate } from "@/shared";
import { Button, FormSectionCard, HandshakeIcon, INFO_CARD, InfoItem, Skeleton } from "@/ui";
import { useState } from "react";
import { useFacilityVendors } from "../../hooks/use-vendors";
import { VendorDialog } from "./VendorDialog";

/**
 * The vendor organisations mapped to a facility. Edited apart from the facility, because they decide
 * who can see its tickets.
 */
export function VendorSection({ facilityId }: { facilityId: string }) {
  const { t } = useTranslate();
  const { data: vendors, isError } = useFacilityVendors(facilityId);
  const [isEditing, setIsEditing] = useState(false);

  let value;
  if (vendors) {
    value = vendors.length ? (
      <ul className="space-y-1">
        {vendors.map((vendor) => (
          <li key={vendor.code}>{vendor.name}</li>
        ))}
      </ul>
    ) : (
      translateOr(t, "FA_VENDOR_NOT_MAPPED", "Not mapped")
    );
  } else if (isError) {
    // Not "Not mapped": there may be vendors, they just couldn't be read.
    value = (
      <span className="text-destructive">
        {translateOr(t, "FA_VENDOR_DETAILS_LOAD_FAILED", "Vendor details could not be loaded")}
      </span>
    );
  } else {
    value = <Skeleton className="h-5 w-48" />;
  }

  return (
    <FormSectionCard
      {...INFO_CARD}
      icon={HandshakeIcon}
      title={translateOr(t, "FA_VENDOR_DETAILS", "Vendor Details")}
      action={
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!vendors || isError}
          onClick={() => setIsEditing(true)}
        >
          {translateOr(t, "CORE_COMMON_EDIT", "Edit")}
        </Button>
      }
    >
      <dl>
        <InfoItem label={translateOr(t, "FA_VENDOR_ORGANISATIONS", "Vendor Organisations")} value={value} />
      </dl>
      {isEditing && vendors ? (
        <VendorDialog facilityId={facilityId} mapped={vendors} onClose={() => setIsEditing(false)} />
      ) : null}
    </FormSectionCard>
  );
}
