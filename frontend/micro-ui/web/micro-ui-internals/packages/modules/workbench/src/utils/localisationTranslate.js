// Selco: shared functions for suggesting translations with translation-service. Nothing here saves anything.

export const SOURCE_LOCALE = "en_IN";

// The roles that may call /translation-service/v1/_translate
export const TRANSLATE_ROLES = ["LOC_ADMIN", "MDMS_ADMIN"];

// English first, then the other languages by name: the order of the search columns and of the edit dialog
export const orderLanguages = (languages = []) => [
  ...languages.filter(({ code }) => code === SOURCE_LOCALE),
  ...languages.filter(({ code }) => code !== SOURCE_LOCALE).sort((a, b) => (a.label || a.code).localeCompare(b.label || b.code)),
];

// The service accepts at most 25 messages per request
const GROUP_SIZE = 25;

// The same forms as PlaceholderUtil in translation-service: {{name}}, ${name}, {name}, %s
const PLACEHOLDER = /\{\{[^{}]+\}\}|\$\{[^{}]+\}|\{[^{}]+\}|%[sdf]\b/g;

const hasText = (text) => Boolean(text?.trim());

export const samePlaceholders = (english, translated) => {
  const list = (text) => (text?.match(PLACEHOLDER) || []).sort().join("\n");
  return list(english) === list(translated);
};

// English messages that have no text in the target language
export const findMissing = (english, target) => {
  const done = new Set(target.filter(({ message }) => hasText(message)).map(({ code }) => code));
  return english.filter(({ code, message }) => hasText(message) && !done.has(code));
};

// Loads one language. Unlike the localisation search it throws when the call fails, because a failed load must never
// look like an untranslated language: good translations would then be overwritten.
export const loadMessages = async ({ module, locale, codes }) => {
  const params = { tenantId: Digit.ULBService.getStateId(), module, locale };
  if (codes) params.codes = codes;
  const response = await Digit.CustomService.getResponse({
    url: "/localization/messages/v1/_search",
    params,
    body: {},
    useCache: false,
  });
  if (!Array.isArray(response?.messages)) throw new Error(`Could not load ${locale}`);
  return response.messages;
};

// Returns [{ code, module, locale, message, status }] in the order of the given messages
export const suggestTranslations = async ({ locale, messages }) => {
  let translations = [];
  for (let start = 0; start < messages.length; start += GROUP_SIZE) {
    const response = await Digit.CustomService.getResponse({
      url: "/translation-service/v1/_translate",
      params: {},
      body: {
        tenantId: Digit.ULBService.getStateId(),
        targetLocale: locale,
        Messages: messages.slice(start, start + GROUP_SIZE).map(({ code, module, message }) => ({ code, module, message })),
      },
      useCache: false,
    });
    translations = translations.concat(response?.Translations || []);
  }
  return translations;
};

/**
 * The languages that can be machine translated, from the MDMS master common-masters.TranslationLanguages (the same
 * list translation-service uses). Returns { isLoading, translatable: { [locale]: { checkCarefully } } }. A language
 * that is not in it can still be edited by hand, but gets no suggestions. While loading, or when the list can't be
 * loaded, nothing is offered for translation.
 */
export const useTranslationLanguages = () => {
  const { isLoading, data } = Digit.Hooks.useCustomMDMS(
    Digit.ULBService.getStateId(),
    "common-masters",
    [{ name: "TranslationLanguages" }],
    {
      select: (response) =>
        Object.fromEntries(
          (response?.["common-masters"]?.TranslationLanguages || [])
            .filter(({ code }) => code)
            .map(({ code, checkCarefully }) => [code, { checkCarefully: Boolean(checkCarefully) }])
        ),
    }
  );
  return { isLoading, translatable: data || {} };
};

// Localisation key of the note shown next to a suggestion. checkCarefully comes from the language's MDMS record.
export const getSuggestionNote = ({ status, checkCarefully }) => {
  if (status === "PLACEHOLDER_MISMATCH") return "WBH_LOC_PLACEHOLDER_MISMATCH";
  if (status !== "TRANSLATED") return "WBH_LOC_TRANSLATE_FAILED";
  return checkCarefully ? "WBH_LOC_CHECK_CAREFULLY" : "WBH_LOC_SUGGESTED";
};

// Localisation key for an error of the translation call
export const getTranslateErrorNote = (error) => {
  const code = error?.response?.data?.Errors?.[0]?.code;
  return code?.startsWith("TRANSLATION_") ? code : "WBH_LOC_TRANSLATE_FAILED";
};

// Longest texts compared word by word; longer ones are shown as one removed and one added part
const DIFF_MAX_WORDS = 400;

/**
 * Word-level difference between the current and the new text, for showing what a regenerated translation changes.
 * Returns [{ text, type }] with type "same", "removed" or "added"; spaces stay attached to their words.
 */
export const diffWords = (before = "", after = "") => {
  const split = (text) => text.match(/\s*\S+\s*/g) || [];
  const a = split(before);
  const b = split(after);
  if (a.length * b.length > DIFF_MAX_WORDS * DIFF_MAX_WORDS) {
    return [
      ...(before ? [{ text: before, type: "removed" }] : []),
      ...(after ? [{ text: after, type: "added" }] : []),
    ];
  }
  const same = (x, y) => x.trim() === y.trim();
  // lengths of the longest common runs, from the end
  const lcs = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = same(a[i], b[j]) ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const parts = [];
  const push = (text, type) => {
    const last = parts[parts.length - 1];
    if (last?.type === type) last.text += text;
    else parts.push({ text, type });
  };
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (same(a[i], b[j])) {
      push(b[j], "same");
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      push(a[i++], "removed");
    } else {
      push(b[j++], "added");
    }
  }
  while (i < a.length) push(a[i++], "removed");
  while (j < b.length) push(b[j++], "added");
  return parts;
};
