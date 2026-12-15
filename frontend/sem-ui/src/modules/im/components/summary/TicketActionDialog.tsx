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
import { Camera, Files, Video } from "lucide-react";
import { useId, useState } from "react";
import { ACTION_UPLOAD_LIMITS } from "../../constants/create-ticket";
import { useTicketActionOptions } from "../../hooks/use-ticket-action-options";
import { useTicketUploads } from "../../hooks/use-ticket-uploads";
import type { AssessedIssue, Incident } from "../../types/incident-details";
import { assessedIssuePrompt, assessedIssueRule, currentAssessedIssue } from "../../utils/assessed-issue";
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
import { CountedTextarea } from "../common/CountedTextarea";
import { DIALOG_FOOTER_BUTTON, SELECT_TRIGGER, TEXTAREA_CLASS } from "../common/control-styles";
import { Field } from "../raise/StepCard";
import { UploadField } from "../raise/UploadField";
import { AssessedIssueField } from "./AssessedIssueField";
import { fillPlaceholders } from "../../utils/mobile-change-review";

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

const EMPTY_OOW: OutOfWarrantyAnswers = {
  oowIssue: "",
  oowRootCause: "",
  oowRecommendedSolution: "",
  oowTimeToResolve: "",
  oowTotalCostOfSolution: "",
};

/** The answers with each one's leading and trailing spaces dropped, as they are sent. */
function trimAll<T extends object>(answers: T): T {
  return Object.fromEntries(
    Object.entries(answers).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value]),
  ) as T;
}

/** One Take Action form (reopen, assign, resolve…), with micro-ui's fields and checks for that action. */
export function TicketActionDialog({ action, incident, context, isSubmitting, onClose, onSubmit }: TicketActionDialogProps) {
  const { t } = useTranslate();
  const ids = useId();
  const say = (text: LocalizedText) => translateOr(t, text.key, text.fallback);

  const form = getActionForm(action, context.currentState);
  const options = useTicketActionOptions(form, incident, context.assigneeRoles);
  const uploads = useTicketUploads({
    document: {
      ...ACTION_UPLOAD_LIMITS.document,
      maxFiles: form.documents.max,
      accept: form.documents.accept,
      pattern: form.documents.pattern,
    },
    video: { ...ACTION_UPLOAD_LIMITS.video, maxFiles: form.documents.videoMax },
  });

  const [reasonCode, setReasonCode] = useState("");
  const [assigneeUuid, setAssigneeUuid] = useState("");
  const [comments, setComments] = useState("");
  const [oow, setOow] = useState<OutOfWarrantyAnswers>(
    () => (action === "SUBMIT" ? previousOutOfWarrantyAnswers(incident) : undefined) ?? EMPTY_OOW,
  );
  const [spc, setSpc] = useState<SparePartAnswers>({ spcRootAnalysis: "", spcSparePartToBeReplaced: "" });
  // Pre-filled with the ticket's current assessed issue; sent only if it changes (buildActionRequest).
  const assessedRule = assessedIssueRule(incident, action, context.currentState);
  const [assessed, setAssessed] = useState<AssessedIssue>(
    () => currentAssessedIssue(incident) ?? { type: "", subType: "" },
  );
  const assessedIssue = assessedRule.show ? assessed : undefined;

  // Spare part photos only; every other action takes documents as well.
  const imagesOnly = !/pdf/i.test(form.documents.accept);
  const reason = options.reasons.find((option) => option.code === reasonCode);
  const comment = commentRule(form, reason, context.currentState);

  const values = {
    reason,
    assigneeUuid: assigneeUuid || undefined,
    comments,
    // Counted per box, as im-services counts them (IM_FILES_TOO_MANY, IM_VIDEOS_TOO_MANY).
    documentCount: uploads.doneCount("document"),
    videoCount: uploads.doneCount("video"),
    oow,
    spc,
    assessedIssue,
  };
  // Checked as the form is filled in: Submit stays off, and the hint says why, until it passes.
  const problem = validateAction(form, values, context.currentState);

  const submit = () => {
    if (problem) {
      return;
    }
    onSubmit({
      assigneeUuid: resolveAssignee(action, { ...context, picked: values.assigneeUuid }),
      comments: comments.trim(),
      documents: uploads.documents,
      reason,
      oow: form.outOfWarranty ? trimAll(oow) : undefined,
      spc: form.sparePart ? trimAll(spc) : undefined,
      assessedIssue,
    });
  };

  const longText = (
    label: LocalizedText,
    value: string,
    onChange: (value: string) => void,
    id: string,
  ) => (
    <Field label={say(label)} required htmlFor={id}>
      <textarea id={id} rows={3} value={value} onChange={(event) => onChange(event.target.value)} className={TEXTAREA_CLASS} />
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
            <Field label={translateOr(t, "CS_COMMON_EMPLOYEE_NAME", "Vendor Name")} required htmlFor={`${ids}-assignee`}>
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

          {assessedRule.show ? (
            <AssessedIssueField
              rule={assessedRule}
              prompt={say(assessedIssuePrompt(action, context.currentState))}
              value={assessed}
              onChange={setAssessed}
            />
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
              {form.commentMax ? (
                <CountedTextarea
                  id={`${ids}-comments`}
                  value={comments}
                  maxLength={form.commentMax}
                  onChange={setComments}
                  placeholder={translateOr(t, "IM_DESCRIBE_ISSUE_PLACEHOLDER", "Describe the issue in detail...")}
                  className="h-[119px]"
                />
              ) : (
                <textarea
                  id={`${ids}-comments`}
                  value={comments}
                  maxLength={1000}
                  onChange={(event) => setComments(event.target.value)}
                  placeholder={translateOr(t, "IM_DESCRIBE_ISSUE_PLACEHOLDER", "Describe the issue in detail...")}
                  className={cn(TEXTAREA_CLASS, "h-[119px]")}
                />
              )}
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

          {form.documents.videoMax > 0 ? (
            <UploadField
              kind="video"
              label={translateOr(t, "IM_ACTION_UPLOAD_VIDEO", "Upload Videos")}
              emptyText={translateOr(t, "IM_TAP_TO_UPLOAD_VIDEOS", "Tap to upload videos")}
              emptyIcon={Video}
              hint={fillPlaceholders(
                translateOr(t, "IM_ACTION_VIDEO_LIMIT", "Videos (MP4, MOV, AVI, WMV) up to 50 MB each, at most {{max}}"),
                { max: form.documents.videoMax },
              )}
              uploads={uploads}
            />
          ) : null}
        </div>

        {problem ? (
          <p role="status" className="text-body-12 text-neutral-500">
            {say(problem)}
          </p>
        ) : null}

        <DialogFooter className="flex-row justify-center gap-3 pt-1 sm:justify-center">
          <Button type="button" variant="outline" className={DIALOG_FOOTER_BUTTON} onClick={onClose} disabled={isSubmitting}>
            {translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}
          </Button>
          <Button
            type="button"
            className={DIALOG_FOOTER_BUTTON}
            onClick={submit}
            disabled={Boolean(problem) || uploads.isUploading || isSubmitting}
          >
            {say(form.submitLabel)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
