import { translateOr, useTranslate } from "@/shared";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Label,
  Loader2Icon,
  PhoneIcon,
} from "@/ui";
import { useIsMobile } from "@/ui/hooks/use-mobile";
import { useEffect, useId, useMemo, useState } from "react";
import { useLoginTollFreeContacts } from "../hooks/use-login-toll-free-contacts";
import {
  splitTollFreeHelpLabel,
  type TollFreeContact,
  type TollFreeState,
} from "../utils/help-content";

// The state search box appears only when the list is long enough to need it.
const SEARCH_THRESHOLD = 6;

function stateLabel(state: TollFreeState): string {
  return state.stateName || state.stateCode;
}

/**
 * "Unable to log in? Call toll-free" for the login page, with a pop-up listing the CRM toll-free
 * numbers of every state. Ported from micro-ui's TollFreeHelp (LoginTollFreeHelp +
 * TollFreeContactsPopup) and reuses its localization keys. Shows only public, pre-login information.
 *
 * Styling follows docs/CSS_STYLE_GUIDE.md. Classes passed to shadcn components (which go through
 * `cn`) use the Tailwind equivalents of the text-body-* / text-h* tokens, per its Known pitfalls.
 */
export function LoginTollFreeHelp() {
  const { t } = useTranslate();
  const { prompt, action } = splitTollFreeHelpLabel(
    translateOr(t, "CORE_LOGIN_UNABLE_TO_LOGIN_CALL_TOLL_FREE", "Unable to log in? Call toll-free"),
  );

  return (
    // DialogTrigger lets Radix return focus to the link when the dialog closes.
    <Dialog>
      <p className="text-body-9 text-foreground">
        {prompt ? `${prompt} ` : null}
        <DialogTrigger asChild>
          {/* Tertiary button, sized to sit inline in the sentence (24px target, Body Text 10). */}
          <Button
            variant="link"
            className="h-auto min-h-6 p-0 align-baseline text-sm leading-[21px] font-medium"
          >
            {action}
          </Button>
        </DialogTrigger>
      </p>

      <DialogContent className="flex max-h-[calc(100vh-48px)] flex-col gap-0 rounded-xl border-0 bg-card p-0 shadow-(--shadow-floating) sm:max-w-[520px]">
        <DialogHeader className="border-b border-border px-6 pt-6 pb-4 text-left">
          <DialogTitle className="pr-6 text-xl leading-[30px] font-semibold text-foreground">
            {translateOr(t, "CORE_LOGIN_TOLL_FREE_HEADER", "CRM Toll-free Numbers")}
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 overflow-y-auto px-6 pt-4 pb-6">
          <DialogDescription className="text-sm leading-[21px] text-muted-foreground">
            {translateOr(
              t,
              "CORE_LOGIN_TOLL_FREE_SUBTEXT",
              "If you are unable to log in, call the CRM toll-free number for your state.",
            )}
          </DialogDescription>
          {/* DialogContent mounts only while open, so the numbers are fetched on first open. */}
          <TollFreeContactsBody />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TollFreeContactsBody() {
  const { t } = useTranslate();
  const searchId = useId();
  const { data: states = [], isLoading, isError, refetch } = useLoginTollFreeContacts(true);
  const [query, setQuery] = useState("");

  const visibleStates = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return states;
    return states.filter(
      (state) =>
        stateLabel(state).toLowerCase().includes(term) ||
        state.stateCode.toLowerCase().includes(term),
    );
  }, [states, query]);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-4 text-body-9 text-muted-foreground">
        <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
        {translateOr(t, "CORE_COMMON_LOADING", "Loading...")}
      </div>
    );
  }

  if (isError || states.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-4 text-center">
        <p className="text-body-9 text-muted-foreground">
          {translateOr(
            t,
            "CORE_LOGIN_TOLL_FREE_NOT_AVAILABLE",
            "Toll-free numbers are not available right now. Please try again later.",
          )}
        </p>
        {isError ? (
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            {translateOr(t, "CORE_COMMON_RETRY", "Retry")}
          </Button>
        ) : null}
      </div>
    );
  }

  const searchLabel = translateOr(t, "CORE_LOGIN_TOLL_FREE_SEARCH_STATE", "Search state");

  return (
    <>
      {states.length > SEARCH_THRESHOLD ? (
        // Input & search: visible label above the field, no placeholder-only label.
        <div className="flex flex-col gap-2">
          <Label htmlFor={searchId} className="text-sm leading-[21px] font-medium text-foreground">
            {searchLabel}
          </Label>
          <Input
            id={searchId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchLabel}
            autoComplete="off"
            className="text-sm leading-[21px] text-foreground placeholder:text-neutral-400"
          />
        </div>
      ) : null}

      {visibleStates.length === 0 ? (
        <p className="py-4 text-center text-body-9 text-muted-foreground">
          {translateOr(t, "CORE_LOGIN_TOLL_FREE_NO_MATCH", "No state matches your search.")}
        </p>
      ) : (
        // Each block comes from one MDMS row, so a number can never drift to another state.
        <ul className="divide-y divide-border">
          {visibleStates.map((state) => (
            <li key={state.stateCode || state.stateName} className="flex flex-col gap-2 py-4">
              <h3 className="text-body-8 text-foreground">{stateLabel(state)}</h3>
              <ul className="flex flex-col gap-3">
                {state.contacts.map((contact) => (
                  <ContactRow key={contact.dial} state={state} contact={contact} />
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ContactRow({ state, contact }: { state: TollFreeState; contact: TollFreeContact }) {
  const { t } = useTranslate();
  const isMobile = useIsMobile();
  const [copied, setCopied] = useState(false);
  // Desktops usually have no dialer, so they get a Copy button (only when the clipboard API exists).
  const canCopy = !isMobile && typeof navigator !== "undefined" && Boolean(navigator.clipboard?.writeText);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(contact.dial);
      setCopied(true);
    } catch {
      // Clipboard can be blocked (http origin, permissions); the number is still visible.
    }
  };

  const copyLabel = translateOr(t, "CORE_COMMON_COPY", "Copy");

  return (
    <li className="flex flex-col gap-1">
      {contact.label ? <p className="text-body-9 text-muted-foreground">{contact.label}</p> : null}
      <div className="flex flex-wrap items-center gap-3">
        {/* Tertiary button as a tel: link, sized as Body Text 5; 44px tap target on mobile. */}
        <Button
          asChild
          variant="link"
          className="h-auto min-h-11 rounded-md p-0 text-lg leading-[27px] font-semibold has-[>svg]:px-0 md:min-h-6"
        >
          <a
            href={`tel:${contact.dial}`}
            aria-label={[
              translateOr(t, "CORE_LOGIN_TOLL_FREE_CALL", "Call"),
              stateLabel(state),
              contact.label,
              contact.display,
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <PhoneIcon className="size-5" aria-hidden="true" />
            {contact.display}
          </a>
        </Button>
        {canCopy ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void copyNumber()}
            aria-label={`${copyLabel} ${contact.display}`}
          >
            {copied ? translateOr(t, "CORE_COMMON_COPIED", "Copied") : copyLabel}
          </Button>
        ) : null}
      </div>
      {contact.availability ? (
        <p className="text-body-9 text-muted-foreground">{contact.availability}</p>
      ) : null}
    </li>
  );
}
