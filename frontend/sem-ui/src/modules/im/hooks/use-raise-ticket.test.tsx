import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, fetchMdmsMasters: vi.fn(), useBoundary: vi.fn() };
});
vi.mock("../services/complainant-facility", () => ({ searchComplainantFacilities: vi.fn() }));
vi.mock("../services/inbox", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../services/inbox")>();
  return { ...actual, searchInbox: vi.fn() };
});
vi.mock("../services/incident", () => ({ submitIncident: vi.fn() }));

import { fetchMdmsMasters, useAuthStore, useBoundary } from "@/shared";
import { searchComplainantFacilities } from "../services/complainant-facility";
import { searchInbox } from "../services/inbox";
import { submitIncident } from "../services/incident";
import { useRaiseTicket } from "./use-raise-ticket";

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

const BOUNDARIES = {
  blocks: [
    { code: "AURAD", parentCode: "BIDAR" },
    { code: "BHALKI", parentCode: "BIDAR" },
  ],
  facilities: [
    { code: "FAC_1", parentCode: "AURAD" },
    { code: "FAC_2", parentCode: "BHALKI" },
  ],
};

function facilities(...list: Array<{ boundaryCode: string; facility_status?: string }>) {
  vi.mocked(searchComplainantFacilities).mockResolvedValue({ facilities: list });
}

async function renderReady(layout: "wizard" | "form" = "wizard") {
  const hook = renderHook(() => useRaiseTicket(layout), { wrapper });
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  await waitFor(() => expect(hook.result.current.options.components.length).toBeGreaterThan(0));
  return hook;
}

beforeEach(() => {
  useAuthStore.setState({
    accessToken: "token-1",
    employeeTenantId: "ka",
    user: { uuid: "u1", tenantId: "ka", roles: [{ code: "COMPLAINANT" }] },
  });
  vi.mocked(fetchMdmsMasters).mockResolvedValue({
    // The signed-in complainant is a facility user, who gets the HF issues; CRM gets the others. HF
    // issues sit under the CRM issue types (menuPath) and belong to an Incident.Component, as in MDMS.
    ServiceDefs: [
      { menuPath: "Battery", serviceCode: "NotCharging", channel: "HF", componentCode: "BATTERY", order: 1 },
      { menuPath: "Theft", serviceCode: "Stolen", channel: "HF", componentCode: "THEFT", order: 1 },
      {
        menuPath: "Uninstall",
        serviceCode: "ADDITIONAL_SUPPORT_UNINSTALLATION_REQUIRED",
        channel: "HF",
        componentCode: "ADDITIONAL_SUPPORT",
        order: 2,
      },
      {
        menuPath: "Reinstall",
        serviceCode: "ADDITIONAL_SUPPORT_REINSTALLATION_REQUIRED",
        channel: "HF",
        componentCode: "ADDITIONAL_SUPPORT",
        order: 3,
      },
      { menuPath: "Battery", serviceCode: "BatteryDead", channel: "CRM" },
      { menuPath: "Reinstall", serviceCode: "ReinstallSolarSystem", channel: "CRM" },
      { menuPath: "Battery", serviceCode: "BatteryDisconnected", channel: "RMS" },
      { menuPath: "Grid", serviceCode: "NoPower" },
    ],
    SystemFunctionality: [
      { code: "FUNCTIONAL", name: "Yes", active: true },
      { code: "NON_FUNCTIONAL", name: "No", active: true },
    ],
    Component: [
      { code: "ADDITIONAL_SUPPORT", name: "Additional Support", order: 3, active: true },
      { code: "BATTERY", name: "Battery", order: 1, active: true },
      { code: "THEFT", name: "Theft", order: 2, active: true },
      { code: "INVERTER", name: "Inverter", order: 0, active: true },
    ],
  });
  vi.mocked(useBoundary).mockReturnValue({ data: BOUNDARIES } as never);
  vi.mocked(searchInbox).mockResolvedValue({ items: [], totalCount: 0 });
  vi.mocked(submitIncident).mockResolvedValue({ IncidentWrappers: [{ incident: { incidentId: "KA-9" } }] });
  facilities({ boundaryCode: "FAC_1" });
});

function asCrm() {
  useAuthStore.setState({ user: { uuid: "u2", tenantId: "ka", roles: [{ code: "COMPLAINT_ASSESSOR" }] } });
}

afterEach(() => {
  useAuthStore.setState({ accessToken: null, employeeTenantId: null, user: null });
  vi.clearAllMocks();
});

describe("useRaiseTicket", () => {
  it("offers a facility user the components that have HF issues, then the component's HF issues", async () => {
    const { result } = await renderReady();

    expect(result.current.options.components.map((option) => option.value)).toEqual([
      "BATTERY",
      "THEFT",
      "ADDITIONAL_SUPPORT",
    ]);
    act(() => result.current.set.component("BATTERY"));
    expect(result.current.options.observations.map((option) => option.value)).toEqual(["NotCharging"]);
    act(() => result.current.set.component("ADDITIONAL_SUPPORT"));
    expect(result.current.options.observations.map((option) => option.value)).toEqual([
      "ADDITIONAL_SUPPORT_UNINSTALLATION_REQUIRED",
      "ADDITIONAL_SUPPORT_REINSTALLATION_REQUIRED",
    ]);
  });

  it("offers CRM only the issue types and sub types that aren't HF or RMS", async () => {
    asCrm();
    const { result } = await renderReady("form");

    expect(result.current.options.components.map((option) => option.value)).toEqual(["Battery", "Grid", "Reinstall"]);
    act(() => result.current.set.component("Battery"));
    expect(result.current.options.observations.map((option) => option.value)).toEqual(["BatteryDead"]);
  });

  it("fills in the location for a complainant with one facility", async () => {
    const { result } = await renderReady();

    await waitFor(() => expect(result.current.values.facility).toBe("FAC_1"));
    expect(result.current.values).toMatchObject({ district: "BIDAR", block: "AURAD" });
    expect(result.current.showLocation).toBe(false);
  });

  it("shows the location pickers when there are several facilities", async () => {
    facilities({ boundaryCode: "FAC_1" }, { boundaryCode: "FAC_2" });
    const { result } = await renderReady();

    await waitFor(() => expect(result.current.showLocation).toBe(true));
    expect(result.current.values.facility).toBeUndefined();
    expect(result.current.canContinue).toBe(false);
  });

  it("needs a component and an answer before step 1 can continue", async () => {
    const { result } = await renderReady();
    await waitFor(() => expect(result.current.values.facility).toBe("FAC_1"));

    act(() => result.current.set.component("BATTERY"));
    expect(result.current.canContinue).toBe(false);
    act(() => result.current.set.working("NON_FUNCTIONAL"));
    expect(result.current.canContinue).toBe(true);

    act(() => result.current.next());
    expect(result.current.step).toBe(2);
  });

  it("only lets an uninstalled facility ask a facility user for Additional Support", async () => {
    facilities({ boundaryCode: "FAC_1", facility_status: "UNINSTALLED" });
    const { result } = await renderReady();

    await waitFor(() => expect(result.current.values.component).toBe("ADDITIONAL_SUPPORT"));
    expect(result.current.componentLocked).toBe(true);
    expect(result.current.answersLocked).toBe(false);
    expect(result.current.options.observations.map((option) => option.value)).toEqual([
      "ADDITIONAL_SUPPORT_UNINSTALLATION_REQUIRED",
      "ADDITIONAL_SUPPORT_REINSTALLATION_REQUIRED",
    ]);
  });

  it("fixes the working answer of a facility user's uninstall and reinstall requests", async () => {
    const { result } = await renderReady();
    act(() => {
      result.current.set.component("ADDITIONAL_SUPPORT");
      result.current.set.working("FUNCTIONAL");
      result.current.set.observation("ADDITIONAL_SUPPORT_REINSTALLATION_REQUIRED");
    });
    expect(result.current.values.working).toBe("NON_FUNCTIONAL");

    act(() => {
      result.current.set.working("NON_FUNCTIONAL");
      result.current.set.observation("ADDITIONAL_SUPPORT_UNINSTALLATION_REQUIRED");
    });
    expect(result.current.values.working).toBe("FUNCTIONAL");
  });

  it("only lets an uninstalled facility ask CRM to be reinstalled, with the answers filled in", async () => {
    asCrm();
    facilities({ boundaryCode: "FAC_1", facility_status: "UNINSTALLED" });
    const { result } = await renderReady();

    await waitFor(() => expect(result.current.values.component).toBe("Reinstall"));
    expect(result.current.values).toMatchObject({
      observation: "ReinstallSolarSystem",
      working: "NON_FUNCTIONAL",
    });
    expect(result.current.componentLocked).toBe(true);
    expect(result.current.answersLocked).toBe(true);
  });

  it("stops a facility user on step 2 when an open ticket of the same issue type exists", async () => {
    vi.mocked(searchInbox).mockResolvedValue({
      items: [{ businessObject: { incident: { incidentId: "KA-1", tenantId: "ka" } } }],
      totalCount: 1,
    } as never);
    const { result } = await renderReady();
    await waitFor(() => expect(result.current.values.facility).toBe("FAC_1"));
    act(() => {
      result.current.set.component("BATTERY");
      result.current.set.working("NON_FUNCTIONAL");
    });
    act(() => result.current.next());
    act(() => result.current.set.observation("NotCharging"));

    act(() => result.current.next());

    await waitFor(() => expect(result.current.existingTickets).toEqual([{ ticketId: "KA-1", ticketTenantId: "ka" }]));
    expect(result.current.step).toBe(2);
    expect(searchInbox).toHaveBeenCalledWith(
      "ka",
      undefined,
      expect.objectContaining({ facility: "FAC_1", incidentType: "Battery" }),
      "token-1",
      expect.objectContaining({ uuid: "u1" }),
    );
    expect(vi.mocked(searchInbox).mock.calls[0][2]).not.toHaveProperty("incidentSubType");
    expect(result.current.continueDespiteExisting).toBeUndefined();
  });

  it("lets CRM continue past an open ticket of the same issue and sub type", async () => {
    asCrm();
    vi.mocked(searchInbox).mockResolvedValue({
      items: [{ businessObject: { incident: { incidentId: "KA-1", tenantId: "ka" } } }],
      totalCount: 1,
    } as never);
    const { result } = await renderReady();
    await waitFor(() => expect(result.current.values.facility).toBe("FAC_1"));
    act(() => {
      result.current.set.component("Battery");
      result.current.set.working("NON_FUNCTIONAL");
    });
    act(() => result.current.next());
    act(() => result.current.set.observation("BatteryDead"));

    act(() => result.current.next());

    await waitFor(() => expect(result.current.existingTickets).toHaveLength(1));
    expect(searchInbox).toHaveBeenCalledWith(
      "ka",
      undefined,
      expect.objectContaining({ facility: "FAC_1", incidentType: "Battery", incidentSubType: "BatteryDead" }),
      "token-1",
      expect.objectContaining({ uuid: "u2" }),
    );

    act(() => result.current.continueDespiteExisting!());
    expect(result.current.step).toBe(3);
    expect(result.current.existingTickets).toEqual([]);
  });

  it("raises a facility user's Additional Support request under its issue type, without looking for open tickets", async () => {
    const { result } = await renderReady("form");
    await waitFor(() => expect(result.current.values.facility).toBe("FAC_1"));
    act(() => {
      result.current.set.component("ADDITIONAL_SUPPORT");
      result.current.set.observation("ADDITIONAL_SUPPORT_REINSTALLATION_REQUIRED");
    });

    act(() => result.current.next());

    await waitFor(() => expect(result.current.submittedTicketId).toBe("KA-9"));
    expect(searchInbox).not.toHaveBeenCalled();
    const [payload] = vi.mocked(submitIncident).mock.calls[0];
    expect(payload.incident).toMatchObject({
      incidentType: "Reinstall",
      incidentSubType: "ADDITIONAL_SUPPORT_REINSTALLATION_REQUIRED",
      systemFunctional: "NON_FUNCTIONAL",
    });
    expect(payload.incident).not.toHaveProperty("component");
  });

  it("as one form, needs every answer before Submit, then checks for an open ticket and submits", async () => {
    const { result } = await renderReady("form");
    await waitFor(() => expect(result.current.values.facility).toBe("FAC_1"));
    act(() => {
      result.current.set.component("BATTERY");
      result.current.set.working("NON_FUNCTIONAL");
    });
    expect(result.current.canContinue).toBe(false);
    act(() => result.current.set.observation("NotCharging"));
    expect(result.current.canContinue).toBe(true);

    act(() => result.current.next());

    await waitFor(() => expect(result.current.submittedTicketId).toBe("KA-9"));
    expect(searchInbox).toHaveBeenCalledTimes(1);
    expect(result.current.step).toBe(1);
  });

  it("as one form, submits on Yes, continue when CRM finds an open ticket", async () => {
    asCrm();
    vi.mocked(searchInbox).mockResolvedValue({
      items: [{ businessObject: { incident: { incidentId: "KA-1", tenantId: "ka" } } }],
      totalCount: 1,
    } as never);
    const { result } = await renderReady("form");
    await waitFor(() => expect(result.current.values.facility).toBe("FAC_1"));
    act(() => {
      result.current.set.component("Battery");
      result.current.set.working("NON_FUNCTIONAL");
      result.current.set.observation("BatteryDead");
    });

    act(() => result.current.next());
    await waitFor(() => expect(result.current.existingTickets).toHaveLength(1));
    expect(submitIncident).not.toHaveBeenCalled();

    act(() => result.current.continueDespiteExisting!());
    await waitFor(() => expect(result.current.submittedTicketId).toBe("KA-9"));
  });

  it("goes on to step 3 when there is no open ticket, and submits from step 4", async () => {
    const { result } = await renderReady();
    await waitFor(() => expect(result.current.values.facility).toBe("FAC_1"));
    act(() => {
      result.current.set.component("BATTERY");
      result.current.set.working("NON_FUNCTIONAL");
    });
    act(() => result.current.next());
    act(() => result.current.set.observation("NotCharging"));
    act(() => result.current.next());
    await waitFor(() => expect(result.current.step).toBe(3));
    act(() => result.current.set.comments("Not charging"));
    act(() => result.current.next());
    expect(result.current.step).toBe(4);

    act(() => result.current.next());

    await waitFor(() => expect(result.current.submittedTicketId).toBe("KA-9"));
    const [payload, tenant] = vi.mocked(submitIncident).mock.calls[0];
    expect(tenant).toBe("ka");
    expect(payload).toMatchObject({
      incident: {
        boundaryCode: "FAC_1",
        incidentType: "Battery",
        incidentSubType: "NotCharging",
        systemFunctional: "NON_FUNCTIONAL",
        comments: "Not charging",
        district: "BIDAR",
        block: "AURAD",
      },
      workflow: { action: "APPLY" },
    });
  });

  it("holds a theft ticket on step 3 until an FIR is uploaded", async () => {
    const { result } = await renderReady();
    await waitFor(() => expect(result.current.values.facility).toBe("FAC_1"));
    act(() => {
      result.current.set.component("THEFT");
      result.current.set.working("NON_FUNCTIONAL");
    });
    act(() => result.current.next());
    act(() => result.current.set.observation("Stolen"));
    act(() => result.current.next());
    await waitFor(() => expect(result.current.step).toBe(3));

    expect(result.current.firRequired).toBe(true);
    expect(result.current.canContinue).toBe(false);
  });
});
