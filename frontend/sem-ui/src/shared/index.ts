export { apiClient } from "./api/client";
export { postSearch, searchUrlParams } from "./api/search";
export {
  fetchLocalization,
  messagesToResourceMap,
  upsertLocalization,
  type FetchLocalizationParams,
  type LocalizationMessage,
  type LocalizationResponse,
} from "./api/localization";
export {
  loginUser,
  logoutUser,
  sendPasswordResetOtp,
  resetPasswordWithOtp,
  type LoginPayload,
  type LoginResponse,
  type SendPasswordResetOtpPayload,
  type ResetPasswordWithOtpPayload,
} from "./api/auth";
export { extractApiErrorMessage } from "./api/errors";
export {
  searchCurrentUser,
  updateUserProfile,
  changePasswordInSession,
  type EmployeeProfile,
  type ChangePasswordInSessionPayload,
} from "./api/user-profile";
export {
  resolveQrLogin,
  type QrLoginResolveParams,
  type QrLoginResolveResponse,
} from "./api/qr-login";
export {
  searchHrmsEmployees,
  type HrmsEmployee,
  type HrmsJurisdiction,
  type HrmsEmployeeSearchCriteria,
  type HrmsEmployeeUser,
} from "./api/hrms";
export {
  fetchBoundaryRelations,
  type BoundaryHierarchy,
  type BoundaryNode,
} from "./api/boundary";
export {
  searchFacilities,
  type FacilitySearchCriteria,
  type FacilitySearchResponse,
} from "./api/facility";
export {
  approveMobileChangeRequest,
  cancelMobileChangeRequest,
  createMobileChangeRequest,
  rejectMobileChangeRequest,
  searchMobileChangeRequests,
  type CancelMobileChangeRequestBody,
  type CreateMobileChangeRequestCriteria,
  type MobileChangeDecisionBody,
  type SearchMobileChangeRequestCriteria,
} from "./api/mobile-change-request";
export {
  fetchFileUrls,
  uploadFile,
  type FileStoreUploadResponse,
  type FileStoreUrlEntry,
  type FileStoreUrlResponse,
} from "./api/filestore";
export {
  fetchWorkflowBusinessService,
  type WorkflowBusinessServiceResponse,
  type WorkflowBusinessServiceState,
} from "./api/workflow";
export {
  fetchMdmsMasters,
  fetchLanguages,
  fetchLoginBannerImages,
  type SupportedLanguage,
  type LoginBannerImage,
} from "./api/mdms";
export {
  contextPath,
  getConfig,
  getConfigString,
  isGlobalConfigLoaded,
  tenantId,
} from "./config/global-config";
export {
  employeeHomePath,
  employeeLoginPath,
  employeeForgotPasswordPath,
  employeeChangePasswordPath,
  employeeProfilePath,
} from "./config/routes";
export { queryClient } from "./query/query-client";
export { QueryProvider } from "./query/provider";
export { useBoundary, useBoundaryHierarchy } from "./hooks/use-boundary";
export { useDebouncedValue } from "./hooks/use-debounced-value";
export { useLanguages } from "./hooks/use-languages";
export { useLoginBannerImages } from "./hooks/use-login-banner-images";
export { useRefreshJurisdictions } from "./hooks/use-refresh-jurisdictions";
export { useAuthStore, type AuthUser } from "./stores/auth-store";
export { useJurisdictionStore } from "./stores/jurisdiction-store";
export { isSessionRemembered, setRememberSession } from "./stores/session-persistence";
export { useLocaleStore } from "./stores/locale-store";
export { useUiStore } from "./stores/ui-store";
export { I18nProvider } from "./i18n/provider";
export { initI18n, loadModules, reloadModule, setLocale, i18n } from "./i18n";
export { useTranslate } from "./i18n/useTranslate";
export { useModuleI18n } from "./i18n/useModuleI18n";
export { translateOr } from "./i18n/translate-or";
export { persistActiveLocale, readActiveLocale } from "./i18n/locale-persistence";
export {
  getAllKnownModules,
  getLoadedModulesForLocale,
  markModuleLoaded,
  readModulePayload,
  removeModuleFromLocale,
  writeModulePayload,
} from "./i18n/module-cache";
export {
  convertToLocale,
  convertToLocaleData,
  getCityLocale,
  getDefaultLanguage,
  getDefaultLocalizationModules,
  getLocalityCode,
  getLocaleDefault,
  getLocaleRegion,
  getMohallaLocale,
  getRevenueLocalityCode,
  getTransformedLocale,
  normalizeLocale,
  namespaceToDigitModule,
  sortDropdownNames,
  toTenantLocale,
} from "./i18n/locale-utils";
export {
  aggregateBoundaryCodes,
  aggregateBoundaryTypes,
  buildJurisdictionBoundaries,
  jurisdictionsForRoles,
  type JurisdictionBoundaries,
} from "./utils/boundary-util";
export {
  buildBoundaryCodeSelection,
  buildBoundaryDataTree,
  EMPTY_BOUNDARY_SELECTION,
  pruneBoundarySelection,
  type BoundaryDataNode,
  type BoundarySelection,
} from "./utils/boundary-selection";
export {
  filterRolesForEmployeeTenant,
  hydrateEmployeeJurisdictions,
} from "./utils/employee-session";
export {
  hasRole,
  hasAnyRole,
  isProjectManager,
  PROJECT_MANAGER_ROLE,
  type RoleLike,
} from "./utils/roles";
export {
  MACHINE_END_USER_PHOTO_DOCUMENT_TYPE,
  MACHINE_MEDIA_GROUPS,
  MACHINE_SECTION_IDS,
  REVIEW_SECTION_LABELS,
  SOLAR_SECTION_IDS,
  type MachineSectionId,
  type SolarSectionId,
} from "./utils/activity-review/review-sections";
export {
  AMC_DEFAULTS_MISSING,
  AMC_INSTALLATION_NOT_READY,
  amcErrorText,
  type AmcErrorRow,
} from "./utils/amc-errors";
export {
  amcFieldStaffChangeText,
  amcVendorChangeWarning,
  hasAmcFieldStaffChanged,
  type AmcFieldStaffResult,
  type AmcFieldStaffUpdateResponse,
} from "./utils/amc-field-staff-change";
export {
  APPROVED_NOTE_DAYS,
  canRequestMobileChange,
  createMobileChangeSchema,
  formatMobileChangeDate,
  formatMobileNumber,
  INDIAN_MOBILE_REGEX,
  isWithinDays,
  MOBILE_CHANGE_REQUESTER_ROLE,
  MOBILE_CHANGE_STATUS,
  mobileChangeErrorMessage,
  sanitizeNewMobileInput,
  toMobileChangeRequestPage,
  toMobileChangeRequestView,
  toMobileChangeRequestViews,
  type MobileChangeRequestView,
} from "./utils/mobile-change-request";
export {
  createInstallationReportZip,
  installationReportFilename,
  installationReportsZipName,
  isPdfFile,
  saveFile,
  type InstallationReportFile,
} from "./utils/installation-report-zip";
// An installation's report as the field team submitted it, read by the modules that list or review
// field plan installations.
export {
  searchActivityFacilities,
  type ActivityFacilitySearchCriteria,
} from "./api/activity-facility";
export { searchAssets, type AssetSearchCriteria } from "./api/asset";
export { fetchFileHeaders, type FileHeaders } from "./api/file-details";
export { fetchInstallationReportFile } from "./api/installation-report-file";
export {
  ACTIVITY_FACILITIES_QUERY_KEY,
  ACTIVITY_FACILITY_DETAIL_QUERY_KEY,
  useActivityFacilities,
  useActivityFacilityDetail,
  type UseActivityFacilitiesOptions,
} from "./hooks/use-activity-facilities";
export { useFacilityAssets } from "./hooks/use-facility-assets";
export {
  InstallationReportDownloadError,
  useDownloadInstallationReport,
  useDownloadInstallationReportsZip,
  type InstallationReportSearch,
} from "./hooks/use-installation-report-downloads";
export { useInstallationImageCriteria } from "./hooks/use-installation-image-criteria";
export { useSectionDocuments, type SectionDocumentsState } from "./hooks/use-section-documents";
export type {
  ActivityFacilityBoundary,
  ActivityFacilityRecord,
  ActivityFacilityRow,
  ActivityFacilitySearchResponse,
  ActivityTransaction,
  ActivityWorkflowStep,
  ReviewFacility,
  ReviewFacilitySearchResult,
  WorkflowDocument,
} from "./types/activity-facility";
export type { AssetSearchResponse, RegistryAsset, RegistryAssetDocument } from "./types/asset";
export type {
  AuditCheckpoint,
  AuditReason,
  AuditSectionReasons,
  FacilityReviewDetail,
  InstallationImageCriterion,
  ReviewAssetGroup,
  ReviewAssetItem,
  ReviewFacilityDetails,
  ReviewFile,
  SectionDocuments,
} from "./types/facility-review";
export type { InstallationReportDocument, InstallationReportSearchResponse } from "./types/installation-report";
export { assetCapacity, assetImageFileStoreIds, toAssetGroups } from "./utils/activity-review/asset-mapping";
export {
  blocksOfDistricts,
  FACILITY_STATUS_FILTER_CODES,
  facilityStatusTone,
  pruneBlocks,
  stateDistricts,
  STATUS_PENDING_QC_REVIEW,
  toBoundaryQuery,
  toStatusQuery,
  type FacilityStatusTone,
} from "./utils/activity-review/facility-filters";
export { toReviewFacility } from "./utils/activity-review/facility-mapping";
export { buildAuditTrail, toFacilityReviewDetail } from "./utils/activity-review/facility-review-mapping";
export { buildReviewSections, type ReviewSection } from "./utils/activity-review/facility-review-sections";
export { criteriaForSystemType, type InstallationImageMasterEntry } from "./utils/activity-review/installation-images";
export { isRectificationSite } from "./utils/activity-review/rectification";
export {
  formatFileSize,
  groupSectionDocuments,
  hasReportDocuments,
  hasWarrantyCard,
  installationImageSection,
  isImageFile,
  isMediaDocument,
  isSectionDocument,
  REPORT_SECTION,
  sectionDocuments,
  toReviewFile,
  WARRANTY_CARD_SECTION,
  type LoadedDocument,
} from "./utils/activity-review/review-documents";
export { formatEpochDdMmYyyy, formatEpochMmDdYyyy } from "./utils/date-format";
export { fillPlaceholders } from "./utils/fill-placeholders";
export type { ModuleDefinition, ModuleOverview, NavItem } from "./modules/types";
