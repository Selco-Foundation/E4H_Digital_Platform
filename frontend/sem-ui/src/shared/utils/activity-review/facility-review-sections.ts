import type { WorkflowDocument } from "../../types/activity-facility";
import type { InstallationImageCriterion, ReviewAssetGroup } from "../../types/facility-review";
import {
  hasReportDocuments,
  hasWarrantyCard,
  installationImageSection,
  REPORT_SECTION,
  WARRANTY_CARD_SECTION,
} from "./review-documents";

export type ReviewSection =
  | { key: string; kind: "asset"; asset: ReviewAssetGroup }
  | { key: string; kind: "report" }
  | { key: string; kind: "warranty" }
  | { key: string; kind: "image"; criterion: InstallationImageCriterion };

/**
 * The parts of the report the reviewer checks, in installation-ui's order: each asset type, the
 * completion report and warranty card when submitted, then each installation image asked for.
 */
export function buildReviewSections(
  assetGroups: ReviewAssetGroup[],
  workflowDocuments: WorkflowDocument[],
  criteria: InstallationImageCriterion[],
): ReviewSection[] {
  return [
    ...assetGroups.map((asset): ReviewSection => ({ key: asset.assetType, kind: "asset", asset })),
    ...(hasReportDocuments(workflowDocuments) ? [{ key: REPORT_SECTION, kind: "report" as const }] : []),
    ...(hasWarrantyCard(workflowDocuments) ? [{ key: WARRANTY_CARD_SECTION, kind: "warranty" as const }] : []),
    ...criteria.map(
      (criterion): ReviewSection => ({ key: installationImageSection(criterion.code), kind: "image", criterion }),
    ),
  ];
}
