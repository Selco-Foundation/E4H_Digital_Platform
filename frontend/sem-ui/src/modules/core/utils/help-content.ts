/**
 * Maps the Help page's raw MDMS rows (see constants/help.ts) into what the page renders.
 * The toll-free rules are ported from micro-ui's TollFreeHelp/tollFreeUtils.js; the faqs shape
 * is the one micro-ui's FAQs page reads.
 */

export interface TollFreeContact {
  label: string;
  display: string;
  dial: string;
  availability: string;
}

export interface TollFreeState {
  stateCode: string;
  stateName: string;
  order: number;
  contacts: TollFreeContact[];
}

export interface HelpFaq {
  question: string;
  answer: string;
}

/**
 * Converts a configured phone number into the value used inside a `tel:` link.
 *   "1800-425-1234" -> "18004251234", "+91 80 4040 1234" -> "+918040401234", "N/A" -> null
 */
export function toDialableNumber(rawNumber: unknown): string | null {
  if (rawNumber === null || rawNumber === undefined) return null;

  const value = String(rawNumber).trim();
  if (!value) return null;

  const digitsOnly = value.replace(/\D/g, "");
  if (digitsOnly.length < 3) return null;

  return value.startsWith("+") ? `+${digitsOnly}` : digitsOnly;
}

function cleanText(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

/** One item of a row's `contacts` array; also accepts a plain string number. */
function toTollFreeContact(item: unknown): TollFreeContact | null {
  const record = asRecord(item);
  const rawNumber = record ? record.number : item;
  const dial = toDialableNumber(rawNumber);
  if (!dial) return null;

  return {
    label: record ? cleanText(record.label) : "",
    display: cleanText(rawNumber),
    dial,
    availability: record ? cleanText(record.availability) : "",
  };
}

/**
 * Raw CRMTollFreeContact rows -> a clean, de-duplicated, sorted list. Same rules as micro-ui:
 *  - rows with active === false are hidden (a missing `active` counts as active);
 *  - rows with neither stateCode nor stateName are dropped;
 *  - contacts without a valid number are dropped, and a state left with none is dropped;
 *  - rows for the same state are merged; the same number twice for a state is shown once;
 *  - sorted by `order` (rows without one last), then by name.
 */
export function toTollFreeStates(rawRows: unknown): TollFreeState[] {
  if (!Array.isArray(rawRows)) return [];

  const byState = new Map<string, TollFreeState>();

  for (const raw of rawRows) {
    const row = asRecord(raw);
    if (!row || row.active === false) continue;

    const stateCode = cleanText(row.stateCode).toUpperCase();
    const stateName = cleanText(row.stateName);
    if (!stateCode && !stateName) continue;

    const contacts = (Array.isArray(row.contacts) ? row.contacts : [])
      .map(toTollFreeContact)
      .filter((contact): contact is TollFreeContact => contact !== null);
    if (contacts.length === 0) continue;

    const key = stateCode || stateName.toUpperCase();
    const order = Number(row.order);
    const existing = byState.get(key);

    if (existing) {
      existing.contacts.push(...contacts);
      existing.stateName = existing.stateName || stateName;
      existing.order = Number.isFinite(existing.order) ? existing.order : order;
    } else {
      byState.set(key, { stateCode, stateName, order, contacts });
    }
  }

  return Array.from(byState.values())
    .map((state) => {
      const seen = new Set<string>();
      const contacts = state.contacts.filter((contact) => {
        if (seen.has(contact.dial)) return false;
        seen.add(contact.dial);
        return true;
      });
      return { ...state, contacts };
    })
    .sort((a, b) => {
      const orderA = Number.isFinite(a.order) ? a.order : Number.MAX_SAFE_INTEGER;
      const orderB = Number.isFinite(b.order) ? b.order : Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return (a.stateName || a.stateCode).localeCompare(b.stateName || b.stateCode);
    });
}

/**
 * Keeps only the states the user works in: `stateCodes` are the State boundary codes of their
 * jurisdiction (as micro-ui resolves them for its sidebar helpline), matched to `stateCode`.
 * Boundary codes carry the country prefix (INDIA_KARNATAKA) and the master's don't (KARNATAKA),
 * so a boundary code matches when it equals the master's code or ends with `_<code>`.
 */
export function filterTollFreeStatesByCodes(
  states: TollFreeState[],
  stateCodes: string[],
): TollFreeState[] {
  const boundaryCodes = stateCodes.map((code) => code.trim().toUpperCase());
  return states.filter(
    (state) =>
      state.stateCode &&
      boundaryCodes.some(
        (code) => code === state.stateCode || code.endsWith(`_${state.stateCode}`),
      ),
  );
}

/** The module's entry in the faqs master: `rows[0][moduleKey]`. */
function moduleEntry(rawRows: unknown, moduleKey: string): Record<string, unknown> | null {
  const first = Array.isArray(rawRows) ? asRecord(rawRows[0]) : null;
  return first ? asRecord(first[moduleKey]) : null;
}

/** faqs rows -> the module's FAQs (`faqs`: question, answer). */
export function toHelpFaqs(rawRows: unknown, moduleKey: string): HelpFaq[] {
  const faqs = moduleEntry(rawRows, moduleKey)?.faqs;
  if (!Array.isArray(faqs)) return [];

  return faqs.flatMap((item) => {
    const faq = asRecord(item);
    const question = faq ? cleanText(faq.question) : "";
    return question ? [{ question, answer: cleanText(faq?.answer) }] : [];
  });
}

/**
 * Splits micro-ui's single "Unable to log in? Call toll-free" label (CORE_LOGIN_UNABLE_TO_LOGIN_CALL_TOLL_FREE)
 * after its question mark, so the question can be plain text and the rest the link. When a translation
 * has no question mark, or nothing after it, the whole label becomes the link.
 */
export function splitTollFreeHelpLabel(label: string): { prompt: string; action: string } {
  const index = label.search(/[?？]/);
  const prompt = index < 0 ? "" : label.slice(0, index + 1).trim();
  const action = index < 0 ? label.trim() : label.slice(index + 1).trim();
  return action ? { prompt, action } : { prompt: "", action: label.trim() };
}
