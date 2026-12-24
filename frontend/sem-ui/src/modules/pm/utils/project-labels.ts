import { translateOr } from "@/shared";
import type { PlanKind } from "../types/plan";
import { humanizeStatus } from "./project-mapping";

type Translate = (key: string) => string;

/** A state's name from its boundary code's `Boundary_` key; the code while that key is missing. */
export function projectStateLabel(t: Translate, stateCode?: string): string {
  return stateCode ? translateOr(t, `Boundary_${stateCode}`, stateCode) : "-";
}

/** Any boundary's name from its `Boundary_` key; the code while that key is missing. */
export function boundaryLabel(t: Translate, code: string): string {
  return translateOr(t, `Boundary_${code}`, code);
}

export function projectStatusLabel(t: Translate, status: string): string {
  return translateOr(t, `PM_PROJECT_STATUS_${status}`, humanizeStatus(status));
}

const PLAN_STATUS_KEY_PREFIX: Record<PlanKind, string> = {
  assessment: "PM_ASSESSMENT_PLAN_STATUS_",
  field: "PM_FIELD_PLAN_STATUS_",
  amc: "AMC_STATUS_",
};

/** A plan's status under its own kind's keys, as installation-ui labels them; "-" when it has none. */
export function planStatusLabel(t: Translate, kind: PlanKind, status: string): string {
  return status ? translateOr(t, `${PLAN_STATUS_KEY_PREFIX[kind]}${status}`, humanizeStatus(status)) : "-";
}
