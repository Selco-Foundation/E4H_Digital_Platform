import { contextPath } from "@/shared";
import { PM_ROUTES } from "../constants/routes";

export function pmProjectsPath() {
  return `/${contextPath()}${PM_ROUTES.projects}`;
}

export function pmCreateProjectPath() {
  return `/${contextPath()}${PM_ROUTES.createProject}`;
}

/** A project's page: its field plans, assessment plans and AMCs, as installation-ui opens it. */
export function pmProjectFieldPlansPath(projectId: string) {
  return `${pmProjectPath(projectId)}/field-plans`;
}

function pmProjectPath(projectId: string) {
  return `/${contextPath()}${PM_ROUTES.project}/${projectId}`;
}

/** The project's own details, each part with its edit into the project wizard. */
export function pmProjectDetailsPath(projectId: string) {
  return `${pmProjectPath(projectId)}/details`;
}

export function pmCreateAssessmentPlanPath(projectId: string) {
  return `${pmProjectPath(projectId)}/assessment/create`;
}

export function pmCreateFieldPlanPath(projectId: string) {
  return `${pmProjectPath(projectId)}/field-plan/create`;
}

export function pmCreateAmcPlanPath(projectId: string) {
  return `${pmProjectPath(projectId)}/amc/create`;
}

export function pmFieldPlansPath() {
  return `/${contextPath()}${PM_ROUTES.fieldPlans}`;
}

/** A field plan's installations, as installation-ui opens a field plan from the Field Plans list. */
export function pmFieldPlanFacilitiesPath(fieldPlanId: string) {
  return `${pmFieldPlansPath()}/${fieldPlanId}/facilities`;
}

/** One installation of a field plan: its facts, history and submitted report, read only. */
export function pmFacilityActivityDetailsPath(fieldPlanId: string, activityFacilityId: string) {
  return `${pmFieldPlanFacilitiesPath(fieldPlanId)}/${activityFacilityId}/details`;
}

export function pmAssessmentPlanPath(projectId: string, assessmentPlanId: string) {
  return `${pmProjectPath(projectId)}/assessment/${assessmentPlanId}/details`;
}

/** Every facility under AMC, as installation-ui's AMCs list. */
export function pmAmcConfigurationsPath() {
  return `/${contextPath()}${PM_ROUTES.amcConfigurations}`;
}

/** One facility's AMC visits. */
export function pmAmcVisitsPath(configurationId: string) {
  return `${pmAmcConfigurationsPath()}/${configurationId}/visits`;
}

/** One AMC visit: its facts, report and history. */
export function pmAmcVisitDetailsPath(configurationId: string, visitId: string) {
  return `${pmAmcVisitsPath(configurationId)}/${visitId}/details`;
}

/** Every registered facility in the user's area. */
export function pmFacilitiesPath() {
  return `/${contextPath()}${PM_ROUTES.facilities}`;
}

/** One registered facility; its id holds slashes ("FAC/2026/53308"), so it is encoded into one segment. */
export function pmFacilityDetailsPath(facilityId: string) {
  return `${pmFacilitiesPath()}/${encodeURIComponent(facilityId)}/details`;
}

/** One facility of an assessment plan: its assessments, their answers and its result. */
export function pmAssessmentFacilityPath(projectId: string, assessmentPlanId: string, planFacilityId: string) {
  return `${pmProjectPath(projectId)}/assessment/${assessmentPlanId}/facilities/${planFacilityId}/details`;
}
