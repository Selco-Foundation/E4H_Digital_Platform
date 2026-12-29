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
  type HrmsEmployeeSearchCriteria,
  type HrmsEmployeeUser,
} from "./api/hrms";
export {
  fetchBoundaryRelations,
  type BoundaryHierarchy,
  type BoundaryNode,
} from "./api/boundary";
export { fetchFacilities, type FacilitySummary } from "./api/facility";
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
export { useRouteFilters } from "./hooks/use-route-filters";
export { useFacility } from "./hooks/use-facility";
export { useLanguages } from "./hooks/use-languages";
export { useLoginBannerImages } from "./hooks/use-login-banner-images";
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
export { fillPlaceholders } from "./utils/fill-placeholders";
export { EMAIL_PATTERN } from "./utils/email-pattern";
export { downloadFile, getUrlExtension, saveBlob } from "./utils/download";
export { formatFileSize, getAttachmentKind, getFileName } from "./utils/file";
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
export { getPasswordRuleChecks, isValidPassword, type PasswordRuleCheck } from "./utils/password-policy";
export type { ModuleDefinition, ModuleOverview, NavItem } from "./modules/types";
