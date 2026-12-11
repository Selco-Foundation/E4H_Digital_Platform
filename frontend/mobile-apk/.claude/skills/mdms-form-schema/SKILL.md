---
name: mdms-form-schema
description: Debug or change an MDMS-driven form in the E4H Flutter app (dynamic forms, form schemas, field visibility, required/validation errors, labels/translations) and produce Postman requests to update MDMS or localization. Use when a field is missing, hidden, wrongly required, blocks "Next", shows a raw key, or a form must be checked against a list of expected fields.
---

# Debug a server-driven form

Many screens don't hard-code their questions: they download a form schema from MDMS and `digit_forms_engine` draws it. Go straight to the layer involved; read only the function you need, not the whole form flow.

## Where a server form becomes a screen — find, don't assume
| Step | Look in |
|---|---|
| Fetch | `schemaCode: "..."` in `lib/repositories/` (e.g. `common-masters.BOMFormSchema`, `common-masters.AMCFormSchema`, `asset-registry.*`); MDMS search path `MDMS_API_PATH` → `egov-mdms-service/v1/_search`; repos `dynamic_form_repo.dart`, `assessment_form_repo.dart`, `app_init_repo.dart` |
| Cache | `setFormSchemas` / `getFormSchemas` in `lib/data/secure_storage/secureStore.dart`; offline copy in `lib/repositories/dynamic_form_repo.dart` |
| Pick | config chosen by type/role in `lib/utils/bom_form_config_selector.dart` |
| Render | `digit_forms_engine`; page wrappers `lib/pages/dynamic_form.dart`, `amc_dynamic_form.dart`, `assessment_dynamic_form.dart` |
| Validate | `isSkippedByFormEngine` in `lib/utils/utils.dart` (grep it, read just it), `lib/utils/required_bom_form_key_validation.dart`, `lib/utils/document_upload_validation.dart` |
| Labels | field labels are localization keys (`localization/messages/v1/_search`); missing translation = raw key on screen |

## "Why is this field acting weird?" — check in order
1. Is the field still in the MDMS response? Ask the developer for the real response (or give a curl they can run). Don't guess the schema.
2. Is the app using a cached schema? A fresh login or clear-data may be needed.
3. Is `required` coming from the schema, or from app code that hard-codes the field key (`required_bom_form_key_validation.dart`)?
4. Hidden by a visibility rule but still validated? Hidden/absent fields must be skipped by validation (`isSkippedByFormEngine`).
5. Does it depend on another field's value, or an app-side rule that prunes it?
6. Is the field format unsupported by the engine (e.g. photo/file)? Those need a custom field in the page wrapper.

## Checking a form against an expected list
| # | Expected field | In schema? | Key | Type | Required | Label key | Translation present? | Note |
|---|---|---|---|---|---|---|---|---|

Flag missing, extra, wrong type, wrong order, wrong required.

## Postman output (only when MDMS/localization data must change)
- First ask how MDMS data is changed on that environment (an update API, or a change in the MDMS data repo). The app only reads via `egov-mdms-service/v1/_search`; don't invent an update endpoint.
- Postman v2.1 collection JSON, one file per environment (dev/uat), variables `{{baseUrl}}`, `{{authToken}}`, `{{tenantId}}`. Never put real tokens or passwords in the file.
- Requests in order: search current data → update/create → search again to verify.
- Localization: one `localization/messages/v1/_upsert` request per locale.
- The developer is Flutter-only: if the fix is server-side data, say so and give the Postman file; don't propose backend code.

## Finish with
- Cause (one line)
- Fix: app (files changed, one line each) or MDMS/localization (Postman file + what to run, in which order)
- Keys involved (schema code, field keys, i18n keys)
- Backend questions
