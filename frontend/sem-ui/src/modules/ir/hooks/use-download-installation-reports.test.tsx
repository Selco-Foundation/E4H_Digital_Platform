import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { searchApprovedInstallationReports } from "../services/installation-report";
import { useDownloadInstallationReports } from "./use-download-installation-reports";

vi.mock("../services/installation-report", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/installation-report")>()),
  searchApprovedInstallationReports: vi.fn(),
}));

const initialAuth = useAuthStore.getState();
const reviewer = { uuid: "u1", roles: [] };

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "in", user: reviewer });
  vi.mocked(searchApprovedInstallationReports).mockReset();
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("useDownloadInstallationReports", () => {
  it("searches the field plan's approved reports", async () => {
    vi.mocked(searchApprovedInstallationReports).mockResolvedValue({ InstallationReportDocuments: [] });

    const { result } = renderHook(() => useDownloadInstallationReports(), { wrapper });
    let outcome: Blob | null | undefined;
    await act(async () => {
      outcome = await result.current.mutateAsync("fp1");
    });

    expect(searchApprovedInstallationReports).toHaveBeenCalledWith("in", "fp1", "token-1", reviewer);
    expect(outcome).toBeNull();
  });
});
