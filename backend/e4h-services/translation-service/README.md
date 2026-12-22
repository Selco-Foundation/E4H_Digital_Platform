# Translation Service

Suggests translations of English localization messages. The workbench shows the suggestions to an admin, who reviews
them and saves them through `egov-localization`. This service saves nothing: it has no database or Kafka. It reads
the languages it can translate to from MDMS (`common-masters.TranslationLanguages`, cached); if MDMS can't be read and
no list was loaded before, translation answers `TRANSLATION_LANGUAGES_UNAVAILABLE`.

## API

`POST /translation-service/v1/_translate`

```json
{
  "RequestInfo": { "authToken": "..." },
  "tenantId": "livelihood",
  "targetLocale": "ka_IN",
  "Messages": [
    { "code": "IM_COMMENT_MAX", "module": "rainmaker-im", "message": "Comments cannot exceed {MAX_COUNT} characters." }
  ]
}
```

The reply has one entry in `Translations` per message, in the same order. 1 to 25 messages per request, at most 2,000
characters each.

| `status` | Meaning |
|---|---|
| `TRANSLATED` | `message` holds the suggestion, with every placeholder present |
| `PLACEHOLDER_MISMATCH` | The engine lost or changed a placeholder. No `message` |
| `FAILED` | The engine failed or the time limit was reached. Can be tried again |

| Error code (HTTP 400) | Meaning |
|---|---|
| `TRANSLATION_INVALID_REQUEST` | A field is missing, or there are too many or too long messages |
| `TRANSLATION_UNSUPPORTED_LOCALE` | `targetLocale` has no active record in the MDMS master `common-masters.TranslationLanguages` |
| `TRANSLATION_LANGUAGES_UNAVAILABLE` | The language list could not be read from MDMS, and there is no earlier list |
| `TRANSLATION_PROVIDER_NOT_CONFIGURED` | The engine is unknown or its key is missing |

## How it works

1. Each message is split into lines, because engines drop line breaks.
2. Placeholders (`{name}`, `{{name}}`, `${name}`, `%s`) are replaced by numbers, which engines leave alone.
3. Lines are sent to the engine in batches.
4. The numbers are checked and the placeholders put back. A message that lost one is never returned as `TRANSLATED`.

## Settings

| Environment variable | Default | Meaning |
|---|---|---|
| `BHASHINI_INFERENCE_KEY` | empty | Bhashini key. Without it the service starts, but `_translate` returns `TRANSLATION_PROVIDER_NOT_CONFIGURED` |
| `TRANSLATION_PROVIDER_DEFAULT` | `BHASHINI` | Engine for languages whose MDMS record names no engine |
| `EGOV_MDMS_HOST` | `http://egov-mdms-service:8080` | MDMS v2, where the language list is kept |
| `EGOV_MDMS_V2_SEARCH_ENDPOINT` | `/egov-mdms-service/v2/_search` | MDMS v2 search path |
| `TRANSLATION_LANGUAGES_CACHE_SECONDS` | `300` | How long the language list is used before it is read again |

The other settings are in `application.properties`.

## Languages

The languages that can be translated to are records of the MDMS master `common-masters.TranslationLanguages`,
one per language, at state level:

| Field | Meaning |
|---|---|
| `code` | Platform locale, e.g. `ka_IN` (as in `common-masters.Languages`) |
| `engineCode` | Language code the engine uses, e.g. `kn` |
| `engine` | Optional engine for this language, e.g. `GOOGLE`. Empty = `TRANSLATION_PROVIDER_DEFAULT` |
| `checkCarefully` | Optional. The engine often drops part of the text; the workbench asks for a careful check |

To add a language, add a record (and the language in `common-masters.Languages`). The service uses it within
`TRANSLATION_LANGUAGES_CACHE_SECONDS`, without a restart. To stop translating to a language, disable its record.
When MDMS can't be read, the service keeps the last list it read and tries again after 30 seconds.

## Adding an engine

1. Write one class that implements `TranslationProvider` and is a `@Component`.
2. Add its URL and key to `TranslationConfiguration` and `application.properties`, and the key to the Kubernetes secret.
3. Set `TRANSLATION_PROVIDER_DEFAULT` to its name and restart, or put its name in the `engine` field of a language.
