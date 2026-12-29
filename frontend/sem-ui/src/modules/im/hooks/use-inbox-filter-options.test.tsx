import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, useBoundary: vi.fn() };
});

import { useBoundary, useJurisdictionStore } from "@/shared";
import { useInboxFilterOptions } from "./use-inbox-filter-options";

const BOUNDARIES = {
  states: [{ code: "KA", parentCode: "IN" }],
  districts: [
    { code: "BIDAR", parentCode: "KA" },
    { code: "BAGALKOT", parentCode: "KA" },
    { code: "PUNE", parentCode: "MH" },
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
  useJurisdictionStore.setState({
    hrmsUser: {
      jurisdictions: [
        { boundary: "KA", roles: [{ code: "COMPLAINT_ASSESSOR" }] },
        { boundary: "ML", roles: [{ code: "PROJECT_MANAGER" }] },
        { boundary: "-" },
      ],
    },
  });
});

afterEach(() => {
  useJurisdictionStore.setState({ boundaries: null, hrmsUser: null });
});

describe("useInboxFilterOptions", () => {
  it("looks boundaries up from the IM roles' jurisdictions, skipping the '-' placeholder", () => {
    renderHook(() => useInboxFilterOptions(undefined));
    expect(useBoundary).toHaveBeenCalledWith(["KA"]);
  });

  it("offers every district and block while no parent is picked", () => {
    const { result } = renderHook(() => useInboxFilterOptions(undefined));

    expect(result.current.districts.map((option) => option.value)).toEqual(["BAGALKOT", "BIDAR", "PUNE"]);
    expect(result.current.blocks.map((option) => option.value)).toEqual(["AURAD"]);
  });

  it("narrows the children to the picked parents", () => {
    const { result } = renderHook(() => useInboxFilterOptions({ state: "KA", district: "BAGALKOT" }));

    expect(result.current.districts.map((option) => option.value)).toEqual(["BAGALKOT", "BIDAR"]);
    expect(result.current.blocks).toEqual([]);
  });
});
