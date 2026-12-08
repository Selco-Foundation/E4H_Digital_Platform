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

  it("asks for E4H tickets assigned to the user and counts resolved and closed tickets", async () => {
    useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "tenant-1", user: resolverUser });
    vi.mocked(searchInbox).mockResolvedValue({
      items: [],
      totalCount: 8,
      nearingSlaCount: 2,
      statusMap: [
        { statusid: "RESOLVED", count: 3 },
        { statusid: "CLOSEDAFTERRESOLUTION", count: 1 },
        { statusid: "PENDINGRESOLUTION", count: 4 },
      ],
    });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useImInboxSummary(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchInbox).toHaveBeenCalledWith(
      "tenant-1",
      undefined,
      { limit: 10, offset: 0, services: ["Incident"], sortOrder: "DESC" },
      "token-1",
      resolverUser,
      true,
    );
    expect(result.current.data).toEqual({ totalCount: 8, nearingSlaCount: 2, resolvedCount: 4 });
  });

  it("counts a facility user's By Me tickets, as their inbox opens on", async () => {
    const complainant = { uuid: "user-5", roles: [{ code: "COMPLAINANT" }] };
    useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "tenant-1", user: complainant });
    vi.mocked(searchInbox).mockResolvedValue({ items: [], totalCount: 0, statusMap: [] });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useImInboxSummary(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(searchInbox).mock.calls[0][2]).toMatchObject({ reporterType: "HCR" });
    expect(vi.mocked(searchInbox).mock.calls[0][5]).toBe(false);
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
          status: "PENDINGRESOLUTION",
          sla: "2",
          tenantId: "ka",
          potentialDuplicate: false,
        },
      ],
    });
  });

  it("opens a facility user on their By Me tickets, not only assigned ones", async () => {
    useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "tenant-1", user: complainant });
    vi.mocked(searchInbox).mockResolvedValue({ items: [], totalCount: 0 });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useImInboxData({ limit: 10, offset: 0 }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(searchInbox).mock.calls[0][2]).toMatchObject({ reporterType: "HCR" });
    expect(vi.mocked(searchInbox).mock.calls[0][5]).toBe(false);
  });

  it("follows the reporter tab a facility user picked", async () => {
    useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "tenant-1", user: complainant });
    vi.mocked(searchInbox).mockResolvedValue({ items: [], totalCount: 0 });
    const { wrapper } = createWrapper();

    const { result } = renderHook(
      () => useImInboxData({ limit: 10, offset: 0, filters: { pgrQuery: { reporterType: "RMS" } } }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(searchInbox).mock.calls[0][2]).toMatchObject({ reporterType: "RMS" });
  });

  it("sends no reporter type for other roles", async () => {
    useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "tenant-1", user: resolverUser });
    vi.mocked(searchInbox).mockResolvedValue({ items: [], totalCount: 0 });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useImInboxData({ limit: 10, offset: 0 }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(searchInbox).mock.calls[0][2].reporterType).toBeUndefined();
  });

  it.each([
    ["a CRM user", "COMPLAINT_ASSESSOR"],
    ["a State SPOC", "COMPLAINT_FACILITATOR_1"],
    ["a viewer", "VIEWER"],
  ])("lists only the tickets assigned to %s", async (_label, code) => {
    const user = { uuid: "user-6", roles: [{ code: "EMPLOYEE" }, { code }] };
    useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "tenant-1", user });
    vi.mocked(searchInbox).mockResolvedValue({ items: [], totalCount: 0 });
    const { wrapper } = createWrapper();

    const { result } = renderHook(() => useImInboxData({ limit: 10, offset: 0 }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(searchInbox).mock.calls[0][5]).toBe(true);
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
