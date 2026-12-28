import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, fetchMdmsMasters: vi.fn() };
});
vi.mock("../services/ticket-assignees", () => ({ searchTicketAssignees: vi.fn() }));

import { fetchMdmsMasters, useAuthStore } from "@/shared";
import { searchTicketAssignees } from "../services/ticket-assignees";
import type { Incident } from "../types/incident-details";
import { getActionForm } from "../utils/ticket-actions";
import { useTicketActionOptions } from "./use-ticket-action-options";

const incident: Incident = {
  tenantId: "ka.bidar",
  incidentId: "KA-1",
  applicationStatus: "PENDINGFORASSIGNMENT",
  incidentType: "Battery",
  incidentSubType: "Burnt",
  boundaryCode: "FAC_1",
};

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", user: { uuid: "u1" } });
  vi.mocked(fetchMdmsMasters).mockReset();
  vi.mocked(searchTicketAssignees).mockReset();
});

afterEach(() => {
  useAuthStore.setState({ accessToken: null, user: null });
});

describe("useTicketActionOptions", () => {
  it("offers micro-ui's fixed reopen reasons without a network call", () => {
    const { result } = renderHook(() => useTicketActionOptions(getActionForm("REOPEN"), incident, []), { wrapper });

    expect(result.current.reasons.map((option) => option.code)).toEqual([
      "CS_REOPEN_OPTION_ONE",
      "CS_REOPEN_OPTION_TWO",
      "CS_REOPEN_OPTION_THREE",
      "CS_REOPEN_OPTION_FOUR",
      "CS_REOPEN_OPTION_FIVE",
    ]);
    expect(fetchMdmsMasters).not.toHaveBeenCalled();
  });

  it("reads send back reasons from MDMS, noting the ones that ask for a comment", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({
      SendBackReasons: [
        { code: "WRONG_INFO", active: true },
        { code: "OTHER", additionalInputs: [{ type: "textarea" }] },
        { code: "OLD", active: false },
      ],
    });

    const { result } = renderHook(() => useTicketActionOptions(getActionForm("SENDBACK"), incident, []), { wrapper });

    await waitFor(() => expect(result.current.reasons).toHaveLength(2));
    expect(fetchMdmsMasters).toHaveBeenCalledWith(expect.any(String), "Incident", ["SendBackReasons"], "token-1", { uuid: "u1" });
    expect(result.current.reasons).toEqual([
      { code: "WRONG_INFO", label: "WRONG_INFO", wantsComment: false },
      { code: "OTHER", label: "OTHER", wantsComment: true },
    ]);
  });

  it("reads the CRM's Resolved By options from MDMS, hiding inactive ones", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({
      ResolvedBy: [
        { code: "RESOLVED_BY_SELCO_TECHNICIAN", active: true },
        { code: "RESOLVED_BY_SELCO_CRM", active: true },
        { code: "RESOLVED_BY_OLD", active: false },
      ],
    });

    const { result } = renderHook(
      () => useTicketActionOptions(getActionForm("RESOLVE", "PENDINGFORASSIGNMENT"), incident, []),
      { wrapper },
    );

    await waitFor(() => expect(result.current.reasons).toHaveLength(2));
    expect(fetchMdmsMasters).toHaveBeenCalledWith(expect.any(String), "Incident", ["ResolvedBy"], "token-1", { uuid: "u1" });
    expect(result.current.reasons).toEqual([
      { code: "RESOLVED_BY_SELCO_TECHNICIAN", label: "RESOLVED_BY_SELCO_TECHNICIAN", wantsComment: false },
      { code: "RESOLVED_BY_SELCO_CRM", label: "RESOLVED_BY_SELCO_CRM", wantsComment: false },
    ]);
  });

  it("hides inactive reject reasons and notes the one that asks for a comment", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({
      RejectReasons: [
        { code: "DUPLICATE", active: true },
        { code: "OTHER", active: true, additionalInputs: [{ type: "textarea" }] },
        { code: "OLD_REASON", active: false },
      ],
    });

    const { result } = renderHook(() => useTicketActionOptions(getActionForm("REJECT"), incident, []), { wrapper });

    await waitFor(() => expect(result.current.reasons).toHaveLength(2));
    expect(fetchMdmsMasters).toHaveBeenCalledWith(expect.any(String), "Incident", ["RejectReasons"], "token-1", { uuid: "u1" });
    expect(result.current.reasons).toEqual([
      { code: "DUPLICATE", label: "DUPLICATE", wantsComment: false },
      { code: "OTHER", label: "OTHER", wantsComment: true },
    ]);
  });

  it("lists the employees who can take the ticket next, by user name", async () => {
    vi.mocked(searchTicketAssignees).mockResolvedValue({
      Employees: [{ user: { uuid: "v1", userName: "vendor1", name: "Vendor One" } }, { user: {} }],
    });

    const { result } = renderHook(
      () => useTicketActionOptions(getActionForm("ASSIGN"), incident, ["VENDOR", "TECH_POC"]),
      { wrapper },
    );

    await waitFor(() => expect(result.current.assignees).toHaveLength(1));
    expect(searchTicketAssignees).toHaveBeenCalledWith(
      { tenantId: "ka.bidar", roles: "VENDOR,TECH_POC", boundaryCodes: "FAC_1" },
      "token-1",
      { uuid: "u1" },
    );
    expect(result.current.assignees).toEqual([{ uuid: "v1", name: "vendor1" }]);
  });

  it("doesn't look for employees when the action has no assignee", () => {
    renderHook(() => useTicketActionOptions(getActionForm("RESOLVE"), incident, ["VENDOR"]), { wrapper });
    expect(searchTicketAssignees).not.toHaveBeenCalled();
  });

  it("leaves the excluded people out of the employees offered", async () => {
    vi.mocked(searchTicketAssignees).mockResolvedValue({
      Employees: [{ user: { uuid: "old", userName: "oldVendor" } }, { user: { uuid: "new", userName: "newVendor" } }],
    });

    const { result } = renderHook(
      () => useTicketActionOptions(getActionForm("ASSIGN_NEW_VENDOR", "OUT_OF_SCOPE"), incident, ["VENDOR"], ["old"]),
      { wrapper },
    );

    await waitFor(() => expect(result.current.assignees).toEqual([{ uuid: "new", name: "newVendor" }]));
  });
});
