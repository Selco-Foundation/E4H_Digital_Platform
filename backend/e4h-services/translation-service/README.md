# Translation Service

Suggests translations of English localization messages. The workbench shows the suggestions to an admin, who reviews
them and saves them through `egov-localization`. This service saves nothing: it has no database, Kafka or MDMS calls.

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
| `TRANSLATION_UNSUPPORTED_LOCALE` | `targetLocale` is not in `translation.locales` |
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
| `TRANSLATION_PROVIDER_DEFAULT` | `BHASHINI` | Engine for all languages |
| `TRANSLATION_PROVIDER_OVERRIDES` | empty | Another engine for some languages, e.g. `ka_IN:GOOGLE,hi_IN:GOOGLE` |
| `TRANSLATION_LOCALES` | the six platform languages | Locales that can be translated to, with the language code of the engines |

The other settings are in `application.properties`.

## Adding an engine

1. Write one class that implements `TranslationProvider` and is a `@Component`.
2. Add its URL and key to `TranslationConfiguration` and `application.properties`, and the key to the Kubernetes secret.
3. Set `TRANSLATION_PROVIDER_DEFAULT` or `TRANSLATION_PROVIDER_OVERRIDES` to its name and restart.
