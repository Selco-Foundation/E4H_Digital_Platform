import { fetchMdmsMasters, tenantId } from "@/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLoginTollFreeContacts } from "./use-login-toll-free-contacts";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, fetchMdmsMasters: vi.fn() };
});

const karnatakaRow = {
  stateCode: "KARNATAKA",
  stateName: "Karnataka",
  order: 1,
  contacts: [{ label: "CRM Helpline", number: "1800-425-1234", availability: "Mon-Sat" }],
};

function renderContactsHook(enabled = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useLoginTollFreeContacts(enabled), { wrapper });
}

beforeEach(() => {
  vi.mocked(fetchMdmsMasters).mockReset();
});

afterEach(() => {
  window.globalConfigs = { getConfig: () => undefined };
});

describe("useLoginTollFreeContacts", () => {
  it("does not fetch until enabled", () => {
    renderContactsHook(false);
    expect(fetchMdmsMasters).not.toHaveBeenCalled();
  });

  it("fetches CRMTollFreeContact at the state tenant without a token and maps the rows", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({ CRMTollFreeContact: [karnatakaRow] });

    const { result } = renderContactsHook();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMdmsMasters).toHaveBeenCalledWith(tenantId(), "common-masters", [
      "CRMTollFreeContact",
    ]);
    expect(result.current.data).toEqual([
      {
        stateCode: "KARNATAKA",
        stateName: "Karnataka",
        order: 1,
        contacts: [
          {
            label: "CRM Helpline",
            display: "1800-425-1234",
            dial: "18004251234",
            availability: "Mon-Sat",
          },
        ],
      },
    ]);
  });

  it("falls back to globalConfigs CRM_TOLL_FREE_CONTACTS when MDMS returns nothing", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({});
    window.globalConfigs = {
      getConfig: (key: string) =>
        (key === "CRM_TOLL_FREE_CONTACTS" ? [karnatakaRow] : undefined) as never,
    };

    const { result } = renderContactsHook();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((state) => state.stateCode)).toEqual(["KARNATAKA"]);
  });

  it("uses the fallback without an error when MDMS fails", async () => {
    vi.mocked(fetchMdmsMasters).mockRejectedValue(new Error("mdms down"));
    window.globalConfigs = {
      getConfig: (key: string) =>
        (key === "CRM_TOLL_FREE_CONTACTS" ? [karnatakaRow] : undefined) as never,
    };

    const { result } = renderContactsHook();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
  });

  it("errors only when MDMS fails and the fallback is empty", async () => {
    vi.mocked(fetchMdmsMasters).mockRejectedValue(new Error("mdms down"));

    const { result } = renderContactsHook();

    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it("returns an empty list without an error when MDMS answers with no rows and there is no fallback", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({ CRMTollFreeContact: [] });

    const { result } = renderContactsHook();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([]);
  });
});
