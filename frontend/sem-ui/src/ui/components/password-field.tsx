import { translateOr, useTranslate } from "@/shared";
import { Input } from "@/ui/components/ui/input";
import { EyeIcon, EyeOffIcon } from "./icons";
import { useId, useState } from "react";

interface PasswordFieldProps {
  label: string;
  value: string;
  required?: boolean;
  error?: string;
  hint?: string;
  placeholder?: string;
  onChange: (value: string) => void;
}

/** Masked password input with a show/hide toggle. */
export function PasswordField({ label, value, required, error, hint, placeholder, onChange }: PasswordFieldProps) {
  const { t } = useTranslate();
  const [visible, setVisible] = useState(false);
  const inputId = useId();
  const noteId = `${inputId}-note`;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-medium text-foreground">
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </label>
      <div className="relative">
        <Input
          id={inputId}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          value={value}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? noteId : undefined}
          className="pr-10"
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={
            visible
              ? translateOr(t, "CORE_LOGIN_PASSWORD_HIDE", "Hide password")
              : translateOr(t, "CORE_LOGIN_PASSWORD_SHOW", "Show password")
          }
          className="absolute inset-y-0 right-3 flex cursor-pointer items-center text-neutral-400"
        >
          {visible ? <EyeOffIcon className="size-5" /> : <EyeIcon className="size-5" />}
        </button>
      </div>
      {error ? (
        <p id={noteId} className="text-sm wrap-anywhere text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={noteId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
