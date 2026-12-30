import { describe, expect, it } from "vitest";
import type { ReviewAssetGroup } from "../../types/facility-review";
import { buildReviewSections } from "./facility-review-sections";

const asset = (assetType: string): ReviewAssetGroup => ({ assetType, count: 1, items: [] });

describe("buildReviewSections", () => {
  it("orders assets, the report, the warranty card, then the installation images", () => {
    const sections = buildReviewSections(
      [asset("PANEL"), asset("BATTERY")],
      [{ documentType: "WARRANTY_CARD" }, { documentType: "INSTALLATION_REPORT_BOM" }],
      [{ code: "site_view", shortTitle: "Site view" }],
    );

    expect(sections.map((section) => [section.key, section.kind])).toEqual([
      ["PANEL", "asset"],
      ["BATTERY", "asset"],
      ["INSTALLATION_COMPLETION_REPORT", "report"],
      ["WARRANTY_CARD", "warranty"],
      ["INSTALLATION_IMAGE_SITE_VIEW", "image"],
    ]);
  });

  it("leaves out the report and warranty card when they weren't submitted", () => {
    expect(buildReviewSections([], [{ documentType: "PANEL-IMAGE" }], [])).toEqual([]);
  });
});
