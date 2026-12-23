/** `/activity/v1/activities/bulk/workflow/update`: HTTP 200 all approved, 207 some failed. */
export interface BulkWorkflowUpdateResponse {
  succeededProjectIDs?: string[];
  failedProjectIDs?: string[];
}
