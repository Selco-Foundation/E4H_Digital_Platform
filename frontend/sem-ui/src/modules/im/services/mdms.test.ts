import { describe, expect, it, vi, beforeEach } from "vitest";
import { fetchMdmsMasters, tenantId } from "@/shared";
import { fetchServiceDefsForMenuPath } from "./mdms";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return {
    ...actual,
    fetchMdmsMasters: vi.fn(),
    tenantId: vi.fn(() => "state-1"),
  };
});

describe("fetchServiceDefsForMenuPath", () => {
  beforeEach(() => {
    vi.mocked(fetchMdmsMasters).mockReset();
    vi.mocked(tenantId).mockReset().mockReturnValue("state-1");
  });

  const t = (key: string) => (key === "SERVICEDEFS.NOT_WORKING" ? "Not Working" : key);

  it("fetches the ServiceDefs master for the Incident module", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({ ServiceDefs: [] });

    await fetchServiceDefsForMenuPath("token-1", { uuid: "u1" }, "PANEL", t);

    expect(fetchMdmsMasters).toHaveBeenCalledWith(
      "state-1",
      "Incident",
      ["ServiceDefs"],
      "token-1",
      { uuid: "u1" },
    );
  });

  it("filters to non-deprecated defs matching menuPath, translates the name, and sorts by name", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({
      ServiceDefs: [
        { serviceCode: "NOT_WORKING", menuPath: "PANEL", deprecated: false },
        { serviceCode: "OTHER_MENU", menuPath: "BATTERY", deprecated: false },
        { serviceCode: "DEPRECATED", menuPath: "PANEL", deprecated: true },
      ],
    });

    const result = await fetchServiceDefsForMenuPath("token-1", null, "PANEL", t);

    expect(result).toEqual([
      { key: "NOT_WORKING", serviceCode: "NOT_WORKING", menuPath: "PANEL", name: "Not Working" },
    ]);
  });

  it("falls back to the serviceCode as name when there's no translation, and drops entries without a serviceCode", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({
      ServiceDefs: [
        { serviceCode: "UNTRANSLATED", menuPath: "PANEL" },
        { serviceCode: "", menuPath: "PANEL" },
      ],
    });

    const result = await fetchServiceDefsForMenuPath("token-1", null, "PANEL", t);

    expect(result).toEqual([
      { key: "UNTRANSLATED", serviceCode: "UNTRANSLATED", menuPath: "PANEL", name: "UNTRANSLATED" },
    ]);
  });
});
