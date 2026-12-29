import { translateOr, useTranslate } from "@/shared";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
  previousQuotationCosts,
  resolveAssignee,
  validateAction,
  type LocalizedText,
  type OutOfWarrantyAnswers,
  type ResolveAnswers,
  type SparePartSubmission,
  type SparePartAnswers,
  type TicketAction,
} from "../../utils/ticket-actions";
import { CountedTextarea } from "../common/CountedTextarea";
import { DIALOG_FOOTER_BUTTON, SELECT_TRIGGER, TEXTAREA_CLASS } from "../common/control-styles";
import { Field } from "../raise/StepCard";
import { UploadField } from "../raise/UploadField";
import { AssessedIssueField } from "./AssessedIssueField";
import { AttachmentGallery } from "./AttachmentGallery";
import { CostFields } from "./CostFields";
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
  /** The vendor's last Spare-Part Change, shown on Out of Warranty after it. */
  sparePartSubmission?: SparePartSubmission;
  /** People the assignee list leaves out, such as the vendor the ticket is moving away from. */
  excludeAssigneeUuids?: string[];
}

interface TicketActionDialogProps {
  action: TicketAction;
  incident: Incident;
  context: ActionContext;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (input: ActionInput) => void;
}

const EMPTY_OOW: OutOfWarrantyAnswers = { issueObserved: "", fixRequired: "", componentCost: "", transportCost: "" };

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
  const options = useTicketActionOptions(form, incident, context.assigneeRoles, context.excludeAssigneeUuids);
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
  // Submit starts from the last answers; an updated quotation starts from the costs quoted last time.
  const [oow, setOow] = useState<OutOfWarrantyAnswers>(() =>
    action === "SUBMIT_UPDATED_QUOTATION"
      ? { ...EMPTY_OOW, ...previousQuotationCosts(incident) }
      : ((action === "SUBMIT" ? previousOutOfWarrantyAnswers(incident) : undefined) ?? EMPTY_OOW),
  );
  const [spc, setSpc] = useState<SparePartAnswers>({ issueObserved: "", sparePartToReplace: "" });
  const [resolve, setResolve] = useState<ResolveAnswers>({ issueObserved: "", resolutionProvided: "" });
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
    resolve,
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
      oow: form.outOfWarranty || form.costsOnly ? trimAll(oow) : undefined,
      spc: form.sparePart ? trimAll(spc) : undefined,
      resolve: form.vendorResolve ? trimAll(resolve) : undefined,
      assessedIssue,
    });
  };

  return (
    <Dialog open onOpenChange={(open) => (!open && !isSubmitting ? onClose() : undefined)}>
      <DialogContent
        showCloseButton={false}
        className="inset-0 m-auto h-fit max-w-[calc(100%-2rem)] translate-x-0 translate-y-0 gap-5 rounded-[24px] bg-neutral-25 p-6 sm:max-w-[499px]"
      >
        <DialogHeader>
          <DialogTitle className="text-h7 text-neutral-950">{say(form.title)}</DialogTitle>
          <DialogDescription className="sr-only">
            {translateOr(t, "IM_TAKE_ACTION_DESC", "Fill in the details to update the ticket")}
          </DialogDescription>
        </DialogHeader>

        {/* The right margin and padding cancel out: fields keep their width, the scroll bar sits clear of them. */}
        <div className="-mr-4 -ml-1 max-h-[65vh] space-y-4 overflow-y-auto pr-4 pl-1">
          {action === "OOW_SPARE_PART" && context.sparePartSubmission ? (
            <section
              aria-label={translateOr(t, "IM_SPARE_PART_SUBMISSION", "Spare-part change details")}
              className="space-y-3 rounded-lg border border-neutral-100 p-3"
            >
              <h3 className="text-body-10 text-neutral-950">
                {translateOr(t, "IM_SPARE_PART_SUBMISSION", "Spare-part change details")}
              </h3>
              <dl className="space-y-2 text-body-12">
                <div>
                  <dt className="text-neutral-500">{translateOr(t, "IM_ISSUE_OBSERVED", "Issue observed")}</dt>
                  <dd className="whitespace-pre-wrap text-neutral-950">{context.sparePartSubmission.issueObserved || "-"}</dd>
                </div>
                <div>
                  <dt className="text-neutral-500">{translateOr(t, "IM_SPARE_PART_TO_REPLACE", "Spare part to replace")}</dt>
                  <dd className="whitespace-pre-wrap text-neutral-950">{context.sparePartSubmission.sparePartToReplace || "-"}</dd>
                </div>
              </dl>
              <AttachmentGallery images={context.sparePartSubmission.images} videos={context.sparePartSubmission.videos} />
            </section>
          ) : null}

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

          {form.vendorResolve ? (
            <>
              <Field label={translateOr(t, "IM_ISSUE_OBSERVED", "Issue observed")} required htmlFor={`${ids}-issue-observed`}>
                <CountedTextarea
                  id={`${ids}-issue-observed`}
                  value={resolve.issueObserved}
                  maxLength={500}
                  minLength={10}
                  onChange={(value) => setResolve({ ...resolve, issueObserved: value })}
                  placeholder={translateOr(t, "IM_ISSUE_OBSERVED_PROMPT", "What issue did you observe at the site?")}
                  className="h-[119px]"
                />
              </Field>
              <Field label={translateOr(t, "IM_RESOLUTION_PROVIDED", "Resolution provided")} required htmlFor={`${ids}-resolution-provided`}>
                <CountedTextarea
                  id={`${ids}-resolution-provided`}
                  value={resolve.resolutionProvided}
                  maxLength={500}
                  minLength={10}
                  onChange={(value) => setResolve({ ...resolve, resolutionProvided: value })}
                  placeholder={translateOr(t, "IM_RESOLUTION_PROVIDED_PROMPT", "What did you do to fix it?")}
                  className="h-[119px]"
                />
              </Field>
            </>
          ) : null}

          {form.sparePart ? (
            <>
              <Field label={translateOr(t, "IM_ISSUE_OBSERVED", "Issue observed")} required htmlFor={`${ids}-spc-issue`}>
                <CountedTextarea
                  id={`${ids}-spc-issue`}
                  value={spc.issueObserved}
                  maxLength={500}
                  minLength={10}
                  onChange={(value) => setSpc({ ...spc, issueObserved: value })}
                  placeholder={translateOr(t, "IM_ISSUE_OBSERVED_PROMPT", "What issue did you observe at the site?")}
                  className="h-[119px]"
                />
              </Field>
              <Field label={translateOr(t, "IM_SPARE_PART_TO_REPLACE", "Spare part to replace")} required htmlFor={`${ids}-spc-part`}>
                <CountedTextarea
                  id={`${ids}-spc-part`}
                  value={spc.sparePartToReplace}
                  maxLength={100}
                  minLength={5}
                  onChange={(value) => setSpc({ ...spc, sparePartToReplace: value })}
                  placeholder={translateOr(t, "IM_SPARE_PART_TO_REPLACE_PROMPT", "Which spare part/s have to be replaced?")}
                  className="h-[72px]"
                />
              </Field>
            </>
          ) : null}

          {form.outOfWarranty ? (
            <>
              <Field label={translateOr(t, "IM_ISSUE_OBSERVED", "Issue observed")} required htmlFor={`${ids}-oow-issue`}>
                <CountedTextarea
                  id={`${ids}-oow-issue`}
                  value={oow.issueObserved}
                  maxLength={500}
                  minLength={10}
                  onChange={(value) => setOow({ ...oow, issueObserved: value })}
                  placeholder={translateOr(t, "IM_ISSUE_OBSERVED_PROMPT", "What issue did you observe at the site?")}
                  className="h-[119px]"
                />
              </Field>
              <Field label={translateOr(t, "IM_FIX_REQUIRED", "Fix required")} required htmlFor={`${ids}-oow-fix`}>
                <CountedTextarea
                  id={`${ids}-oow-fix`}
                  value={oow.fixRequired}
                  maxLength={500}
                  minLength={10}
                  onChange={(value) => setOow({ ...oow, fixRequired: value })}
                  placeholder={translateOr(t, "IM_FIX_REQUIRED_PROMPT", "What fix is required for this?")}
                  className="h-[119px]"
                />
              </Field>
              <CostFields value={oow} onChange={(costs) => setOow({ ...oow, ...costs })} idPrefix={`${ids}-oow`} />
            </>
          ) : null}

          {form.costsOnly ? (
            <CostFields value={oow} onChange={(costs) => setOow({ ...oow, ...costs })} idPrefix={`${ids}-costs`} />
          ) : null}

          {assessedRule.show ? (
            <AssessedIssueField
              rule={assessedRule}
              prompt={say(assessedIssuePrompt(action, context.currentState))}
              value={assessed}
              onChange={setAssessed}
            />
          ) : null}

          {comment.show ? (
            <Field
              label={form.commentLabel ? say(form.commentLabel) : translateOr(t, "CS_COMMON_EMPLOYEE_COMMENTS", "Comments")}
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
                  minLength={form.commentMin}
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
            hint={form.documents.hint ? say(form.documents.hint) : undefined}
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
          <Button type="button" variant="outline" size="lg" className={DIALOG_FOOTER_BUTTON} onClick={onClose} disabled={isSubmitting}>
            {translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}
          </Button>
          <Button
            type="button"
            size="lg"
            className={DIALOG_FOOTER_BUTTON}
            onClick={submit}
            disabled={Boolean(problem) || uploads.isUploading || isSubmitting}
            loading={isSubmitting}
          >
            {say(form.submitLabel)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
