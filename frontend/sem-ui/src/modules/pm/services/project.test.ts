import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  apiClient: { post: vi.fn() },
}));

import { apiClient } from "@/shared";
import { createProject, updateProject, updateProjectWorkflow } from "./project";

const post = vi.mocked(apiClient.post);

afterEach(() => {
  post.mockReset();
});

describe("project write services", () => {
  const request = { Projects: [{ projectType: "Solar" }], apiOperation: "CREATE" as const };

  it("creates a project and returns the response as sent", async () => {
    const response = { Project: [{ id: "p1" }] };
    post.mockResolvedValue({ data: response });

    const result = await createProject(request, "token");

    expect(post).toHaveBeenCalledWith(
      "/project/v1/_create",
      expect.objectContaining({ Projects: request.Projects, apiOperation: "CREATE", RequestInfo: expect.anything() }),
    );
    expect(result).toBe(response);
  });

  it("updates a project on the update endpoint", async () => {
    const response = { Project: [{ id: "p1" }] };
    post.mockResolvedValue({ data: response });
    const update = { ...request, apiOperation: "UPDATE" as const, isCascadingProjectDateUpdate: true };

    const result = await updateProject(update, "token");

    expect(post).toHaveBeenCalledWith(
      "/project/v1/_update",
      expect.objectContaining({ apiOperation: "UPDATE", isCascadingProjectDateUpdate: true }),
    );
    expect(result).toBe(response);
  });

  it("moves a project through its workflow", async () => {
    const response = { Project: [{ id: "p1" }] };
    post.mockResolvedValue({ data: response });

    const result = await updateProjectWorkflow(
      { projectId: "p1", workflow: { action: "SCHEDULED", comment: "Schedule Project" } },
      "token",
    );

    expect(post).toHaveBeenCalledWith(
      "/project/v1/project/workflow/update",
      expect.objectContaining({ projectId: "p1", workflow: { action: "SCHEDULED", comment: "Schedule Project" } }),
    );
    expect(result).toBe(response);
  });
});
