import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  fetchMdmsMasters: vi.fn(),
  searchActivityFacilities: vi.fn(),
  searchAssets: vi.fn(),
}));
vi.mock("../services/facility-registry", () => ({ searchRegistryFacilities: vi.fn() }));
vi.mock("../services/amc", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/amc")>()),
  searchAmcConfigurations: vi.fn(),
}));

import {
  fetchMdmsMasters,
  PROJECT_MANAGER_ROLE,
  searchActivityFacilities,
  searchAssets,
  tenantId,
  useAuthStore,
} from "@/shared";
import { searchAmcConfigurations } from "../services/amc";
import { searchRegistryFacilities } from "../services/facility-registry";
import {
  useAssetTypes,
  useFacilityActivities,
  useFacilityAmcs,
  useFacilityDetail,
  useFacilityRegistryAssets,
} from "./use-facility-details";

const initialAuth = useAuthStore.getState();

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  useAuthStore.setState({
    accessToken: "token",
    employeeTenantId: "in.ka",
    user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] },
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("useFacilityDetail", () => {
  it("fetches the facility by its id and names its codes from the facility masters", async () => {
    vi.mocked(searchRegistryFacilities).mockResolvedValue({
      facilities: [{ facility_id: "FAC/2026/1", facility_name: "PHC Hosur", facility_type: "PHC" }],
    });
    vi.mocked(fetchMdmsMasters).mockResolvedValue({ FacilityType: [{ code: "PHC", name: "Primary Health Centre" }] });

    const { result } = renderHook(() => useFacilityDetail("FAC/2026/1"), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(searchRegistryFacilities).toHaveBeenCalledWith(
      { tenantId: ["in.ka"], facilityIds: ["FAC/2026/1"], limit: 1, offset: 0 },
      "token",
      expect.anything(),
    );
    expect(fetchMdmsMasters).toHaveBeenCalledWith(
      tenantId(),
      "facility",
      ["FacilityCategory", "FacilityType", "SolarSolutionDesignType"],
      "token",
      expect.anything(),
    );
    expect(result.current.data).toMatchObject({ id: "FAC/2026/1", facilityName: "PHC Hosur", typeName: "Primary Health Centre" });
  });

  it("is null when no facility has the id", async () => {
    vi.mocked(searchRegistryFacilities).mockResolvedValue({ facilities: [] });
    vi.mocked(fetchMdmsMasters).mockResolvedValue({});

    const { result } = renderHook(() => useFacilityDetail("missing"), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.data).toBeNull();
  });
});

describe("useFacilityActivities", () => {
  it("searches the facility's activities by the picked types, a page at a time", async () => {
    vi.mocked(searchActivityFacilities).mockResolvedValue({
      facility: [{ activityFacility: { id: "af1", activityType: "INSTALLATION" } }],
      TotalCount: 12,
    });

    const { result } = renderHook(
      () => useFacilityActivities({ facilityId: "F1", activityCodes: ["INSTALLATION"], pageOffset: 10 }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchActivityFacilities).toHaveBeenCalledWith(
      { tenantId: "in.ka", facilityIds: ["F1"], activityCodes: ["INSTALLATION"] },
      { limit: 10, offset: 10 },
      "token",
      expect.anything(),
    );
    expect(result.current.data).toMatchObject({ activities: [{ id: "af1" }], totalCount: 12 });
  });

  it("sends no activity codes while none is picked", async () => {
    vi.mocked(searchActivityFacilities).mockResolvedValue({});

    const { result } = renderHook(() => useFacilityActivities({ facilityId: "F1", activityCodes: [] }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(searchActivityFacilities).mock.calls[0][0]).toEqual({ tenantId: "in.ka", facilityIds: ["F1"] });
    expect(result.current.data).toEqual({ activities: [], totalCount: 0 });
  });
});

describe("useFacilityRegistryAssets", () => {
  it("fetches every asset at the facility at once", async () => {
    vi.mocked(searchAssets).mockResolvedValue([{ assetId: "a1", assetTypeID: "PANEL", serialNumber: "P-1" }]);

    const { result } = renderHook(() => useFacilityRegistryAssets("F1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchAssets).toHaveBeenCalledWith(
      { tenantId: "in.ka", facilityID: "F1" },
      { limit: 1000, offset: 0 },
      "token",
      expect.anything(),
    );
    expect(result.current.data).toMatchObject([{ assetId: "a1", serialNumber: "P-1" }]);
  });
});

describe("useAssetTypes", () => {
  it("reads the asset types from MDMS", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({ AssetTypeSchema: [{ AssetType: [{ code: "PANEL", name: "Panel" }] }] });

    const { result } = renderHook(() => useAssetTypes(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([{ code: "PANEL", name: "Panel" }]);
  });
});

describe("useFacilityAmcs", () => {
  it("searches the facility's AMCs on the state tenant, a page at a time", async () => {
    vi.mocked(searchAmcConfigurations).mockResolvedValue({ AmcConfigurations: [{ id: "c1" }], TotalCount: 1 });

    const { result } = renderHook(() => useFacilityAmcs({ facilityId: "F1" }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchAmcConfigurations).toHaveBeenCalledWith(
      { tenantId: tenantId(), facilityIds: ["F1"] },
      { limit: 10, offset: 0 },
      "token",
      expect.anything(),
    );
    expect(result.current.data).toMatchObject({ amcs: [{ id: "c1" }], totalCount: 1 });
  });
});
