/** One approved installation report, from the field-plan or project installation-report search. */
export interface InstallationReportDocument {
  filestoreId?: string;
  facilityName?: string;
  projectName?: string;
}

export interface InstallationReportSearchResponse {
  InstallationReportDocuments?: InstallationReportDocument[];
  TotalCount?: number;
}
