import { useId, useState } from "react";
import { format } from "date-fns";
import { translateOr, useTranslate } from "@/shared";
import { cn } from "../lib/utils";
import { Calendar } from "./ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { CalendarIcon, InfoIcon } from "./icons";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

// How far the year list reaches when the field sets no bound of its own. It only gives the list
// something to show; it is not a rule about which dates are allowed.
const YEARS_EITHER_SIDE = 30;

interface DateFieldBaseProps {
  required?: boolean;
  /** `yyyy-MM-dd`, or "" for none. */
  value: string;
  onChange: (value: string) => void;
  /** Earliest pickable day, `yyyy-MM-dd`. */
  min?: string;
  /** Latest pickable day, `yyyy-MM-dd`. */
  max?: string;
  disabled?: boolean;
  error?: string;
  placeholder?: string;
  /** Shows the error as a red border plus an info icon beside the field (message on hover), not as
   *  text below it, so a table row keeps its height. */
  errorAsTooltip?: boolean;
}

/** A visible label, or, inside a table whose column header names the field, an invisible one. */
type DateFieldProps = DateFieldBaseProps & ({ label: string; ariaLabel?: string } | { label?: undefined; ariaLabel: string });

/** `yyyy-MM-dd` as a local date; the form a day travels in between fields and their forms. */
function parseDay(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  return year && month && day ? new Date(year, month - 1, day) : undefined;
}

/** A single-day picker: the select-style trigger opens a calendar with month and year lists. */
export function DateField({
  label,
  ariaLabel,
  required = false,
  value,
  onChange,
  min,
  max,
  disabled = false,
  error,
  placeholder,
  errorAsTooltip = false,
}: Readonly<DateFieldProps>) {
  const { t } = useTranslate();
  const [open, setOpen] = useState(false);
  const labelId = useId();
  const triggerId = useId();
  const errorId = useId();
  const selected = parseDay(value);
  const minDate = parseDay(min);
  const maxDate = parseDay(max);
  const currentYear = new Date().getFullYear();

  return (
    <div className={cn("min-w-0 space-y-1.5", errorAsTooltip && "relative")}>
      {label ? (
        <label id={labelId} className="text-sm font-medium text-foreground">
          {label}
          {required ? (
            <>
              <span className="text-destructive" aria-hidden="true">*</span>
              <span className="sr-only"> (required)</span>
            </>
          ) : null}
        </label>
      ) : null}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            id={triggerId}
            disabled={disabled}
            aria-labelledby={label ? `${labelId} ${triggerId}` : undefined}
            aria-label={label ? undefined : ariaLabel}
            aria-describedby={error ? errorId : undefined}
            className={cn(
              "sem-filter-select flex items-center gap-2 pr-3 text-left disabled:cursor-not-allowed disabled:opacity-50",
              !selected && "text-muted-foreground",
              error && "border-destructive focus-visible:ring-destructive",
            )}
          >
            <CalendarIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="truncate">
              {selected
                ? format(selected, "dd MMM yyyy")
                : (placeholder ?? translateOr(t, "ES_COMMON_SELECT_DATE", "Select date"))}
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <Calendar
            mode="single"
            selected={selected}
            onSelect={(date) => {
              onChange(date ? format(date, "yyyy-MM-dd") : "");
              setOpen(false);
            }}
            disabled={[...(minDate ? [{ before: minDate }] : []), ...(maxDate ? [{ after: maxDate }] : [])]}
            captionLayout="dropdown"
            startMonth={minDate ?? new Date(currentYear - YEARS_EITHER_SIDE, 0, 1)}
            endMonth={maxDate ?? new Date(currentYear + YEARS_EITHER_SIDE, 11, 31)}
            defaultMonth={selected ?? minDate}
            autoFocus
          />
        </PopoverContent>
      </Popover>
      {error && errorAsTooltip ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" id={errorId} aria-label={error} className="absolute top-1/2 left-full ml-1.5 -translate-y-1/2 text-destructive">
              <InfoIcon className="size-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent>{error}</TooltipContent>
        </Tooltip>
      ) : null}
      {error && !errorAsTooltip ? (
        <p id={errorId} className="flex items-center gap-1 text-xs text-destructive">
          <InfoIcon className="size-3.5 shrink-0" />
          <span className="min-w-0 wrap-anywhere">{error}</span>
        </p>
      ) : null}
    </div>
  );
}
