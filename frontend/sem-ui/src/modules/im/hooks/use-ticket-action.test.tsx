import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/incident", () => ({ updateIncident: vi.fn() }));
// One translated error code, so a coded 400 can show its translation.
vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  const translations: Record<string, string> = { ACTION_OUTSIDE_JURISDICTION: "This ticket is outside your area" };
  return { ...actual, useTranslate: () => ({ t: (key: string) => translations[key] ?? key }) };
});
vi.mock("@/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/ui")>();
  return { ...actual, toast: { success: vi.fn(), error: vi.fn() } };
});

import { useAuthStore } from "@/shared";
import { toast } from "@/ui";
import { updateIncident } from "../services/incident";
import type { ComplaintDetailsData } from "../types/incident-details";
import { useTicketAction } from "./use-ticket-action";

const details: ComplaintDetailsData = {
  incidentId: "KA-1",
  tenantId: "ka",
  rows: [],
  incident: {
    tenantId: "ka",
    incidentId: "KA-1",
    applicationStatus: "PENDINGFORASSIGNMENT",
    incidentType: "Battery",
    incidentSubType: "Burnt",
  },
  workflow: { action: "APPLY" },
  images: [],
  videos: [],
  thumbnails: [],
};

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { invalidate, ...renderHook(() => useTicketAction(details), { wrapper }) };
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", user: { uuid: "u1", roles: [{ code: "COMPLAINT_ASSESSOR" }] } });
  vi.mocked(updateIncident).mockReset();
});

afterEach(() => {
  useAuthStore.setState({ accessToken: null, user: null });
});

describe("useTicketAction", () => {
  it("sends the action and refreshes the ticket and the lists", async () => {
    vi.mocked(updateIncident).mockResolvedValue({ IncidentWrappers: [] });
    const { result, invalidate } = setup();

    await act(() =>
      result.current.mutateAsync({ action: "ASSIGN", input: { assigneeUuid: "v1", comments: " Go ", documents: [] } }),
    );

    expect(updateIncident).toHaveBeenCalledWith(
      expect.objectContaining({
        workflow: expect.objectContaining({ action: "ASSIGN", assignes: ["v1"], comments: "Go" }),
      }),
      "ka",
      "token-1",
      expect.objectContaining({ uuid: "u1" }),
    );
    expect(toast.success).toHaveBeenCalledWith("The ticket has been updated");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["complaint-details", "ka", "KA-1"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["workflow-details", "ka", "KA-1"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["im-inbox"] });
  });

  it("reports a failed action without refreshing anything", async () => {
    vi.mocked(updateIncident).mockRejectedValue(new Error("boom"));
    const { result, invalidate } = setup();

    act(() => result.current.mutate({ action: "RESOLVE", input: { comments: "Fixed", documents: [] } }));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(toast.error).toHaveBeenCalledWith("The ticket could not be updated", {
      description: "Something went wrong. Please try again.",
    });
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("says the ticket was already actioned on a 409 and reloads it", async () => {
    vi.mocked(updateIncident).mockRejectedValue({
      response: { status: 409, data: { Errors: [{ code: "TICKET_ALREADY_ACTIONED", message: "Stale" }] } },
    });
    const { result, invalidate } = setup();

    act(() => result.current.mutate({ action: "RESOLVE", input: { comments: "Fixed", documents: [] } }));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(toast.error).toHaveBeenCalledWith("The ticket could not be updated", {
      description: "This ticket was already actioned, reassigned or closed by someone else. The page has been refreshed.",
    });
    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ["complaint-details", "ka", "KA-1"] });
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ["workflow-details", "ka", "KA-1"] });
    });
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ["im-inbox"] });
  });

  it("shows a coded 400 by its translated code", async () => {
    vi.mocked(updateIncident).mockRejectedValue({
      response: { status: 400, data: { Errors: [{ code: "ACTION_OUTSIDE_JURISDICTION", message: "Outside your area" }] } },
    });
    const { result, invalidate } = setup();

    act(() => result.current.mutate({ action: "RESOLVE", input: { comments: "Fixed", documents: [] } }));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(toast.error).toHaveBeenCalledWith("The ticket could not be updated", {
      description: "This ticket is outside your area",
    });
    expect(invalidate).not.toHaveBeenCalled();
  });
});
