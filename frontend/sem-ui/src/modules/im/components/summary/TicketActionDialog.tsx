import { translateOr, useTranslate } from "@/shared";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
} from "@/ui";
import { Camera, Files } from "lucide-react";
import { useId, useState } from "react";
import { UPLOAD_LIMITS } from "../../constants/create-ticket";
import { useTicketActionOptions } from "../../hooks/use-ticket-action-options";
import { useTicketUploads } from "../../hooks/use-ticket-uploads";
import type { Incident } from "../../types/incident-details";
import {
  buildActionRequest,
  commentRule,
  getActionForm,
  previousOutOfWarrantyAnswers,
  resolveAssignee,
  validateAction,
  type LocalizedText,
  type OutOfWarrantyAnswers,
  type SparePartAnswers,
  type TicketAction,
} from "../../utils/ticket-actions";
import { Field } from "../raise/StepCard";
import { UploadField } from "../raise/UploadField";

type ActionInput = Parameters<typeof buildActionRequest>[3];

/** Where the ticket is in its workflow, for the rules that depend on it. */
export interface ActionContext {
  currentState?: string;
  currentOwnerUuid?: string;
  outOfWarrantyVendorUuid?: string;
  selfUuid?: string;
  /** The roles that can act next if this action is taken, i.e. who it can be assigned to. */
  assigneeRoles: string[];
}

interface TicketActionDialogProps {
  action: TicketAction;
  incident: Incident;
  context: ActionContext;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (input: ActionInput) => void;
}

// The Figma's text box: 3.5px corners, no resize handle, a faint placeholder.
const TEXTAREA =
  "w-full resize-none rounded-[3.5px] border border-neutral-300 bg-neutral-25 px-3 py-2 text-body-9 text-neutral-950 outline-none placeholder:text-neutral-300 focus-visible:border-primary-500 focus-visible:ring-2 focus-visible:ring-primary-100";
// The Reopen frame's buttons: 40px, 16px text, 8px corners; full width side by side on phones.
const FOOTER_BUTTON = "h-10 flex-1 rounded-lg px-4 text-body-7 sm:flex-none";
const SELECT_TRIGGER = "h-10 w-full rounded-md border-neutral-300 bg-neutral-25 text-body-9 text-neutral-950";

const EMPTY_OOW: OutOfWarrantyAnswers = {
  oowIssue: "",
  oowRootCause: "",
  oowRecommendedSolution: "",
  oowTimeToResolve: "",
  oowTotalCostOfSolution: "",
};

/** One Take Action form (reopen, assign, resolve…), with micro-ui's fields and checks for that action. */
export function TicketActionDialog({ action, incident, context, isSubmitting, onClose, onSubmit }: TicketActionDialogProps) {
  const { t } = useTranslate();
  const ids = useId();
  const say = (text: LocalizedText) => translateOr(t, text.key, text.fallback);

  const form = getActionForm(action, context.currentState);
  const options = useTicketActionOptions(form, incident, context.assigneeRoles);
  const uploads = useTicketUploads({
    document: {
      ...UPLOAD_LIMITS.document,
      maxFiles: form.documents.max,
      accept: form.documents.accept,
      pattern: form.documents.pattern,
    },
  });

  const [reasonCode, setReasonCode] = useState("");
  const [assigneeUuid, setAssigneeUuid] = useState("");
  const [comments, setComments] = useState("");
  const [oow, setOow] = useState<OutOfWarrantyAnswers>(
    () => (action === "SUBMIT" ? previousOutOfWarrantyAnswers(incident) : undefined) ?? EMPTY_OOW,
  );
  const [spc, setSpc] = useState<SparePartAnswers>({ spcRootAnalysis: "", spcSparePartToBeReplaced: "" });
  const [error, setError] = useState<LocalizedText>();

  // Spare part photos only; every other action takes documents as well.
  const imagesOnly = !/pdf/i.test(form.documents.accept);
  const reason = options.reasons.find((option) => option.code === reasonCode);
  const comment = commentRule(form, reason);

  const submit = () => {
    const values = {
      reason,
      assigneeUuid: assigneeUuid || undefined,
      comments,
      documentCount: uploads.documents.length,
      oow,
      spc,
    };
    const problem = validateAction(form, values, context.currentState);
    setError(problem);
    if (problem) {
      return;
    }
    onSubmit({
      assigneeUuid: resolveAssignee(action, { ...context, picked: values.assigneeUuid }),
      comments,
      documents: uploads.documents,
      reason,
      oow: form.outOfWarranty ? oow : undefined,
      spc: form.sparePart ? spc : undefined,
    });
  };

  const longText = (
    label: LocalizedText,
    value: string,
    onChange: (value: string) => void,
    id: string,
  ) => (
    <Field label={say(label)} required htmlFor={id}>
      <textarea id={id} rows={3} value={value} onChange={(event) => onChange(event.target.value)} className={TEXTAREA} />
    </Field>
  );

  return (
    <Dialog open onOpenChange={(open) => (!open && !isSubmitting ? onClose() : undefined)}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[calc(100%-2rem)] gap-5 rounded-[24px] bg-neutral-25 p-6 sm:max-w-[499px]"
      >
        <DialogHeader>
          <DialogTitle className="text-h7 text-neutral-950">{say(form.title)}</DialogTitle>
          <DialogDescription className="sr-only">
            {translateOr(t, "IM_TAKE_ACTION_DESC", "Fill in the details to update the ticket")}
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-1 max-h-[65vh] space-y-4 overflow-y-auto px-1">
          {form.reason ? (
            <Field label={say(form.reason.label)} required htmlFor={`${ids}-reason`}>
              <Select
                value={reasonCode}
                onValueChange={(code) => {
                  setReasonCode(code);
                  // micro-ui clears the comment when a send back or out of scope reason changes.
                  if (action === "SENDBACK" || action === "MARK_OUT_OF_SCOPE") setComments("");
                }}
              >
                <SelectTrigger id={`${ids}-reason`} className={SELECT_TRIGGER}>
                  <SelectValue placeholder={translateOr(t, "IM_SELECT", "Select")} />
                </SelectTrigger>
                <SelectContent>
                  {options.reasons.map((option) => (
                    <SelectItem key={option.code} value={option.code} className="text-body-9">
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : null}

          {form.pickAssignee ? (
            <Field label={translateOr(t, "CS_COMMON_EMPLOYEE_NAME", "Employee name")} required htmlFor={`${ids}-assignee`}>
              <Select value={assigneeUuid} onValueChange={setAssigneeUuid}>
                <SelectTrigger id={`${ids}-assignee`} className={SELECT_TRIGGER}>
                  <SelectValue
                    placeholder={
                      options.isLoading
                        ? translateOr(t, "CS_COMMON_LOADING", "Loading...")
                        : options.assignees.length
                          ? translateOr(t, "IM_SELECT", "Select")
                          : translateOr(t, "IM_NO_EMPLOYEES", "No employees found")
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {options.assignees.map((person) => (
                    <SelectItem key={person.uuid} value={person.uuid} className="text-body-9">
                      {person.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : null}

          {form.outOfWarranty ? (
            <>
              {longText({ key: "OOW_ACTION_ISSUE_OBSERVATION", fallback: "Issue observed" }, oow.oowIssue, (value) => setOow({ ...oow, oowIssue: value }), `${ids}-oow-issue`)}
              {longText({ key: "OOW_ACTION_ISSUE_ROOT_CAUSE", fallback: "Root cause" }, oow.oowRootCause, (value) => setOow({ ...oow, oowRootCause: value }), `${ids}-oow-cause`)}
              {longText({ key: "OOW_ACTION_ISSUE_SOLUTION", fallback: "Recommended solution" }, oow.oowRecommendedSolution, (value) => setOow({ ...oow, oowRecommendedSolution: value }), `${ids}-oow-solution`)}
              <Field label={translateOr(t, "OOW_ACTION_ISSUE_RESOLUTION_TIME", "Time to resolve")} required htmlFor={`${ids}-oow-time`}>
                <Input
                  id={`${ids}-oow-time`}
                  value={oow.oowTimeToResolve}
                  onChange={(event) => setOow({ ...oow, oowTimeToResolve: event.target.value })}
                  className="h-9 bg-neutral-25 text-body-9"
                />
              </Field>
              <Field label={translateOr(t, "OOW_ACTION_ISSUE_SOLUTION_COST", "Total cost of solution")} required htmlFor={`${ids}-oow-cost`}>
                <Input
                  id={`${ids}-oow-cost`}
                  type="number"
                  inputMode="decimal"
                  value={oow.oowTotalCostOfSolution}
                  onChange={(event) => setOow({ ...oow, oowTotalCostOfSolution: event.target.value })}
                  onWheel={(event) => event.currentTarget.blur()}
                  className="h-9 bg-neutral-25 text-body-9"
                />
              </Field>
            </>
          ) : null}

          {form.sparePart ? (
            <>
              {longText({ key: "SPC_ACTION_ROOT_CAUSE_ANALYSIS", fallback: "Root cause analysis" }, spc.spcRootAnalysis, (value) => setSpc({ ...spc, spcRootAnalysis: value }), `${ids}-spc-cause`)}
              {longText({ key: "SPC_ACTION_SPARE_PART_TO_BE_REPLACED", fallback: "Spare part to be replaced" }, spc.spcSparePartToBeReplaced, (value) => setSpc({ ...spc, spcSparePartToBeReplaced: value }), `${ids}-spc-part`)}
            </>
          ) : null}

          {comment.show ? (
            <Field
              label={translateOr(t, "CS_COMMON_EMPLOYEE_COMMENTS", "Comments")}
              required={comment.required}
              htmlFor={`${ids}-comments`}
              hint={
                form.assignOutOfScopeHint
                  ? translateOr(t, "ASSIGN_OOS_COMMENT_DESC", "Explain in at least 50 characters why the ticket is being assigned")
                  : undefined
              }
            >
              <textarea
                id={`${ids}-comments`}
                value={comments}
                maxLength={1000}
                onChange={(event) => setComments(event.target.value)}
                placeholder={translateOr(t, "IM_DESCRIBE_ISSUE_PLACEHOLDER", "Describe the issue in detail...")}
                className={cn(TEXTAREA, "h-[119px]")}
              />
            </Field>
          ) : null}

          <UploadField
            kind="document"
            label={say(form.documents.label)}
            required={form.documents.required}
            emptyText={
              imagesOnly
                ? translateOr(t, "IM_TAP_TO_UPLOAD_IMAGES", "Tap to upload images")
                : translateOr(t, "IM_TAP_TO_UPLOAD_FILES", "Tap to upload files")
            }
            emptyIcon={imagesOnly ? Camera : Files}
            hint={say(form.documents.hint)}
            uploads={uploads}
          />
        </div>

        {error ? (
          <p role="alert" className="text-body-12 text-failure-100">
            {say(error)}
          </p>
        ) : null}

        <DialogFooter className="flex-row justify-center gap-3 pt-1 sm:justify-center">
          <Button type="button" variant="outline" className={FOOTER_BUTTON} onClick={onClose} disabled={isSubmitting}>
            {translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}
          </Button>
          <Button type="button" className={FOOTER_BUTTON} onClick={submit} disabled={isSubmitting || uploads.isUploading}>
            {/* Not CS_COMMON_SUBMIT: micro-ui's message for it is "Submit Revision". */}
            {translateOr(t, "IM_SUBMIT", "Submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
