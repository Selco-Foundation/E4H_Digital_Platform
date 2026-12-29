import { translateOr, useAuthStore, useTranslate, type BoundaryHierarchy } from "@/shared";
import {
  Button,
  DIALOG_FIELDS,
  DIALOG_FOOTER,
  DIALOG_FOOTER_BUTTON,
  DialogFooter,
  Form,
  FormField,
  MultiSelect,
  PasswordField,
  TextFormField,
} from "@/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import type { OrgRole, OrgRoleGroup, OrgUser, OrgUserPayload } from "../../types/organisation";
import { assignableRoleGroups } from "../../utils/access";
import { pruneAssignmentGroups, toAssignments, toJurisdictions, type Assignment } from "../../utils/assignments";
import { passwordHint } from "../../utils/org-password";
import {
  createOrgUserSchema,
  toOrgUserFormValues,
  toOrgUserPayload,
  type OrgUserFormValues,
} from "../../utils/org-user-form";
import { roleGroupKey } from "../../utils/role-groups";
import { AssignmentsSection } from "./AssignmentsSection";

interface OrgUserFormProps {
  /** The user being edited; none when adding one. */
  user?: OrgUser;
  /** The organisation's role groups. */
  roleGroups: OrgRoleGroup[];
  orgRoles: OrgRole[];
  hierarchy: BoundaryHierarchy;
  canSetPassword: boolean;
  isSaving: boolean;
  onSubmit: (user: OrgUserPayload) => void;
  onCancel: () => void;
}

/** The Add and Edit User form: the user's details, roles, optional password, and where they work. */
export function OrgUserForm({
  user,
  roleGroups,
  orgRoles,
  hierarchy,
  canSetPassword,
  isSaving,
  onSubmit,
  onCancel,
}: OrgUserFormProps) {
  const { t } = useTranslate();
  const callerRoles = useAuthStore((state) => state.user?.roles);
  const schema = useMemo(() => createOrgUserSchema(t), [t]);
  const form = useForm<OrgUserFormValues>({
    resolver: zodResolver(schema),
    defaultValues: toOrgUserFormValues(user, roleGroups),
  });
  const { control } = form;
  const heldGroupKeys = form.watch("roleGroups");
  const [assignments, setAssignments] = useState<Assignment[]>(() =>
    pruneUnheldGroups(toAssignments(user?.jurisdictions ?? [], roleGroups), heldGroupKeys),
  );
  const [assignmentError, setAssignmentError] = useState<string>();

  // While an existing user has no role picked, what their assignments apply to is left alone.
  function pruneUnheldGroups(current: Assignment[], heldKeys: string[]) {
    return user?.roleCodes.length && !heldKeys.length ? current : pruneAssignmentGroups(current, heldKeys);
  }

  const handleValid = (values: OrgUserFormValues) => {
    const result = toJurisdictions(t, assignments, {
      groups: roleGroups,
      heldGroupKeys: values.roleGroups,
      orgRoles,
      hierarchy,
    });
    if ("error" in result) {
      setAssignmentError(result.error);
      return;
    }
    onSubmit(
      toOrgUserPayload(
        canSetPassword ? values : { ...values, password: "" },
        result.jurisdictions,
        roleGroups,
        orgRoles,
      ),
    );
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleValid)} className="flex min-w-0 flex-col gap-5" noValidate>
        <div className={DIALOG_FIELDS}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextFormField control={control} name="name" label={translateOr(t, "ORG_USER_NAME", "Name")} />
            <TextFormField
              control={control}
              name="userName"
              label={translateOr(t, "ORG_USER_USERNAME", "Username")}
              autoComplete="off"
            />
            <TextFormField
              control={control}
              name="mobileNumber"
              label={translateOr(t, "ORG_USER_CONTACT", "Contact")}
              type="tel"
              inputMode="numeric"
              maxLength={10}
            />
            <TextFormField
              control={control}
              name="emailId"
              label={translateOr(t, "ORG_USER_EMAIL", "Email")}
              type="email"
            />
            <div className="sm:col-span-2">
              <FormField
                control={control}
                name="roleGroups"
                render={({ field, fieldState }) => (
                  <MultiSelect
                    label={translateOr(t, "ORG_USER_ROLES", "Roles")}
                    required
                    options={assignableRoleGroups(roleGroups, callerRoles, user?.roleCodes).map((group) => ({
                      code: roleGroupKey(group),
                      name: group.name,
                    }))}
                    selected={field.value}
                    onChange={(keys) => {
                      field.onChange(keys);
                      setAssignments((current) => pruneUnheldGroups(current, keys));
                      setAssignmentError(undefined);
                    }}
                    error={fieldState.error?.message}
                  />
                )}
              />
            </div>
            {canSetPassword ? (
              <>
                <FormField
                  control={control}
                  name="password"
                  // The two are checked as a pair, so a change here can fix or break the other's error.
                  rules={{ deps: ["confirmPassword"] }}
                  render={({ field, fieldState }) => (
                    <PasswordField
                      label={translateOr(t, "ORG_USER_PASSWORD", "Password")}
                      hint={passwordHint(t, Boolean(user))}
                      value={field.value}
                      error={fieldState.error?.message}
                      onChange={field.onChange}
                    />
                  )}
                />
                <FormField
                  control={control}
                  name="confirmPassword"
                  rules={{ deps: ["password"] }}
                  render={({ field, fieldState }) => (
                    <PasswordField
                      label={translateOr(t, "ORG_USER_CONFIRM_PASSWORD", "Confirm Password")}
                      value={field.value}
                      error={fieldState.error?.message}
                      onChange={field.onChange}
                    />
                  )}
                />
              </>
            ) : null}
          </div>

          <AssignmentsSection
            assignments={assignments}
            onChange={(next) => {
              setAssignments(next);
              setAssignmentError(undefined);
            }}
            heldGroups={roleGroups.filter((group) => heldGroupKeys.includes(roleGroupKey(group)))}
            orgRoles={orgRoles}
            hierarchy={hierarchy}
            error={assignmentError}
          />
        </div>

        <DialogFooter className={DIALOG_FOOTER}>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className={DIALOG_FOOTER_BUTTON}
            disabled={isSaving}
            onClick={onCancel}
          >
            {translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}
          </Button>
          <Button type="submit" size="lg" className={DIALOG_FOOTER_BUTTON} disabled={isSaving} loading={isSaving}>
            {isSaving ? translateOr(t, "CORE_COMMON_SAVING", "Saving...") : translateOr(t, "CORE_COMMON_SAVE", "Save")}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
