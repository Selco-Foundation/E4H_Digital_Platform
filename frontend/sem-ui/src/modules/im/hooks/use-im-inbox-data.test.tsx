import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore, useJurisdictionStore } from "@/shared";
import { useImInboxData, useImInboxSummary } from "./use-im-inbox-data";

vi.mock("../services/inbox", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../services/inbox")>();
  return { ...actual, searchInbox: vi.fn() };
});

import { searchInbox } from "../services/inbox";

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { wrapper, queryClient };
}

const resolverUser = { uuid: "user-1", roles: [{ code: "COMPLAINT_RESOLVER" }] };
const crmUser = { uuid: "user-2", roles: [{ code: "COMPLAINT_ASSESSOR" }] };
const noAccessUser = { uuid: "user-3", roles: [{ code: "OTHER" }] };

beforeEach(() => {
  vi.mocked(searchInbox).mockReset();
  useJurisdictionStore.setState({ boundaries: null });
});

afterEach(() => {
  useAuthStore.setState({ accessToken: null, employeeTenantId: null, user: null });
  useJurisdictionStore.setState({ boundaries: null, hrmsUser: null });
});

describe("useImInboxSummary", () => {
  it.each([
    ["missing accessToken", { accessToken: null, employeeTenantId: "tenant-1", user: resolverUser }],
    ["missing employeeTenantId", { accessToken: "token-1", employeeTenantId: null, user: resolverUser }],
    ["user lacks IM access", { accessToken: "token-1", employeeTenantId: "tenant-1", user: noAccessUser }],
  ])("never calls searchInbox when %s", async (_label, state) => {
    useAuthStore.setState(state);
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useImInboxSummary(), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(true));
    expect(result.current.fetchStatus).toBe("idle");
    expect(searchInbox).not.toHaveBeenCalled();
  });

  it("scopes the search to the assignee for an assignee-scoped role and defaults jurisdiction when there are no boundaries", async () => {
    useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "tenant-1", user: resolverUser });
    vi.mocked(searchInbox).mockResolvedValue({
      items: [],
      totalCount: 8,
      nearingSlaCount: 2,
      statusMap: [
        { statusid: "RESOLVED", count: 3 },
        { statusid: "PENDING_FOR_RESOLUTION", count: 5 },
      ],
    });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useImInboxSummary(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(searchInbox).toHaveBeenCalledWith(
      "tenant-1",
      { country: ["-"] },
      {
        limit: 10,
        offset: 0,
        services: ["LivelihoodIncident"],
        sortOrder: "DESC",
        assignee: "user-1",
      },
      "token-1",
      resolverUser,
    );
    expect(result.current.data).toEqual({
      totalCount: 8,
      nearingSlaCount: 2,
      resolvedCount: 3,
      statusMap: [
        { statusid: "RESOLVED", count: 3 },
        { statusid: "PENDING_FOR_RESOLUTION", count: 5 },
      ],
    });
  });

  it("omits the assignee scope and uses the jurisdiction store's boundaries for a non-assignee-scoped role", async () => {
    useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "tenant-1", user: crmUser });
    useJurisdictionStore.setState({ boundaries: { district: ["D1"] } });
    vi.mocked(searchInbox).mockResolvedValue({ items: [], totalCount: 0, statusMap: [] });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useImInboxSummary(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(searchInbox).toHaveBeenCalledWith(
      "tenant-1",
      { district: ["D1"] },
      { limit: 10, offset: 0, services: ["LivelihoodIncident"], sortOrder: "DESC" },
      "token-1",
      crmUser,
    );
    expect(result.current.data).toMatchObject({ totalCount: 0, resolvedCount: 0 });
  });
});

describe("useImInboxData", () => {
  const SLA_MS_PER_DAY = 8 * 60 * 60 * 1000;
  const complainant = { uuid: "user-4", roles: [{ code: "EMPLOYEE" }, { code: "COMPLAINANT" }] };

  it.each([
    ["missing accessToken", { accessToken: null, employeeTenantId: "tenant-1", user: resolverUser }],
    ["missing employeeTenantId", { accessToken: "token-1", employeeTenantId: null, user: resolverUser }],
    ["user lacks IM access", { accessToken: "token-1", employeeTenantId: "tenant-1", user: noAccessUser }],
  ])("never calls searchInbox when %s", async (_label, state) => {
    useAuthStore.setState(state);
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useImInboxData({}), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(true));
    expect(result.current.fetchStatus).toBe("idle");
    expect(searchInbox).not.toHaveBeenCalled();
  });

  it("searches E4H Incident tickets without a jurisdiction and maps the response to rows", async () => {
    useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "tenant-1", user: resolverUser });
    vi.mocked(searchInbox).mockResolvedValue({
      items: [
        {
          businessObject: {
            incident: {
              incidentId: "KA-1",
              incidentType: "Battery",
              incidentSubType: "NotCharging",
              applicationStatus: "PENDINGRESOLUTION",
              tenantId: "ka",
              boundary: { facilityCode: "FAC_1" },
            },
            slaRemaining: 2 * SLA_MS_PER_DAY,
            currentOwner: "Selco Solar",
          },
          ProcessInstance: { assignes: [{ uuid: "user-1" }] },
        },
      ],
      totalCount: 1,
      statusMap: [{ statusid: "PENDINGRESOLUTION", count: 1 }],
    });
    const { wrapper } = createWrapper();

    const { result } = renderHook(
      () =>
        useImInboxData({
          limit: 5,
          offset: 10,
          nearingSLA: true,
          applicationNumber: "KA-1",
          filters: { pgrQuery: { applicationStatus: "PENDINGRESOLUTION" } },
        }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(searchInbox).toHaveBeenCalledWith(
      "tenant-1",
      undefined,
      {
        limit: 5,
        offset: 10,
        nearingSLA: true,
        services: ["Incident"],
        sortOrder: "DESC",
        applicationStatus: "PENDINGRESOLUTION",
        applicationNumber: "KA-1",
      },
      "token-1",
      resolverUser,
      true,
    );
    expect(result.current.data).toEqual({
      total: 1,
      statusArray: [{ statusid: "PENDINGRESOLUTION", count: 1 }],
      combinedRes: [
        {
          incidentId: "KA-1",
          incidentType: "Battery",
          incidentSubType: "NotCharging",
          status: "PENDINGRESOLUTION",
          facility: "Boundary_FAC_1",
          taskOwner: "Selco Solar",
          sla: "2",
          tenantId: "ka",
          potentialDuplicate: false,
        },
      ],
    });
  });

  it("opens on all tickets for a complainant-only user", async () => {
    useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "tenant-1", user: complainant });
    vi.mocked(searchInbox).mockResolvedValue({ items: [], totalCount: 0 });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useImInboxData({ limit: 10, offset: 0 }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(searchInbox).mock.calls[0][5]).toBe(false);
  });

  it("follows the tab the user picked over the role default", async () => {
    useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "tenant-1", user: resolverUser });
    vi.mocked(searchInbox).mockResolvedValue({ items: [], totalCount: 0 });
    const { wrapper } = createWrapper();

    const { result } = renderHook(
      () => useImInboxData({ limit: 10, offset: 0, filters: { wfFilters: { assignedToMe: false } } }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(searchInbox).mock.calls[0][5]).toBe(false);
  });

  it("never sends an assignee alongside assigned-to-me", async () => {
    useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "tenant-1", user: resolverUser });
    vi.mocked(searchInbox).mockResolvedValue({ items: [], totalCount: 0 });
    const { wrapper } = createWrapper();

    const { result } = renderHook(
      () => useImInboxData({ limit: 10, offset: 0, filters: { wfQuery: { assignee: "someone" } } }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const [, , filters, , , assignedToMe] = vi.mocked(searchInbox).mock.calls[0];
    expect(assignedToMe).toBe(true);
    expect(filters.assignee).toBeUndefined();
  });
});
