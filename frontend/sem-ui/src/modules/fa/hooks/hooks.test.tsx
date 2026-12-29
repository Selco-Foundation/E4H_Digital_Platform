import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchBoundaryRelations, useAuthStore } from "@/shared";
import { searchAmcAssets, searchAmcConfigurations } from "../services/activity";
import { ingestFacilityFile, validateFacilityFile } from "../services/ingestion";
import { searchActiveVendors, searchOwnEmployee } from "../services/lookups";
import { useAmcConfigurations } from "./use-amc";
import { useFaBoundaries } from "./use-fa-boundaries";
import { useBulkAddFacilities } from "./use-facility-files";
import { useVendorOrganisations } from "./use-vendors";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  fetchBoundaryRelations: vi.fn(),
}));
vi.mock("../services/activity");
vi.mock("../services/ingestion");
vi.mock("../services/lookups");

const initialAuth = useAuthStore.getState();
let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.resetAllMocks();
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useAuthStore.setState({ accessToken: "token-1", user: { userName: "fa1", roles: [{ code: "FACILITY_ADMIN" }] } });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("useFaBoundaries", () => {
  it("loads the boundaries of the Facility Admin's jurisdictions", async () => {
    vi.mocked(searchOwnEmployee).mockResolvedValue({
      Employees: [{ jurisdictions: [{ boundary: "S2" }, { boundary: "S1", roles: [{ code: "FACILITY_ADMIN" }] }] }],
    });
    vi.mocked(fetchBoundaryRelations).mockResolvedValue({} as never);
    const { result } = renderHook(() => useFaBoundaries(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(fetchBoundaryRelations).mock.calls.map(([codes]) => codes)).toEqual([["S1", "S2"]]);
  });

  it("narrows nothing when the jurisdictions can't be read", async () => {
    vi.mocked(searchOwnEmployee).mockRejectedValue(new Error("down"));
    vi.mocked(fetchBoundaryRelations).mockResolvedValue({} as never);
    const { result } = renderHook(() => useFaBoundaries(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(fetchBoundaryRelations).mock.calls[0][0]).toEqual([]);
  });
});

describe("useVendorOrganisations", () => {
  it("reads every page", async () => {
    const full = Array.from({ length: 100 }, (_, index) => ({ code: `V${index}`, name: `Vendor ${index}` }));
    vi.mocked(searchActiveVendors)
      .mockResolvedValueOnce({ organisations: full })
      .mockResolvedValueOnce({ organisations: [{ code: "LAST", name: "Last" }] });
    const { result } = renderHook(() => useVendorOrganisations(), { wrapper });

    await waitFor(() => expect(result.current.data).toHaveLength(101));
    expect(vi.mocked(searchActiveVendors).mock.calls.map(([page]) => page.offset)).toEqual([0, 100]);
  });
});

describe("useAmcConfigurations", () => {
  it("adds the serial numbers of the assets each contract covers", async () => {
    vi.mocked(searchAmcConfigurations).mockResolvedValue({ AmcConfigurations: [{ id: "c1" }], TotalCount: 1 });
    vi.mocked(searchAmcAssets).mockResolvedValue({ AssetAmcs: [{ asset: { serialNumber: "SN1" } }, {}] });
    const { result } = renderHook(() => useAmcConfigurations({ facilityId: "F1", pageOffset: 0, pageSize: 10 }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.configurations[0].serialNumbers).toEqual(["SN1"]);
    expect(vi.mocked(searchAmcAssets).mock.calls[0][0]).toEqual({ amcConfigurationIds: ["c1"] });
  });
});

describe("useBulkAddFacilities", () => {
  const upload = new File(["x"], "mine.xlsx");

  async function run() {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useBulkAddFacilities(), { wrapper });
    act(() => result.current.mutate({ file: upload, isOnmReady: true }));
    await waitFor(() => expect(result.current.isIdle || result.current.isPending).toBe(false));
    // Whatever happened, some rows may have been added.
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["fa-facilities"] });
    return result.current;
  }

  it("adds the checked copy, not the upload", async () => {
    const checked = new Blob(["checked"]);
    vi.mocked(validateFacilityFile).mockResolvedValue({ data: checked, headers: { "x-error-count": "0" } });
    vi.mocked(ingestFacilityFile).mockResolvedValue({
      data: new Blob(["added"]),
      headers: { "content-disposition": "attachment; filename=added.xlsx" },
    });
    const { data } = await run();

    expect(data).toEqual(expect.objectContaining({ outcome: "added", file: expect.objectContaining({ name: "added.xlsx" }) }));
    const [sent, isOnmReady] = vi.mocked(ingestFacilityFile).mock.calls[0];
    expect(sent.size).toBe(checked.size);
    expect(isOnmReady).toBe(true);
  });

  it("adds nothing when rows have mistakes, and gives the marked file back", async () => {
    vi.mocked(validateFacilityFile).mockResolvedValue({ data: new Blob(["m"]), headers: { "x-error-count": "3" } });
    const { data } = await run();
    expect(data).toEqual(
      expect.objectContaining({ outcome: "invalidRows", errorCount: 3, file: expect.objectContaining({ name: "mine.xlsx" }) }),
    );
    expect(ingestFacilityFile).not.toHaveBeenCalled();
  });

  it("tells a wrong template from any other failure", async () => {
    vi.mocked(validateFacilityFile).mockRejectedValue({ response: { status: 400 } });
    expect((await run()).data).toEqual({ outcome: "wrongTemplate" });

    vi.mocked(validateFacilityFile).mockRejectedValue({ response: { status: 500 } });
    expect((await run()).isError).toBe(true);
  });
});
