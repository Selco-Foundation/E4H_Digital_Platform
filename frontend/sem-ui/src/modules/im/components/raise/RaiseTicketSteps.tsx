import { translateOr, useTranslate } from "@/shared";
import { Checkbox, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui";
import { useEffect, useId, useState, type ReactNode } from "react";
import { MAX_COMMENT_LENGTH } from "../../constants/create-ticket";
import type { useRaiseTicket } from "../../hooks/use-raise-ticket";
import type { ChoiceOption } from "../../utils/raise-ticket";
import { Field } from "./StepCard";
import { UploadField } from "./UploadField";

type Ticket = ReturnType<typeof useRaiseTicket>;

const labelOf = (options: ChoiceOption[], value: string | undefined) =>
  options.find((option) => option.value === value)?.label ?? value ?? "-";

interface SelectFieldProps {
  label: string;
  options: ChoiceOption[];
  value: string | undefined;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function SelectField({ label, options, value, onChange, disabled }: SelectFieldProps) {
  const { t } = useTranslate();
  const id = useId();
  return (
    <Field label={label} required htmlFor={id}>
      <Select value={value ?? ""} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger
          id={id}
          className="h-9 w-full rounded-md border-neutral-300 bg-neutral-25 text-body-9 text-neutral-950 md:max-w-[400px]"
        >
          <SelectValue placeholder={translateOr(t, "IM_SELECT", "Select")} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value} className="text-body-9">
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

/** Step 1: where (only when there is more than one facility), which component, and is it working. */
export function ComponentStep({ ticket }: { ticket: Ticket }) {
  const { t } = useTranslate();
  const { values, options, set } = ticket;
  const workingName = useId();

  return (
    <>
      {ticket.showLocation ? (
        <div className="grid gap-4 md:grid-cols-3">
          <SelectField
            label={translateOr(t, "INCIDENT_DISTRICT", "District")}
            options={options.districts}
            value={values.district}
            onChange={set.district}
          />
          <SelectField
            label={translateOr(t, "INCIDENT_BLOCK", "Block")}
            options={options.blocks}
            value={values.block}
            onChange={set.block}
            disabled={!values.district}
          />
          <SelectField
            label={translateOr(t, "HEALTH_CARE_CENTRE", "Health Care Centre")}
            options={options.facilities}
            value={values.facility}
            onChange={set.facility}
            disabled={!values.block}
          />
        </div>
      ) : null}

      <SelectField
        label={translateOr(t, "IM_COMPONENT", "Component")}
        options={options.components}
        value={values.component}
        onChange={set.component}
        disabled={ticket.componentLocked}
      />

      <fieldset className="space-y-2" disabled={ticket.answersLocked}>
        <legend className="text-body-10 text-neutral-950">
          {translateOr(t, "IM_SYSTEM_WORKING_QUESTION", "Is your solar system working right now?")}
          <span className="text-failure-100"> *</span>
        </legend>
        <div className="flex flex-wrap gap-6">
          {options.workingOptions.map((option) => (
            <label key={option.value} className="flex cursor-pointer items-center gap-2 text-body-9 text-neutral-950">
              <input
                type="radio"
                name={workingName}
                value={option.value}
                checked={values.working === option.value}
                onChange={() => set.working(option.value)}
                className="size-4 cursor-pointer accent-primary-500"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

/** Step 2: the component's observations. Checkbox look per Figma, but one pick (one sub type per ticket). */
export function ObservationStep({ ticket }: { ticket: Ticket }) {
  const { t } = useTranslate();
  const { values, options, set } = ticket;

  return (
    <fieldset className="space-y-3">
      <legend className="mb-3 text-body-10 text-neutral-950">{translateOr(t, "IM_SELECT", "Select")}</legend>
      {options.observations.map((option) => (
        <label key={option.value} className="flex w-fit cursor-pointer items-center gap-2 text-body-9 text-neutral-950">
          <Checkbox
            checked={values.observation === option.value}
            onCheckedChange={(checked) => {
              if (checked === true) set.observation(option.value);
            }}
            disabled={ticket.answersLocked}
            className="border-primary-500"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

/** Step 3: comments, photos, videos, and for theft the FIR / police letter. */
export function DetailsStep({ ticket }: { ticket: Ticket }) {
  const { t } = useTranslate();
  const commentsId = useId();
  const { uploads } = ticket;
  const tooLong = ticket.values.comments.length > MAX_COMMENT_LENGTH;

  return (
    <>
      <Field
        label={translateOr(t, "INCIDENT_COMMENTS", "Comments")}
        htmlFor={commentsId}
        error={tooLong ? translateOr(t, "CS_LENGTH_EXCEED", "Too many characters") : undefined}
      >
        <textarea
          id={commentsId}
          rows={4}
          value={ticket.values.comments}
          onChange={(event) => ticket.set.comments(event.target.value)}
          placeholder={translateOr(t, "IM_COMMENTS_PLACEHOLDER", "Please explain the issue in your own words")}
          className="w-full resize-y rounded-md border border-neutral-300 bg-neutral-25 px-3 py-2 text-body-9 text-neutral-950 outline-none placeholder:text-neutral-400 focus-visible:border-primary-500 focus-visible:ring-2 focus-visible:ring-primary-100"
        />
        <p className="text-right text-body-12 text-neutral-500">
          {ticket.values.comments.length}/{MAX_COMMENT_LENGTH}
        </p>
      </Field>

      <div className="grid gap-5 md:grid-cols-2">
        <UploadField
          kind="image"
          label={translateOr(t, "INCIDENT_UPLOAD_IMAGE", "Upload Images")}
          emptyText={translateOr(t, "IM_TAP_TO_UPLOAD_IMAGES", "Tap to upload images")}
          hint={translateOr(t, "CS_MAXIMUM_IMAGES", "Maximum 5 images")}
          uploads={uploads}
        />
        <UploadField
          kind="video"
          label={translateOr(t, "INCIDENT_UPLOAD_VIDEO", "Upload Videos")}
          emptyText={translateOr(t, "IM_TAP_TO_UPLOAD_VIDEOS", "Tap to upload videos")}
          hint={translateOr(t, "CS_MAXIMUM_VIDEOS", "Maximum 2 videos")}
          uploads={uploads}
        />
        {ticket.firRequired ? (
          <UploadField
            kind="fir"
            required
            label={translateOr(t, "INCIDENT_UPLOAD_FIR_POLICE_LETTER", "Upload FIR / Police Letter")}
            emptyText={translateOr(t, "IM_TAP_TO_UPLOAD_DOCUMENTS", "Tap to upload documents")}
            hint={translateOr(t, "INCIDENT_PLEASE_UPLOAD_FIR_POLICE_LETTER", "Please upload the FIR or police letter")}
            uploads={uploads}
          />
        ) : null}
      </div>
    </>
  );
}

function PreviewItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-body-12 text-neutral-700">{label}</dt>
      <dd className="text-body-10 text-neutral-950 wrap-anywhere">{children}</dd>
    </div>
  );
}

/** Step 4: everything picked, read-only, before submitting. */
export function PreviewStep({ ticket }: { ticket: Ticket }) {
  const { t } = useTranslate();
  const { values, options } = ticket;
  const attachments = ticket.uploads.uploads.filter((upload) => upload.status === "done");

  return (
    <dl className="space-y-4">
      {ticket.showLocation ? (
        <PreviewItem label={translateOr(t, "HEALTH_CARE_CENTRE", "Health Care Centre")}>
          {labelOf(options.facilities, values.facility)}
        </PreviewItem>
      ) : null}
      <PreviewItem label={translateOr(t, "IM_COMPONENT", "Component")}>
        {labelOf(options.components, values.component)}
      </PreviewItem>
      <PreviewItem label={translateOr(t, "IM_SYSTEM_WORKING_QUESTION", "Is your solar system working right now?")}>
        {labelOf(options.workingOptions, values.working)}
      </PreviewItem>
      <PreviewItem label={translateOr(t, "IM_OBSERVATION", "Observation")}>
        {labelOf(options.observations, values.observation)}
      </PreviewItem>
      <PreviewItem label={translateOr(t, "INCIDENT_COMMENTS", "Comments")}>
        {values.comments.trim() || "-"}
      </PreviewItem>
      <PreviewItem label={translateOr(t, "CS_COMMON_ATTACHMENTS", "Attachments")}>
        {attachments.length ? (
          <ul className="mt-1 flex flex-wrap gap-3">
            {attachments.map((upload) => (
              <li key={upload.id}>
                <AttachmentThumb file={upload.file} />
              </li>
            ))}
          </ul>
        ) : (
          "-"
        )}
      </PreviewItem>
    </dl>
  );
}

/** A photo shows as a thumbnail; anything else as its file name. */
function AttachmentThumb({ file }: { file: File }) {
  if (file.type.startsWith("image/")) {
    return <ImageThumb file={file} />;
  }
  return (
    <span className="flex h-20 w-28 items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 p-2 text-center text-body-12 text-neutral-700 wrap-anywhere">
      {file.name}
    </span>
  );
}


function ImageThumb({ file }: { file: File }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return src ? <img src={src} alt={file.name} className="size-20 rounded-lg object-cover" /> : null;
}
