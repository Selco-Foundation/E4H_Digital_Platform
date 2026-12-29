import { employeeHomePath, translateOr, useTranslate } from "@/shared";
import { TopBar, LoadingCard, MessageCard } from "@/ui";
import { OrganisationDetailView } from "../../components/details/OrganisationDetailView";
import { useOwnOrganisationId } from "../../hooks/use-organisations";

/** An `ORG_ADMIN` or `VENDOR_ADMIN`'s own organisation, the only one they can open. */
export function MyOrganisationPage() {
  const { t } = useTranslate();
  const { data: organisationId, isLoading, isError } = useOwnOrganisationId();

  if (organisationId) {
    return <OrganisationDetailView organisationId={organisationId} mode="own" />;
  }

  const title = translateOr(t, "ORG_MY_ORGANISATION", "My Organisation");
  let content;
  if (isLoading) {
    content = <LoadingCard />;
  } else if (isError) {
    content = (
      <MessageCard>
        {translateOr(t, "ORG_EDIT_ORG_FETCH_FAILED", "The organisation could not be loaded. Please try again.")}
      </MessageCard>
    );
  } else {
    content = (
      <MessageCard>{translateOr(t, "ORG_EDIT_ORG_NOT_FOUND", "This organisation could not be found")}</MessageCard>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <TopBar
        title={title}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_HOME", "Home"), to: employeeHomePath() },
          { label: title },
        ]}
      />
      {content}
    </div>
  );
}
