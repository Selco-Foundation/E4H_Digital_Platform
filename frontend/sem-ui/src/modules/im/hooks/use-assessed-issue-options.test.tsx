import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, fetchMdmsMasters: vi.fn() };
});

import { fetchMdmsMasters, useAuthStore } from "@/shared";
import { useAssessedIssueOptions } from "./use-assessed-issue-options";

const serviceDefs = [
  { menuPath: "Battery", serviceCode: "NotCharging", channel: "CRM" },
  { menuPath: "Battery", serviceCode: "Burnt" },
  { menuPath: "Battery", serviceCode: "OldCode", deprecated: true },
  { menuPath: "Inverter", serviceCode: "NoDisplay", channel: "CRM" },
  { menuPath: "RMS Device", serviceCode: "NoData", channel: "CRM" },
  { menuPath: "Retired", serviceCode: "Gone", deprecated: true },
  { menuPath: "Battery", serviceCode: "BatteryIssueHF", channel: "HF", order: 1 },
  { menuPath: "Lights", serviceCode: "LightsHF", channel: "HF", order: 1 },
  { menuPath: "Battery", serviceCode: "BatteryDisconnected", channel: "RMS" },
  { menuPath: "Grid", serviceCode: "ReverseVoltage", channel: "RMS" },
];

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function setup(type?: string) {
  return renderHook(({ picked }) => useAssessedIssueOptions(picked), { wrapper, initialProps: { picked: type } });
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", user: { uuid: "u1" } });
  vi.mocked(fetchMdmsMasters).mockReset();
  vi.mocked(fetchMdmsMasters).mockResolvedValue({ ServiceDefs: serviceDefs });
});

afterEach(() => {
  useAuthStore.setState({ accessToken: null, user: null });
});

describe("useAssessedIssueOptions", () => {
  it("lists the CRM's issue types only, without HF, RMS or deprecated rows", async () => {
    const { result } = setup();

    await waitFor(() => expect(result.current.types).not.toEqual([]));
    expect(fetchMdmsMasters).toHaveBeenCalledWith(expect.any(String), "Incident", ["ServiceDefs"], "token-1", expect.anything());
    expect(result.current.types.map((option) => option.value)).toEqual(["Battery", "Inverter", "RMS Device"]);
  });

  it("lists the sub-types of the picked type, and none before a type is picked", async () => {
    const { result, rerender } = setup();
    await waitFor(() => expect(result.current.types).not.toEqual([]));
    expect(result.current.subTypes).toEqual([]);

    rerender({ picked: "Battery" });
    expect(result.current.subTypes.map((option) => option.value)).toEqual(["Burnt", "NotCharging"]);

    rerender({ picked: "Inverter" });
    expect(result.current.subTypes.map((option) => option.value)).toEqual(["NoDisplay"]);
  });

  it("lists only RMS Device sub-types when the type is locked to RMS Device", async () => {
    const { result } = setup("RMS Device");

    await waitFor(() => expect(result.current.subTypes).not.toEqual([]));
    expect(result.current.subTypes.map((option) => option.value)).toEqual(["NoData"]);
  });
});
