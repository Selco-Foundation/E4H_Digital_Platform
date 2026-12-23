import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { searchProjectInstallationReports } from "../services/installation-report";
import { useDownloadProjectReports } from "./use-download-project-reports";

vi.mock("../services/installation-report", () => ({ searchProjectInstallationReports: vi.fn() }));

const initialAuth = useAuthStore.getState();
const manager = { uuid: "u1", roles: [] };

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "in", user: manager });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("useDownloadProjectReports", () => {
  it("searches the project's approved reports", async () => {
    vi.mocked(searchProjectInstallationReports).mockResolvedValue({ InstallationReportDocuments: [] });

    const { result } = renderHook(() => useDownloadProjectReports(), { wrapper });
    let outcome: Blob | null | undefined;
    await act(async () => {
      outcome = await result.current.mutateAsync("p1");
    });

    expect(searchProjectInstallationReports).toHaveBeenCalledWith("in", "p1", "token-1", manager);
    expect(outcome).toBeNull();
  });
});
