import { translateOr, useTranslate } from "@/shared";
import {
  Button,
  CircleCheckBigIcon,
  cn,
  DateField,
  FormSectionCard,
  Input,
  PlusIcon,
  SearchableSelect,
  Skeleton,
  Trash2Icon,
  UserIcon,
} from "@/ui";
import { Fragment, useId, type ReactNode } from "react";
import type {
  ActivityMaster,
  AssignableUser,
  AssignmentErrors,
  AssignmentField,
  AssignmentRow,
  Organisation,
} from "../../types/field-plan";
import { ASSIGNMENT_FIELDS, assignableUserLabel, usersForRow } from "../../utils/field-plan-wizard";
import { STEP_TITLE_CLASS } from "../create-project/step-styles";

interface ActivityDetailsStepProps {
  rows: AssignmentRow[];
  errors: AssignmentErrors;
  /** The plan's activities, in order. */
  activityCodes: string[];
  activities: ActivityMaster[];
  organisations: Organisation[];
  users: AssignableUser[];
  loading?: boolean;
  /** The plan's dates, `yyyy-MM-dd`: an assignment's must fall inside them. */
  planStartDate: string;
  planEndDate: string;
  onChange: (key: string, field: AssignmentField, value: string) => void;
  onAdd: (activityCode: string) => void;
  onRemove: (row: AssignmentRow) => void;
  /** Saves the table on its own; without it there is no Save button and the wizard's submit sends it. */
  onSave?: () => void;
  saving?: boolean;
  disabled?: boolean;
  /** The columns shown, in this order; every field by default. */
  fields?: AssignmentField[];
  /** The card's own title and description in place of the field plan's. */
  text?: { title: string; description: string };
}

/** Each column's least width in the table, so its field stays usable. */
const FIELD_MIN_WIDTH: Record<AssignmentField, string> = {
  startDate: "min-w-[180px]",
  endDate: "min-w-[180px]",
  poNumber: "min-w-[160px]",
  organizationId: "min-w-[200px]",
  roleCode: "min-w-[180px]",
  userUuid: "min-w-[260px]",
};

// The style guide's table header; rows are taller than its 40px so the fields fit, and stay one
// height whatever is picked, as errors show as a red border and an icon rather than text below.
const HEADER_CELL = "h-10 px-5 py-0 text-left text-body-13 whitespace-nowrap text-neutral-950";
const BODY_CELL = "h-16 px-5 py-0 align-middle";

interface RowFieldsProps {
  row: AssignmentRow;
  rowErrors: Partial<Record<AssignmentField, true>>;
  props: ActivityDetailsStepProps;
  /** In the phone cards fields carry their own label; in the table the column header names them. */
  withLabels: boolean;
}

/** One assignment's fields, laid out by whoever renders them. */
function useRowFields({ row, rowErrors, props, withLabels }: RowFieldsProps) {
  const { t } = useTranslate();
  const poId = useId();
  const { activities, organisations, users, planStartDate, planEndDate, onChange, disabled } = props;
  const required = translateOr(t, "CORE_COMMON_REQUIRED", "Required");
  const errorOf = (field: AssignmentField) => (rowErrors[field] ? required : undefined);
  const labels = {
    startDate: translateOr(t, "PM_FP_START_DATE", "Start Date"),
    endDate: translateOr(t, "PM_FP_END_DATE", "End Date"),
    poNumber: translateOr(t, "PM_FP_PO_NUMBER", "PO Number"),
    organizationId: translateOr(t, "PM_FP_ORGANIZATION", "Organization"),
    roleCode: translateOr(t, "PM_FP_ROLE", "Role"),
    userUuid: translateOr(t, "PM_FP_EMAIL", "Email"),
  };
  const labelProps = (field: AssignmentField) =>
    withLabels ? { label: labels[field], required: true } : { ariaLabel: labels[field] };

  const roleOptions = activities.find((activity) => activity.code === row.activityCode)?.roles ?? [];
  const organisationOptions = organisations.map((organisation) => ({
    code: organisation.id,
    name: organisation.name ?? organisation.id,
  }));
  const candidates = usersForRow(row, users);
  const picked = users.find((user) => user.uuid === row.userUuid);
  const userOptions = [...candidates, ...(picked && !candidates.includes(picked) ? [picked] : [])].map((user) => ({
    code: user.uuid,
    name: assignableUserLabel(user),
  }));

  return {
    startDate: (
      <DateField
        {...labelProps("startDate")}
        value={row.startDate}
        min={planStartDate || undefined}
        max={row.endDate || planEndDate || undefined}
        disabled={disabled}
        error={errorOf("startDate")}
        errorAsTooltip={!withLabels}
        onChange={(value) => onChange(row.key, "startDate", value)}
      />
    ),
    endDate: (
      <DateField
        {...labelProps("endDate")}
        value={row.endDate}
        min={row.startDate || planStartDate || undefined}
        max={planEndDate || undefined}
        disabled={disabled}
        error={errorOf("endDate")}
        errorAsTooltip={!withLabels}
        onChange={(value) => onChange(row.key, "endDate", value)}
      />
    ),
    poNumber: (
      <div className="min-w-0 space-y-1.5">
        {withLabels ? (
          <label htmlFor={poId} className="text-sm font-medium text-foreground">
            {labels.poNumber}
            <span className="text-destructive" aria-hidden="true">*</span>
            <span className="sr-only"> (required)</span>
          </label>
        ) : null}
        <Input
          id={poId}
          value={row.poNumber}
          disabled={disabled}
          aria-label={withLabels ? undefined : labels.poNumber}
          aria-invalid={rowErrors.poNumber ? true : undefined}
          title={rowErrors.poNumber ? required : undefined}
          // A PO number has no spaces, as installation-ui keeps it.
          onChange={(event) => onChange(row.key, "poNumber", event.target.value.replace(/\s/g, ""))}
        />
        {withLabels && rowErrors.poNumber ? <p className="text-xs text-destructive">{required}</p> : null}
      </div>
    ),
    organizationId: (
      <SearchableSelect
        {...labelProps("organizationId")}
        value={row.organizationId}
        options={organisationOptions}
        disabled={disabled}
        error={errorOf("organizationId")}
        errorAsTooltip={!withLabels}
        onChange={(option) => onChange(row.key, "organizationId", option?.code ?? "")}
      />
    ),
    roleCode: (
      <SearchableSelect
        {...labelProps("roleCode")}
        value={row.roleCode}
        options={roleOptions}
        keepOrder
        disabled={disabled}
        error={errorOf("roleCode")}
        errorAsTooltip={!withLabels}
        onChange={(option) => onChange(row.key, "roleCode", option?.code ?? "")}
      />
    ),
    userUuid: (
      <SearchableSelect
        {...labelProps("userUuid")}
        value={row.userUuid}
        options={userOptions}
        disabled={disabled || !row.organizationId}
        error={errorOf("userUuid")}
        errorAsTooltip={!withLabels}
        onChange={(option) => onChange(row.key, "userUuid", option?.code ?? "")}
      />
    ),
  };
}

function RowAction({ row, onlyNewRow, props }: Readonly<{ row: AssignmentRow; onlyNewRow: boolean; props: ActivityDetailsStepProps }>) {
  const { t } = useTranslate();
  if (row.isEmailSent) {
    const sent = translateOr(t, "ES_PM_ASSIGNMENT_EMAIL_SENT", "The user has been told by email");
    return (
      <span className="inline-flex size-9 items-center justify-center" title={sent}>
        <CircleCheckBigIcon className="text-success-100" aria-hidden="true" />
        <span className="sr-only">{sent}</span>
      </span>
    );
  }
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className="text-black"
      disabled={props.disabled || onlyNewRow}
      onClick={() => props.onRemove(row)}
      aria-label={translateOr(t, "ES_PM_REMOVE_ASSIGNMENT", "Remove assignment")}
      title={translateOr(t, "ES_PM_REMOVE_ASSIGNMENT", "Remove assignment")}
    >
      <Trash2Icon className="size-5" aria-hidden="true" />
    </Button>
  );
}

function TableRow({
  row,
  index,
  activityCell,
  onlyNewRow,
  props,
}: Readonly<{
  row: AssignmentRow;
  index: number;
  activityCell: ReactNode;
  onlyNewRow: boolean;
  props: ActivityDetailsStepProps;
}>) {
  const fields = useRowFields({ row, rowErrors: props.errors[row.key] ?? {}, props, withLabels: false });
  return (
    <tr className={cn(index % 2 === 0 && "bg-primary-50")}>
      {activityCell}
      {(props.fields ?? ASSIGNMENT_FIELDS).map((field) => (
        <td key={field} className={cn(BODY_CELL, FIELD_MIN_WIDTH[field])}>
          {fields[field]}
        </td>
      ))}
      <td className={cn(BODY_CELL, "w-14 px-2")}>
        <RowAction row={row} onlyNewRow={onlyNewRow} props={props} />
      </td>
    </tr>
  );
}

function RowCard({ row, onlyNewRow, props }: Readonly<{ row: AssignmentRow; onlyNewRow: boolean; props: ActivityDetailsStepProps }>) {
  const fields = useRowFields({ row, rowErrors: props.errors[row.key] ?? {}, props, withLabels: true });
  const shown = props.fields ?? ASSIGNMENT_FIELDS;
  const withDates = shown.includes("startDate") && shown.includes("endDate");
  return (
    <li className="space-y-3 rounded-lg border border-border bg-neutral-25 p-4">
      <div className="flex justify-end">
        <RowAction row={row} onlyNewRow={onlyNewRow} props={props} />
      </div>
      {withDates ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {fields.startDate}
          {fields.endDate}
        </div>
      ) : null}
      {shown
        .filter((field) => !withDates || (field !== "startDate" && field !== "endDate"))
        .map((field) => (
          <Fragment key={field}>{fields[field]}</Fragment>
        ))}
    </li>
  );
}

/**
 * Who does each activity, one row per person: dates, PO number, organisation, role and the
 * organisation's user holding that role, or the subset `fields` names. On a phone the rows are cards.
 */
export function ActivityDetailsStep(props: Readonly<ActivityDetailsStepProps>) {
  const { t } = useTranslate();
  const {
    rows,
    activityCodes,
    activities,
    loading = false,
    onAdd,
    onSave,
    saving = false,
    disabled = false,
    fields = ASSIGNMENT_FIELDS,
    text,
  } = props;
  const columnLabels: Record<AssignmentField, string> = {
    startDate: translateOr(t, "PM_FP_START_DATE", "Start Date"),
    endDate: translateOr(t, "PM_FP_END_DATE", "End Date"),
    poNumber: translateOr(t, "PM_FP_PO_NUMBER", "PO Number"),
    organizationId: translateOr(t, "PM_FP_ORGANIZATION", "Organization"),
    roleCode: translateOr(t, "PM_FP_ROLE", "Role"),
    userUuid: translateOr(t, "PM_FP_EMAIL", "Email"),
  };

  const groups = activityCodes.map((activityCode) => {
    const visible = rows.filter((row) => row.activityCode === activityCode && !row.removed);
    return {
      activityCode,
      name: activities.find((activity) => activity.code === activityCode)?.name ?? activityCode,
      rows: visible,
      onlyNewRow: (row: AssignmentRow) => !row.saved && visible.length === 1,
    };
  });

  // With one activity its Add Role sits under the table, outside the horizontal scroll, so it stays
  // in view; with several, each sits under its own activity's rows to say which one it adds to.
  const addInTable = groups.length > 1;

  // The style guide's small primary button.
  const addButton = (activityCode: string) => (
    <Button type="button" size="sm" disabled={disabled} onClick={() => onAdd(activityCode)}>
      <PlusIcon aria-hidden="true" />
      {translateOr(t, "PM_ACTION_ADD_ROLE", "Add Role")}
    </Button>
  );

  let body;
  if (loading) {
    body = <Skeleton className="h-48 w-full" />;
  } else {
    let rowIndex = 0;
    body = (
      <>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={HEADER_CELL}>{translateOr(t, "PM_FP_ACTIVITY", "Activity")}</th>
                {fields.map((field) => (
                  <th key={field} className={HEADER_CELL}>
                    {columnLabels[field]}
                  </th>
                ))}
                <th className={HEADER_CELL}>
                  <span className="sr-only">{translateOr(t, "CS_COMMON_ACTIONS", "Actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => (
                <Fragment key={group.activityCode}>
                  {group.rows.map((row, index) => (
                    <TableRow
                      key={row.key}
                      row={row}
                      index={rowIndex++}
                      onlyNewRow={group.onlyNewRow(row)}
                      props={props}
                      activityCell={
                        index === 0 ? (
                          // Spans the Add Role row under the activity's rows too, when there is one.
                          <td
                            rowSpan={group.rows.length + (addInTable ? 1 : 0)}
                            className="min-w-[160px] border-r border-border bg-neutral-25 px-5 py-3 align-top"
                          >
                            <span className="text-body-12 text-neutral-950">{group.name}</span>
                          </td>
                        ) : null
                      }
                    />
                  ))}
                  {addInTable ? (
                    <tr>
                      <td colSpan={fields.length + 1} className="px-5 py-3 text-right">
                        {addButton(group.activityCode)}
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        {!addInTable && groups[0] ? (
          <div className="hidden justify-end md:flex">{addButton(groups[0].activityCode)}</div>
        ) : null}

        <div className="space-y-6 md:hidden">
          {groups.map((group) => (
            <section key={group.activityCode} className="space-y-3">
              <h3 className="text-body-10 text-neutral-950">{group.name}</h3>
              <ul className="space-y-3">
                {group.rows.map((row) => (
                  <RowCard key={row.key} row={row} onlyNewRow={group.onlyNewRow(row)} props={props} />
                ))}
              </ul>
              <div className="flex justify-end">{addButton(group.activityCode)}</div>
            </section>
          ))}
        </div>
      </>
    );
  }

  return (
    <FormSectionCard
      icon={UserIcon}
      titleClassName={STEP_TITLE_CLASS}
      title={text?.title ?? translateOr(t, "PM_CREATE_FIELD_PLAN_HEAD_ACTIVITY_DETAILS", "Activity Details")}
      description={
        text?.description ??
        translateOr(
          t,
          "ES_PM_ACTIVITY_DETAILS_DESC",
          "Assign who does each activity. Every role the activity needs must be given to someone.",
        )
      }
    >
      <div className="space-y-4">
        {body}
        {onSave ? (
          <div className="flex justify-end">
            <Button type="button" variant="outline" size="sm" onClick={onSave} disabled={disabled || loading} loading={saving}>
              {translateOr(t, "CORE_COMMON_SAVE", "Save")}
            </Button>
          </div>
        ) : null}
      </div>
    </FormSectionCard>
  );
}
