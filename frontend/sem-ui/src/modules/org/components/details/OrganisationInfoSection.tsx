import { translateOr, useTranslate } from "@/shared";
import { BuildingIcon, Button, FormSectionCard, INFO_CARD, INFO_GRID, InfoItem, UserIcon } from "@/ui";
import { useState } from "react";
import type { Organisation } from "../../types/organisation";
import { OrganisationFormDialog } from "../organisation/OrganisationFormDialog";
import { OrgStatusBadge } from "../OrgStatusBadge";

/** An organisation's code, type and status, its point of contact, and the way to edit them. */
export function OrganisationInfoSection({ organisation }: { organisation: Organisation }) {
  const { t } = useTranslate();
  const [isEditing, setIsEditing] = useState(false);

  return (
    <>
      <FormSectionCard
        {...INFO_CARD}
        icon={BuildingIcon}
        title={translateOr(t, "ORG_DETAILS_SECTION", "Organisation Details")}
        action={
          organisation.orgType ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setIsEditing(true)}>
              {translateOr(t, "CORE_COMMON_EDIT", "Edit")}
            </Button>
          ) : null
        }
      >
        <dl className={INFO_GRID}>
          <InfoItem label={translateOr(t, "ORG_NAME", "Organisation Name")} value={organisation.name} />
          <InfoItem label={translateOr(t, "ORG_CODE", "Organisation Code")} value={organisation.code} />
          <InfoItem
            label={translateOr(t, "ORGANIZATION_TYPE", "Organisation Type")}
            value={
              organisation.orgType &&
              translateOr(
                t,
                `ORGANIZATION_TYPE_${organisation.orgType}`,
                organisation.orgType === "PLATFORM" ? "Platform Organisation" : "Vendor Organisation",
              )
            }
          />
          <InfoItem
            label={translateOr(t, "ORGANIZATION_STATUS", "Status")}
            value={<OrgStatusBadge status={organisation.status} />}
          />
        </dl>
      </FormSectionCard>
      <FormSectionCard {...INFO_CARD} icon={UserIcon} title={translateOr(t, "ORG_POC_SECTION", "Point of Contact")}>
        <dl className={INFO_GRID}>
          <InfoItem label={translateOr(t, "ORGANIZATION_POC_NAME", "PoC Name")} value={organisation.pocName} />
          <InfoItem label={translateOr(t, "ORGANIZATION_POC_PHONE", "PoC Contact")} value={organisation.pocPhone} />
          <InfoItem label={translateOr(t, "ORGANIZATION_POC_EMAIL", "PoC Email")} value={organisation.pocEmail} />
          <InfoItem
            label={translateOr(t, "ORGANIZATION_POC_USERNAME", "PoC Username")}
            value={organisation.pocUsername}
          />
        </dl>
      </FormSectionCard>
      {organisation.orgType ? (
        <OrganisationFormDialog
          open={isEditing}
          onOpenChange={setIsEditing}
          orgType={organisation.orgType}
          organisation={organisation}
        />
      ) : null}
    </>
  );
}
