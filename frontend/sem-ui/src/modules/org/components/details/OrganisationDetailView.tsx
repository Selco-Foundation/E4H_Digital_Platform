import { employeeHomePath, translateOr, useTranslate } from "@/shared";
import { TopBar, LoadingCard, MessageCard } from "@/ui";
import { useOrganisationDetails } from "../../hooks/use-organisations";
import { orgListPath } from "../../utils/paths";
import { OrganisationInfoSection } from "./OrganisationInfoSection";
import { OrgUsersSection } from "./OrgUsersSection";

interface OrganisationDetailViewProps {
  organisationId: string;
  /** `list`: opened from an organisation list, so breadcrumbs lead back to it. `own`: the admin's own organisation. */
  mode: "list" | "own";
}

/** An organisation's details and users, for both the platform admin's page and My Organisation. */
export function OrganisationDetailView({ organisationId, mode }: OrganisationDetailViewProps) {
  const { t } = useTranslate();
  const { data: organisation, isLoading, isError } = useOrganisationDetails(organisationId);

  const home = { label: translateOr(t, "CORE_COMMON_HOME", "Home"), to: employeeHomePath() };
  const title = organisation?.name || translateOr(t, "ORG_DETAILS_SECTION", "Organisation Details");
  const listCrumb = organisation?.orgType
    ? [
        {
          label:
            organisation.orgType === "PLATFORM"
              ? translateOr(t, "ORG_PLATFORM_ORGANIZATIONS", "Platform Organisations")
              : translateOr(t, "ORG_VENDOR_ORGANIZATIONS", "Vendor Organisations"),
          to: orgListPath(organisation.orgType),
        },
      ]
    : [];
  const breadcrumbs =
    mode === "own"
      ? [home, { label: translateOr(t, "ORG_MY_ORGANISATION", "My Organisation") }]
      : [home, ...listCrumb, { label: title }];

  let content;
  if (isLoading) {
    content = (
      <>
        <LoadingCard />
        <LoadingCard />
      </>
    );
  } else if (isError) {
    content = (
      <MessageCard>
        {translateOr(t, "ORG_EDIT_ORG_FETCH_FAILED", "The organisation could not be loaded. Please try again.")}
      </MessageCard>
    );
  } else if (!organisation) {
    content = (
      <MessageCard>{translateOr(t, "ORG_EDIT_ORG_NOT_FOUND", "This organisation could not be found")}</MessageCard>
    );
  } else {
    content = (
      <>
        <OrganisationInfoSection organisation={organisation} />
        {/* Keyed so the search box starts afresh when another organisation opens. */}
        <OrgUsersSection key={organisation.id} organisation={organisation} />
      </>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <TopBar title={title} breadcrumbs={breadcrumbs} />
      {content}
    </div>
  );
}
