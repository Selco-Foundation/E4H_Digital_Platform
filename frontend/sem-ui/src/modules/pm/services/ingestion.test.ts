import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  apiClient: { post: vi.fn() },
}));

import { apiClient } from "@/shared";
import { downloadProjectFacilityTemplate, uploadProjectFacilityData, validateProjectFacilityData } from "./ingestion";

const post = vi.mocked(apiClient.post);

afterEach(() => {
  post.mockReset();
});

describe("ingestion services", () => {
  it("asks for the facility template as a file and returns the whole response", async () => {
    const response = { data: new Blob(["x"]), headers: { "content-disposition": "attachment" } };
    post.mockResolvedValue(response);

    const result = await downloadProjectFacilityTemplate({ boundary_data: { boundaryCode: "India" }, project_id: "p1" }, "token");

    expect(post).toHaveBeenCalledWith(
      "/ingestion-service/template/facilityIngestionTemplateWithData",
      expect.objectContaining({ boundary_data: { boundaryCode: "India" }, project_id: "p1", RequestInfo: expect.anything() }),
      { responseType: "blob" },
    );
    expect(result).toBe(response);
  });

  it.each([
    ["checks", validateProjectFacilityData, "/ingestion-service/ingest/facilitiesValidateData"],
    ["uploads", uploadProjectFacilityData, "/ingestion-service/ingest/createFacilityAndUpdateProject"],
  ])("%s facility data as multipart, with the token in auth-token", async (_, call, url) => {
    const response = { data: new Blob(["y"]), headers: {} };
    post.mockResolvedValue(response);
    const file = new File(["rows"], "facilities.xlsx");

    const result = await call(file, "p1", "token");

    const [calledUrl, body, config] = post.mock.calls[0] as [string, FormData, { headers: Record<string, string> }];
    expect(calledUrl).toBe(url);
    expect(body.get("facility_file")).toBeInstanceOf(Blob);
    expect(body.get("project_id")).toBe("p1");
    expect(JSON.parse(body.get("request_info") as string)).toEqual(expect.any(Object));
    expect(config).toEqual({
      headers: { "Content-Type": "multipart/form-data", "auth-token": "token" },
      responseType: "blob",
    });
    expect(result).toBe(response);
  });
});
