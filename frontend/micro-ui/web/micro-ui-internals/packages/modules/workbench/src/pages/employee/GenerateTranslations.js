import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Prompt } from "react-router-dom";
import { ActionBar, Button, Card, CardLabel, Dropdown, Header, Loader, SubmitBar, TextInput } from "@egovernments/digit-ui-react-components";
import { AlertCard, Toast } from "@egovernments/digit-ui-components";
import {
  SOURCE_LOCALE,
  TRANSLATE_ROLES,
  diffWords,
  findMissing,
  getSuggestionNote,
  getTranslateErrorNote,
  loadMessages,
  samePlaceholders,
  suggestTranslations,
  useTranslationLanguages,
} from "../../utils/localisationTranslate";

const PAGE_SIZE = 25;
// the translation service takes at most 25 messages per call; saving sends this many per call
const GENERATE_GROUP = 25;
const SAVE_GROUP = 100;
const MISSING = "missing";
const UPDATE = "update";

const cellStyle = { padding: "0.75rem", verticalAlign: "top", borderBottom: "1px solid #D6D5D4", textAlign: "left" };
const hasText = (text) => Boolean(text?.trim());

/** A text box that grows with its text, so long texts are never cut off. */
const AutoTextarea = ({ value, ...props }) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${box.scrollHeight + 2}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      className="employee-card-textarea"
      rows={2}
      style={{ width: "100%", maxWidth: "100%", margin: 0, overflow: "hidden", resize: "vertical" }}
      value={value}
      {...props}
    />
  );
};

const partStyle = {
  removed: { background: "#FDECEA", color: "#A4262C", textDecoration: "line-through" },
  added: { background: "#E6F4EA", color: "#0B6623" },
};

/** What the new text changes in the current one. */
const Changes = ({ before, after, label }) => (
  <div className="wbh-generate-changes" style={{ marginTop: "0.25rem", fontSize: "0.875rem", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
    <span style={{ color: "#505A5F" }}>{label}: </span>
    {diffWords(before, after).map(({ text, type }, index) => (
      <span key={index} style={partStyle[type]}>
        {text}
      </span>
    ))}
  </div>
);

/**
 * Selco: generates machine translations of a module's texts into one language. "Missing translations" lists the texts
 * that have English but no text in that language; "Update existing translations" lists the texts that have one, so
 * they can be regenerated. Suggestions are only saved when ticked and saved.
 */
const GenerateTranslations = () => {
  const { t } = useTranslation();
  const stateId = Digit.ULBService.getStateId();
  const [module, setModule] = useState(null);
  const [language, setLanguage] = useState(null);
  const [mode, setMode] = useState(MISSING);
  const [filter, setFilter] = useState("");
  const [rows, setRows] = useState(null); // [{ code, module, message, current }]
  const [drafts, setDrafts] = useState({}); // code -> { text, selected, note, isProblem }
  const [page, setPage] = useState(0);
  const [loadState, setLoadState] = useState("idle"); // idle, loading, failed
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(null); // generate, save
  const [progress, setProgress] = useState(null); // { done, total } while generating
  const [toast, setToast] = useState(null);
  // the dropdowns keep their own selection; after a cancelled change they are drawn again from the page's choice
  const [pickerKey, setPickerKey] = useState(0);
  const currentList = useRef(0); // answers for a module, language or mode that is no longer chosen are ignored
  const stopRequested = useRef(false);

  const { translatable } = useTranslationLanguages();
  const { data: masters } = Digit.Hooks.useCustomMDMS(
    stateId,
    "common-masters",
    [{ name: "Languages" }, { name: "LocalizationModules" }],
    {
      select: (data) => ({
        sourceLabel: data?.["common-masters"]?.Languages?.find(({ code }) => code === SOURCE_LOCALE)?.label,
        languages: (data?.["common-masters"]?.Languages || []).filter(({ code }) => code && code !== SOURCE_LOCALE),
        modules: data?.["common-masters"]?.LocalizationModules || [],
      }),
    }
  );
  // only languages that can be machine translated (common-masters.TranslationLanguages)
  const languages = (masters?.languages || []).filter(({ code }) => translatable[code]);
  const checkCarefully = Boolean(language && translatable[language.code]?.checkCarefully);

  useEffect(() => {
    const list = ++currentList.current;
    stopRequested.current = true;
    setRows(null);
    setDrafts({});
    setPage(0);
    setBusy(null);
    setProgress(null);
    if (!module || !language) return;
    setLoadState("loading");
    Promise.all([SOURCE_LOCALE, language.code].map((locale) => loadMessages({ module: module.value, locale })))
      .then(([english, target]) => {
        if (list !== currentList.current) return;
        if (mode === MISSING) {
          setRows(findMissing(english, target).map((row) => ({ ...row, current: "" })));
        } else {
          const current = Object.fromEntries(target.filter(({ message }) => hasText(message)).map(({ code, message }) => [code, message]));
          setRows(english.filter(({ code, message }) => hasText(message) && current[code]).map((row) => ({ ...row, current: current[row.code] })));
        }
        setLoadState("idle");
      })
      .catch(() => list === currentList.current && setLoadState("failed"));
  }, [module?.value, language?.code, mode, reload]);

  useEffect(
    () => () => {
      currentList.current = -1;
      stopRequested.current = true;
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const needle = filter.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      (rows || []).filter(
        ({ code, message, current }) =>
          !needle || [code, message, current].some((text) => text?.toLowerCase().includes(needle))
      ),
    [rows, needle]
  );
  useEffect(() => setPage(0), [needle]);

  const pageCount = Math.ceil(filtered.length / PAGE_SIZE);
  const pageRows = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const selected = (rows || []).filter(({ code }) => drafts[code]?.selected);
  const unsaved = Object.values(drafts).some((draft) => hasText(draft?.text));
  // a row can be saved when it has a text that differs from what is saved now
  const canTick = ({ code, current }) => hasText(drafts[code]?.text) && drafts[code].text.trim() !== (current || "").trim();
  const needsText = ({ code }) => !hasText(drafts[code]?.text);
  const pageToGenerate = pageRows.filter(needsText);
  const allToGenerate = filtered.filter(needsText);
  const tickable = pageRows.filter(canTick);
  const allTicked = tickable.length > 0 && tickable.every(({ code }) => drafts[code]?.selected);

  const unsavedMessage = t("WBH_LOC_UNSAVED_CONFIRM", "The suggestions and changes on this page are not saved and will be lost. Continue?");
  const confirmDiscard = () => !unsaved || window.confirm(unsavedMessage);
  const choose = (setter, current, next, same) => {
    if (same(current, next)) return;
    if (!confirmDiscard()) {
      setPickerKey((count) => count + 1);
      return;
    }
    setter(next);
  };

  // closing or reloading the tab with unsaved suggestions asks first
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const changeDraft = (code, change) => setDrafts((current) => ({ ...current, [code]: { ...current[code], ...change } }));
  const tickAll = (checked) =>
    setDrafts((current) => {
      const next = { ...current };
      tickable.forEach(({ code }) => (next[code] = { ...next[code], selected: checked }));
      return next;
    });

  const generate = async (list) => {
    const run = currentList.current;
    const locale = language.code;
    stopRequested.current = false;
    setBusy("generate");
    setProgress({ done: 0, total: list.length });
    for (let start = 0; start < list.length; start += GENERATE_GROUP) {
      if (stopRequested.current || run !== currentList.current) break;
      const group = list.slice(start, start + GENERATE_GROUP);
      try {
        const translations = await suggestTranslations({ locale, messages: group });
        if (run !== currentList.current) return;
        const byCode = Object.fromEntries(group.map((row) => [row.code, row]));
        setDrafts((current) => {
          const next = { ...current };
          translations.forEach(({ code, message, status }) => {
            if (hasText(next[code]?.text)) return; // typed meanwhile
            const text = message || "";
            const changed = hasText(text) && text.trim() !== (byCode[code]?.current || "").trim();
            next[code] = {
              text,
              // missing mode ticks good suggestions; update mode never replaces a translation by itself
              selected: mode === MISSING && status === "TRANSLATED" && !checkCarefully && changed,
              note: getSuggestionNote({ status, checkCarefully }),
              isProblem: status !== "TRANSLATED",
            };
          });
          return next;
        });
        setProgress({ done: Math.min(start + group.length, list.length), total: list.length });
      } catch (error) {
        if (run !== currentList.current) return;
        setToast({ type: "error", label: t(getTranslateErrorNote(error)) });
        break;
      }
    }
    if (run !== currentList.current) return;
    setBusy(null);
    setProgress(null);
  };

  const save = async () => {
    const run = currentList.current;
    const problem = ({ code, message }) =>
      !hasText(drafts[code].text) ? "WBH_LOC_ENTER_VALID_MESSAGE" : !samePlaceholders(message, drafts[code].text) && "WBH_LOC_PLACEHOLDER_MISMATCH";
    selected.filter(problem).forEach((row) => changeDraft(row.code, { selected: false, note: problem(row), isProblem: true }));
    const valid = selected.filter((row) => !problem(row) && canTick(row));
    if (!valid.length) {
      setToast({ type: "error", label: t("WBH_LOC_ENTER_VALID_MESSAGE") });
      return;
    }
    setBusy("save");
    const saved = new Map(); // code -> saved text
    let failure = null;
    for (let start = 0; start < valid.length; start += SAVE_GROUP) {
      const group = valid.slice(start, start + SAVE_GROUP);
      try {
        await Digit.CustomService.getResponse({
          url: "/localization/messages/v1/_upsert",
          params: {},
          body: {
            tenantId: stateId,
            messages: group.map(({ code, module: moduleName }) => ({
              code,
              module: moduleName,
              locale: language.code,
              message: drafts[code].text.trim(),
            })),
          },
          useCache: false,
        });
        group.forEach(({ code }) => saved.set(code, drafts[code].text.trim()));
      } catch (error) {
        failure = error;
        break;
      }
    }
    if (run !== currentList.current) return;
    if (saved.size) {
      // missing mode: saved texts are no longer missing; update mode: they become the current text
      const left = mode === MISSING
        ? rows.filter(({ code }) => !saved.has(code))
        : rows.map((row) => (saved.has(row.code) ? { ...row, current: saved.get(row.code) } : row));
      setRows(left);
      setDrafts((current) => {
        const next = { ...current };
        saved.forEach((_, code) => delete next[code]);
        return next;
      });
      setPage((current) => Math.min(current, Math.max(0, Math.ceil(left.length / PAGE_SIZE) - 1)));
    }
    if (failure) {
      const code = failure?.response?.data?.Errors?.[0]?.code;
      setToast({ type: "error", label: `${t("WBH_LOC_UPSERT_FAIL")}${code ? `: ${t(code)}` : ""}${saved.size ? ` (${saved.size} ${t("WBH_LOC_SAVED", "saved")})` : ""}` });
    } else {
      setToast({ label: `${t("WBH_LOC_UPSERT_SUCCESS")} (${saved.size})` });
    }
    setBusy(null);
  };

  if (!Digit.Utils.didEmployeeHasAtleastOneRole(TRANSLATE_ROLES)) return null;

  const isUpdate = mode === UPDATE;
  const languageLabel = language?.label;

  return (
    <React.Fragment>
      <Prompt when={unsaved} message={unsavedMessage} />
      <Header className="works-header-search">{t("WBH_LOC_GENERATE_TRANSLATIONS", "Generate translations")}</Header>
      <Card>
        <div style={{ display: "flex", gap: "2rem", flexWrap: "wrap", alignItems: "flex-start" }}>
          <div id="generate-module" style={{ width: "20rem" }}>
            <CardLabel>{t("WBH_LOC_MODULE")}</CardLabel>
            <Dropdown
              key={`module-${pickerKey}`}
              option={masters?.modules || []}
              optionKey="label"
              selected={module}
              select={(next) => choose(setModule, module, next, (a, b) => a?.value === b?.value)}
              disable={Boolean(busy)}
              t={t}
            />
          </div>
          <div id="generate-language" style={{ width: "20rem" }}>
            <CardLabel>{t("WBH_LOC_LANG")}</CardLabel>
            <Dropdown
              key={`language-${pickerKey}`}
              option={languages}
              optionKey="label"
              selected={language}
              select={(next) => choose(setLanguage, language, next, (a, b) => a?.code === b?.code)}
              disable={Boolean(busy)}
              t={t}
            />
          </div>
          <fieldset id="generate-mode" style={{ border: 0, padding: 0, margin: 0 }} disabled={Boolean(busy)}>
            <CardLabel>{t("WBH_LOC_GENERATE_MODE", "Texts to translate")}</CardLabel>
            {[
              [MISSING, t("WBH_LOC_MODE_MISSING", "Missing translations")],
              [UPDATE, t("WBH_LOC_MODE_UPDATE", "Update existing translations")],
            ].map(([value, label]) => (
              <label key={value} style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem", cursor: "pointer" }}>
                <input
                  type="radio"
                  name="generate-mode"
                  value={value}
                  style={{ width: "1.25rem", height: "1.25rem" }}
                  checked={mode === value}
                  onChange={() => choose(setMode, mode, value, (a, b) => a === b)}
                />
                {label}
              </label>
            ))}
          </fieldset>
        </div>
        {(!module || !language) && (
          <p id="generate-hint" style={{ marginTop: "1rem", color: "#505A5F" }}>
            {t(
              "WBH_LOC_GENERATE_HINT",
              "Choose a module and a language. Missing translations lists the texts that have no translation in that language yet; Update existing translations lists the ones that have one, so they can be translated again."
            )}
          </p>
        )}
      </Card>
      {loadState === "loading" && <Loader />}
      {loadState === "failed" && (
        <Card>
          <AlertCard variant="error" label={t("WBH_LOC_LOAD_FAILED")} text="" additionalElements={[]} style={{ maxWidth: "100%", marginBottom: "1rem" }} />
          <Button variation="secondary" label={t("WBH_LOC_RETRY")} onButtonClick={() => setReload((count) => count + 1)} />
        </Card>
      )}
      {loadState === "idle" && rows && (
        <Card style={{ marginBottom: "6rem" }}>
          <div style={{ display: "flex", gap: "1rem", alignItems: "flex-end", flexWrap: "wrap", marginBottom: "1rem" }}>
            <div id="generate-filter" style={{ width: "20rem" }}>
              <CardLabel>{t("WBH_LOC_FILTER", "Filter by code or text")}</CardLabel>
              <TextInput value={filter} onChange={(event) => setFilter(event.target.value)} style={{ marginBottom: 0 }} />
            </div>
            <strong id="generate-count" style={{ flexGrow: 1, paddingBottom: "0.5rem" }}>
              {isUpdate ? t("WBH_LOC_TEXTS_COUNT", "Texts") : t("WBH_LOC_MISSING_COUNT")}: {rows.length}
              {needle && ` · ${t("WBH_LOC_SHOWING", "Showing")} ${filtered.length}`}
            </strong>
            {busy === "generate" && progress ? (
              <React.Fragment>
                <span id="generate-progress" role="status">
                  {t("WBH_LOC_GENERATING", "Generating")} {progress.done} / {progress.total}
                </span>
                <Button
                  variation="secondary"
                  className="wbh-generate-stop"
                  label={t("WBH_LOC_STOP", "Stop")}
                  onButtonClick={() => (stopRequested.current = true)}
                />
              </React.Fragment>
            ) : (
              <React.Fragment>
                <Button
                  variation="secondary"
                  className="wbh-generate-page"
                  label={`${t("WBH_LOC_GENERATE_PAGE", "Generate for this page")} (${pageToGenerate.length})`}
                  isDisabled={Boolean(busy) || !pageToGenerate.length}
                  onButtonClick={() => generate(pageToGenerate)}
                />
                <Button
                  variation="secondary"
                  className="wbh-generate-all"
                  label={`${t("WBH_LOC_GENERATE_ALL", "Generate all")} (${allToGenerate.length})`}
                  isDisabled={Boolean(busy) || !allToGenerate.length}
                  onButtonClick={() => generate(allToGenerate)}
                />
              </React.Fragment>
            )}
          </div>
          {busy === "save" && <Loader />}
          {rows.length === 0 && (
            <p id="generate-none">
              {isUpdate
                ? t("WBH_LOC_NOTHING_TO_UPDATE", "No text of this module has a translation in this language yet. Choose Missing translations.")
                : t("WBH_LOC_NOTHING_MISSING", "Every text of this module already has a translation in this language.")}
            </p>
          )}
          {rows.length > 0 && filtered.length === 0 && <p id="generate-no-match">{t("WBH_LOC_NO_MATCH", "No text matches the filter.")}</p>}
          {pageRows.length > 0 && (
            <div className="wbh-generate-table" style={{ overflowX: "auto" }}>
              {/* fixed layout so the checkbox column keeps its 3rem; narrower screens scroll sideways */}
              <table style={{ width: "100%", minWidth: isUpdate ? "56rem" : "40rem", tableLayout: "fixed", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ ...cellStyle, width: "3rem" }}>
                      <input
                        type="checkbox"
                        id="generate-select-all"
                        aria-label={t("WBH_LOC_SELECT_ALL", "Select all on this page")}
                        title={t("WBH_LOC_SELECT_ALL", "Select all on this page")}
                        style={{ width: "1.25rem", height: "1.25rem" }}
                        checked={allTicked}
                        disabled={Boolean(busy) || !tickable.length}
                        onChange={(event) => tickAll(event.target.checked)}
                      />
                    </th>
                    <th style={{ ...cellStyle, width: isUpdate ? "20%" : "25%" }}>{t("WBH_LOC_CODE")}</th>
                    <th style={{ ...cellStyle, width: isUpdate ? "24%" : "32%" }}>{masters?.sourceLabel}</th>
                    {isUpdate && (
                      <th style={{ ...cellStyle, width: "24%" }}>
                        {languageLabel} - {t("WBH_LOC_CURRENT", "current")}
                      </th>
                    )}
                    <th style={cellStyle}>
                      {languageLabel}
                      {isUpdate && ` - ${t("WBH_LOC_NEW", "new")}`}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row) => {
                    const { code, message, current } = row;
                    const draft = drafts[code] || {};
                    const sameAsCurrent = isUpdate && hasText(draft.text) && draft.text.trim() === current.trim();
                    return (
                      <tr key={code} data-code={code}>
                        <td style={cellStyle}>
                          <input
                            type="checkbox"
                            aria-label={code}
                            style={{ width: "1.25rem", height: "1.25rem" }}
                            checked={Boolean(draft.selected)}
                            disabled={Boolean(busy) || !canTick(row)}
                            onChange={(event) => changeDraft(code, { selected: event.target.checked })}
                          />
                        </td>
                        <td style={{ ...cellStyle, wordBreak: "break-word" }}>{code}</td>
                        <td style={{ ...cellStyle, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{message}</td>
                        {isUpdate && <td style={{ ...cellStyle, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{current}</td>}
                        <td style={cellStyle}>
                          <AutoTextarea
                            aria-label={`${code} ${languageLabel}`}
                            value={draft.text || ""}
                            disabled={Boolean(busy)}
                            onChange={(event) =>
                              changeDraft(code, {
                                text: event.target.value,
                                selected: hasText(event.target.value) && event.target.value.trim() !== (current || "").trim(),
                                note: null,
                                isProblem: false,
                              })
                            }
                          />
                          {draft.note && <div style={{ color: draft.isProblem ? "#D4351C" : "#00703C" }}>{t(draft.note)}</div>}
                          {sameAsCurrent && (
                            <div style={{ color: "#505A5F" }}>{t("WBH_LOC_SAME_AS_CURRENT", "Same as the current translation")}</div>
                          )}
                          {isUpdate && hasText(draft.text) && !sameAsCurrent && (
                            <Changes before={current} after={draft.text} label={t("WBH_LOC_CHANGES", "Changes")} />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {pageCount > 1 && (
            <div style={{ display: "flex", gap: "1rem", alignItems: "center", justifyContent: "flex-end", marginTop: "1rem" }}>
              <Button variation="secondary" label={t("WBH_LOC_PREVIOUS")} isDisabled={Boolean(busy) || page === 0} onButtonClick={() => setPage(page - 1)} />
              <span>
                {page + 1} / {pageCount}
              </span>
              <Button
                variation="secondary"
                label={t("WBH_LOC_NEXT")}
                isDisabled={Boolean(busy) || page + 1 >= pageCount}
                onButtonClick={() => setPage(page + 1)}
              />
            </div>
          )}
        </Card>
      )}
      {loadState === "idle" && rows?.length > 0 && (
        <ActionBar className="wbh-generate-bar" style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "1.5rem" }}>
          <span id="generate-selected">
            {t("WBH_LOC_SELECTED", "Selected")}: {selected.length}
          </span>
          <SubmitBar
            className="wbh-generate-save"
            label={`${t("WBH_LOC_SAVE_SELECTED")} (${selected.length})`}
            disabled={Boolean(busy) || !selected.length}
            onSubmit={save}
          />
        </ActionBar>
      )}
      {toast && <Toast label={toast.label} type={toast.type} isDleteBtn={true} onClose={() => setToast(null)} />}
    </React.Fragment>
  );
};

export default GenerateTranslations;
