import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, uploadFile: vi.fn() };
});

import { tenantId, uploadFile } from "@/shared";
import { useProfilePhotoUpload } from "./use-profile-photo-upload";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const file = new File(["x"], "me.png", { type: "image/png" });

beforeEach(() => {
  vi.mocked(uploadFile).mockReset();
});

describe("useProfilePhotoUpload", () => {
  it("uploads under the state tenant and employee-profile module, resolving with the fileStoreId", async () => {
    vi.mocked(uploadFile).mockResolvedValue({ files: [{ fileStoreId: "fs-1" }] });
    const { result } = renderHook(() => useProfilePhotoUpload(), { wrapper });

    result.current.mutate(file);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(uploadFile).toHaveBeenCalledWith(file, tenantId(), "employee-profile");
    expect(result.current.data).toBe("fs-1");
  });

  it("fails when the response carries no fileStoreId", async () => {
    vi.mocked(uploadFile).mockResolvedValue({ files: [] });
    const { result } = renderHook(() => useProfilePhotoUpload(), { wrapper });

    result.current.mutate(file);

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe("FILE_UPLOAD_FAILED");
  });
});
