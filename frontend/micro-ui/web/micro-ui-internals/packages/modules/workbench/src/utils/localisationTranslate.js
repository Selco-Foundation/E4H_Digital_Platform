// Selco: shared functions for suggesting translations with translation-service. Nothing here saves anything.

export const SOURCE_LOCALE = "en_IN";

// The roles that may call /translation-service/v1/_translate
export const TRANSLATE_ROLES = ["LOC_ADMIN", "MDMS_ADMIN"];

// Languages where the engine often drops part of the text or leaves English words (Khasi, Mizo)
const CHECK_CAREFULLY_LOCALES = ["kha_IN", "lus_IN"];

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

// Localisation key of the note shown next to a suggestion
export const getSuggestionNote = ({ status, locale }) => {
  if (status === "PLACEHOLDER_MISMATCH") return "WBH_LOC_PLACEHOLDER_MISMATCH";
  if (status !== "TRANSLATED") return "WBH_LOC_TRANSLATE_FAILED";
  return needsCarefulCheck(locale) ? "WBH_LOC_CHECK_CAREFULLY" : "WBH_LOC_SUGGESTED";
};

export const needsCarefulCheck = (locale) => CHECK_CAREFULLY_LOCALES.includes(locale);

// Localisation key for an error of the translation call
export const getTranslateErrorNote = (error) => {
  const code = error?.response?.data?.Errors?.[0]?.code;
  return code?.startsWith("TRANSLATION_") ? code : "WBH_LOC_TRANSLATE_FAILED";
};
