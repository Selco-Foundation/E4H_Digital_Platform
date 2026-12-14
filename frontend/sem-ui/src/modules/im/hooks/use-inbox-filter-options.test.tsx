import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, useBoundary: vi.fn(), useFacility: vi.fn() };
});

import { useBoundary, useFacility, useJurisdictionStore } from "@/shared";
import { useInboxFilterOptions } from "./use-inbox-filter-options";

const BOUNDARIES = {
  states: [{ code: "KA", parentCode: "IN" }],
  districts: [
    { code: "BIDAR", parentCode: "KA" },
    { code: "BAGALKOT", parentCode: "KA" },
  ],
  blocks: [{ code: "AURAD", parentCode: "BIDAR" }],
  facilities: [
    { code: "FAC_1", parentCode: "AURAD" },
    { code: "FAC_2", parentCode: "AURAD" },
    { code: "FAC_9", parentCode: "OTHER_BLOCK" },
  ],
};

beforeEach(() => {
  vi.mocked(useBoundary).mockReturnValue({ data: BOUNDARIES } as never);
  vi.mocked(useFacility).mockReturnValue({ data: undefined } as never);
  useJurisdictionStore.setState({ boundaries: { state: ["KA"], country: ["-"] } });
});

afterEach(() => {
  useJurisdictionStore.setState({ boundaries: null, hrmsUser: null });
});

describe("useInboxFilterOptions", () => {
  it("looks boundaries up from the jurisdiction, skipping the '-' placeholder", () => {
    renderHook(() => useInboxFilterOptions(undefined));
    expect(useBoundary).toHaveBeenCalledWith(["KA"]);
  });

  it("treats a lone state as picked, so its districts are offered", () => {
    const { result } = renderHook(() => useInboxFilterOptions(undefined));

    expect(result.current.selectedBoundaries.state).toBe("KA");
    expect(result.current.districts.map((option) => option.value)).toEqual(["BAGALKOT", "BIDAR"]);
    expect(result.current.blocks).toEqual([]);
  });

  it("asks for the O&M-ready facilities of the picked block", () => {
    vi.mocked(useFacility).mockReturnValue({
      data: { facilities: [{ boundaryCode: "FAC_2", facilityId: "f2" }], total: 1 },
    } as never);

    const { result } = renderHook(() => useInboxFilterOptions({ district: "BIDAR" }));

    expect(result.current.selectedBoundaries.block).toBe("AURAD");
    expect(useFacility).toHaveBeenLastCalledWith(["FAC_1", "FAC_2"]);
    expect(result.current.facilities).toEqual([{ value: "FAC_2", label: "FAC_2" }]);
  });
});
