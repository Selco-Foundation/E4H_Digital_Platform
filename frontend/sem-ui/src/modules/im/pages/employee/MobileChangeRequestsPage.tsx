import {
  employeeHomePath,
  mobileChangeErrorMessage,
  translateOr,
  useAuthStore,
  useTranslate,
  type MobileChangeRequestView,
} from "@/shared";
import { Button, Pagination, Skeleton, toast, TopBar } from "@/ui";
import { useEffect, useState, type ReactNode } from "react";
import { UnderlineTabs } from "../../components/common/UnderlineTabs";
import { MobileChangeDecisionDialog } from "../../components/mobile-change/MobileChangeDecisionDialog";
import {
  MobileChangeRequestCardList,
  MobileChangeRequestTable,
} from "../../components/mobile-change/MobileChangeRequestList";
import { useMobileChangeDecision } from "../../hooks/use-mobile-change-decision";
import { useMobileChangeQueue } from "../../hooks/use-mobile-change-queue";
import { canReviewMobileChanges } from "../../utils/access";
import {
  DEFAULT_MOBILE_CHANGE_PAGE_SIZE,
  DEFAULT_MOBILE_CHANGE_TAB,
  emptyText,
  fillPlaceholders,
  MOBILE_CHANGE_TABS,
  statusFilterFor,
  tabLabel,
  type MobileChangeDecision,
  type MobileChangeTab,
} from "../../utils/mobile-change-review";

/** micro-ui shows its toasts for 5 seconds. */
const TOAST_DURATION_MS = 5000;

/**
 * The CRM's queue of registered-mobile-number change requests (micro-ui's MobileChangeRequests):
 * status tabs, a paged list, and Approve / Reject on pending requests. Only a CRM
 * (COMPLAINT_ASSESSOR) reaches it: the route is guarded and the backend checks again.
 */
export function MobileChangeRequestsPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const isCrm = canReviewMobileChanges(user?.roles);

  const [tab, setTab] = useState<MobileChangeTab>(DEFAULT_MOBILE_CHANGE_TAB);
  const [pageSize, setPageSize] = useState(DEFAULT_MOBILE_CHANGE_PAGE_SIZE);
  const [pageOffset, setPageOffset] = useState(0);
  const [pending, setPending] = useState<{
    decision: MobileChangeDecision;
    request: MobileChangeRequestView;
  } | null>(null);

  const { data, isLoading, isError, refetch } = useMobileChangeQueue(
    { status: statusFilterFor(tab), limit: pageSize, offset: pageOffset },
    { enabled: isCrm },
  );
  const decide = useMobileChangeDecision();

  const requests = data?.requests ?? [];
  const totalCount = data?.totalCount ?? 0;

  // Deciding the last request on a page can leave us on a page that no longer exists: step back.
  useEffect(() => {
    if (data && pageOffset > 0 && data.requests.length === 0) {
      setPageOffset(Math.max(0, pageOffset - pageSize));
    }
  }, [data, pageOffset, pageSize]);

  // Changing the tab or the page size always starts again from the first page.
  const changeTab = (next: MobileChangeTab) => {
    setTab(next);
    setPageOffset(0);
  };

  const confirmDecision = (comment: string) => {
    const id = pending?.request.id;
    if (!pending || !id) {
      return;
    }
    const { decision } = pending;
    decide.mutate(
      { decision, id, comment: comment || undefined },
      {
        onSuccess: () => {
          setPending(null);
          toast.success(
            decision === "APPROVE"
              ? translateOr(
                  t,
                  "MOBILE_CHANGE_APPROVED_TOAST",
                  "Request approved. The registered mobile number has been updated",
                )
              : translateOr(t, "MOBILE_CHANGE_REJECTED_TOAST", "Request rejected"),
            { duration: TOAST_DURATION_MS },
          );
        },
        onError: (error) => {
          // e.g. NOT_PENDING when another CRM got there first: the list refetches itself, show why.
          setPending(null);
          toast.error(mobileChangeErrorMessage(error, t), { duration: TOAST_DURATION_MS });
        },
      },
    );
  };

  const message = (text: string, action?: ReactNode) => (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-neutral-200 bg-neutral-25 px-6 py-16 text-center text-body-9 text-neutral-500 shadow-default">
      <p>{text}</p>
      {action}
    </div>
  );

  let content;
  if (isLoading) {
    content = (
      <div className="rounded-xl border border-neutral-200 bg-neutral-25 p-4 shadow-default">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  } else if (isError) {
    content = message(
      translateOr(t, "MOBILE_CHANGE_CRM_LOAD_ERROR", "Could not load the requests. Please try again"),
      <Button type="button" variant="outline" size="lg" onClick={refetch}>
        {translateOr(t, "MOBILE_CHANGE_CRM_RETRY", "Retry")}
      </Button>,
    );
  } else if (requests.length === 0) {
    content = message(emptyText(t, tab));
  } else {
    content = (
      <>
        <div className="hidden md:block">
          <MobileChangeRequestTable
            requests={requests}
            tab={tab}
            onDecide={(decision, request) => setPending({ decision, request })}
          />
        </div>
        <div className="md:hidden">
          <MobileChangeRequestCardList
            requests={requests}
            onDecide={(decision, request) => setPending({ decision, request })}
          />
        </div>
      </>
    );
  }

  const currentPage = Math.floor(pageOffset / pageSize);
  const title = translateOr(t, "MOBILE_CHANGE_CRM_TITLE", "Mobile Number Change Requests");

  return (
    <div className="space-y-4 md:space-y-6">
      <TopBar
        title={title}
        breadcrumbs={[
          { label: translateOr(t, "CS_COMMON_HOME", "Home"), to: employeeHomePath() },
          { label: title },
        ]}
        actions={
          data ? (
            <span className="text-body-9 text-neutral-600">
              {fillPlaceholders(translateOr(t, "MOBILE_CHANGE_CRM_TOTAL", "Total: {{count}}"), {
                count: totalCount,
              })}
            </span>
          ) : null
        }
      />

      <UnderlineTabs
        tabs={MOBILE_CHANGE_TABS.map((value) => ({ value, label: tabLabel(t, value) }))}
        value={tab}
        onValueChange={changeTab}
        ariaLabel={title}
      />

      {content}

      {!isLoading && !isError && requests.length > 0 ? (
        <Pagination
          currentPage={currentPage}
          totalRecords={totalCount}
          pageSizeLimit={pageSize}
          onNextPage={() => setPageOffset(pageOffset + pageSize)}
          onPrevPage={() => setPageOffset(Math.max(0, pageOffset - pageSize))}
          onPageChange={(page) => setPageOffset(page * pageSize)}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPageOffset(0);
          }}
        />
      ) : null}

      {pending ? (
        <MobileChangeDecisionDialog
          decision={pending.decision}
          request={pending.request}
          isSubmitting={decide.isPending}
          onConfirm={confirmDecision}
          onClose={() => setPending(null)}
        />
      ) : null}
    </div>
  );
}
