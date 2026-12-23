import { translateOr, useTranslate } from "@/shared";
import { Button, Pagination, PlusIcon, Skeleton } from "@/ui";
import { useState } from "react";
import { useProjectPlans } from "../../hooks/use-project-plans";
import type { PlanKind, PlanListItem } from "../../types/plan";
import { PlanCardList } from "./PlanCardList";
import { PlanTable, type PlanLink } from "./PlanTable";

const PAGE_SIZE = 10;
// No "Items per Page", as on My Projects. Hidden here so the shared Pagination is unchanged.
const NO_PAGE_SIZE = "[&_div:has(>label[for=pagination-page-size])]:hidden [&>div]:justify-end";

export interface PlanSectionProps {
  kind: PlanKind;
  projectId: string;
  heading: string;
  addLabel: string;
  /** Plans can only be added once the project has left draft, as in installation-ui. */
  canAdd: boolean;
  onAdd: () => void;
  nameLabel: string;
  statusLabel: string;
  emptyText: string;
  linkFor: (plan: PlanListItem) => PlanLink;
}

/** One kind of the project's plans: its heading and Add button over the list, 10 a page. */
export function PlanSection({
  kind,
  projectId,
  heading,
  addLabel,
  canAdd,
  onAdd,
  nameLabel,
  statusLabel,
  emptyText,
  linkFor,
}: PlanSectionProps) {
  const { t } = useTranslate();
  const [pageOffset, setPageOffset] = useState(0);
  const { data, isLoading, isError } = useProjectPlans(kind, projectId, { pageOffset, pageSize: PAGE_SIZE });
  const plans = data?.plans ?? [];

  const message = (text: string) => (
    <div className="rounded-xl bg-neutral-25 px-6 py-16 text-center text-body-9 text-neutral-500 shadow-default">
      {text}
    </div>
  );

  let list;
  if (isLoading) {
    list = (
      <div className="rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
        <Skeleton className="h-24 w-full" />
      </div>
    );
  } else if (isError) {
    list = message(translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results"));
  } else if (plans.length === 0) {
    list = message(emptyText);
  } else {
    // Phones get one card per plan instead of the wide table.
    list = (
      <>
        <div className="hidden md:block">
          <PlanTable kind={kind} plans={plans} nameLabel={nameLabel} statusLabel={statusLabel} linkFor={linkFor} />
        </div>
        <div className="md:hidden">
          <PlanCardList kind={kind} plans={plans} statusLabel={statusLabel} linkFor={linkFor} />
        </div>
      </>
    );
  }

  return (
    <section className="space-y-4" aria-label={heading}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-body-5 text-neutral-950">{heading}</h2>
        {/* Secondary Medium button. */}
        <Button type="button" variant="outline" size="lg" disabled={!canAdd} onClick={onAdd}>
          <PlusIcon aria-hidden="true" />
          {addLabel}
        </Button>
      </div>
      {list}
      <div className={NO_PAGE_SIZE}>
        <Pagination
          currentPage={Math.floor(pageOffset / PAGE_SIZE)}
          totalRecords={data?.totalCount ?? 0}
          pageSizeLimit={PAGE_SIZE}
          onNextPage={() => setPageOffset(pageOffset + PAGE_SIZE)}
          onPrevPage={() => setPageOffset(Math.max(0, pageOffset - PAGE_SIZE))}
          onPageChange={(page) => setPageOffset(page * PAGE_SIZE)}
          onPageSizeChange={() => undefined}
        />
      </div>
    </section>
  );
}
