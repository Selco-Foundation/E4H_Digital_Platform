import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import {
  createInstallationReportZip,
  installationReportFilename,
  installationReportsZipName,
  isPdfFile,
} from "./installation-report-zip";

describe("installationReportFilename", () => {
  it("joins facility and project, replacing characters file systems refuse", () => {
    expect(installationReportFilename("PHC: One/Two", " Project?A ")).toBe("PHC_ One_Two_Project_A.pdf");
  });
});

describe("isPdfFile", () => {
  it("checks the PDF header, not the type", async () => {
    await expect(isPdfFile(new Blob(["%PDF-1.7 body"], { type: "application/octet-stream" }))).resolves.toBe(true);
    await expect(isPdfFile(new Blob(["<html>"], { type: "application/pdf" }))).resolves.toBe(false);
  });
});

describe("createInstallationReportZip", () => {
  it("puts reports sharing a name in numbered folders instead of overwriting", async () => {
    const zipBlob = await createInstallationReportZip([
      { facilityName: "PHC", projectName: "P1", data: new Blob(["%PDF-a"]) },
      { facilityName: "PHC", projectName: "P1", data: new Blob(["%PDF-b"]) },
      { facilityName: "CHC", projectName: "P1", data: new Blob(["%PDF-c"]) },
    ]);

    const zip = await JSZip.loadAsync(await zipBlob.arrayBuffer());
    expect(Object.keys(zip.files).filter((name) => !zip.files[name].dir).sort()).toEqual([
      "2/PHC_P1.pdf",
      "CHC_P1.pdf",
      "PHC_P1.pdf",
    ]);
    await expect(zip.file("2/PHC_P1.pdf")!.async("string")).resolves.toBe("%PDF-b");
  });
});

describe("installationReportsZipName", () => {
  it("names the ZIP after the field plan", () => {
    expect(installationReportsZipName("fp-1")).toBe("Installation_Reports_fp-1.zip");
  });
});
