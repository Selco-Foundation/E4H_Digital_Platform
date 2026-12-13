import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Card, CardLabel, Dropdown, Header, Loader } from "@egovernments/digit-ui-react-components";
import { AlertCard, Toast } from "@egovernments/digit-ui-components";
import {
  SOURCE_LOCALE,
  TRANSLATE_ROLES,
  findMissing,
  getSuggestionNote,
  getTranslateErrorNote,
  loadMessages,
  needsCarefulCheck,
  samePlaceholders,
  suggestTranslations,
} from "../../utils/localisationTranslate";

const PAGE_SIZE = 25;
const cellStyle = { padding: "0.75rem", verticalAlign: "top", borderBottom: "1px solid #D6D5D4", textAlign: "left" };

/**
 * Selco: lists the keys of a module that have English text but no text in the chosen language, suggests translations
 * for them, and saves the rows the admin ticked.
 */
const LocalisationMissing = () => {
  const { t } = useTranslation();
  const stateId = Digit.ULBService.getStateId();
  const [module, setModule] = useState(null);
  const [language, setLanguage] = useState(null);
  const [missing, setMissing] = useState(null);
  const [drafts, setDrafts] = useState({}); // code -> { text, selected, note }
  const [page, setPage] = useState(0);
  const [loadState, setLoadState] = useState("idle"); // idle, loading, failed
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(null); // translate, save
  const [toast, setToast] = useState(null);
  const currentList = useRef(0); // answers for a module or language that is no longer chosen are ignored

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

  useEffect(() => {
    const list = ++currentList.current;
    setMissing(null);
    setDrafts({});
    setPage(0);
    setBusy(null);
    if (!module || !language) return;
    setLoadState("loading");
    Promise.all([SOURCE_LOCALE, language.code].map((locale) => loadMessages({ module: module.value, locale })))
      .then(([english, target]) => {
        if (list !== currentList.current) return;
        setMissing(findMissing(english, target));
        setLoadState("idle");
      })
      .catch(() => list === currentList.current && setLoadState("failed"));
  }, [module?.value, language?.code, reload]);

  useEffect(() => () => (currentList.current = -1), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const rows = useMemo(() => (missing || []).slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), [missing, page]);
  const selected = (missing || []).filter(({ code }) => drafts[code]?.selected);
  const pageCount = Math.ceil((missing?.length || 0) / PAGE_SIZE);
  // rows on this page that have a text and so can be ticked
  const selectable = rows.filter(({ code }) => drafts[code]?.text?.trim());
  const allSelected = selectable.length > 0 && selectable.every(({ code }) => drafts[code]?.selected);

  const changeDraft = (code, change) => setDrafts((current) => ({ ...current, [code]: { ...current[code], ...change } }));
  const selectAll = (checked) =>
    setDrafts((current) => {
      const next = { ...current };
      selectable.forEach(({ code }) => (next[code] = { ...next[code], selected: checked }));
      return next;
    });

  const suggest = async () => {
    const list = currentList.current;
    const messages = rows.filter(({ code }) => !drafts[code]?.text?.trim());
    const locale = language.code;
    setBusy("translate");
    try {
      const translations = await suggestTranslations({ locale, messages });
      if (list !== currentList.current) return;
      setDrafts((current) => {
        const next = { ...current };
        translations.forEach(({ code, message, status }) => {
          if (next[code]?.text?.trim()) return; // typed meanwhile
          next[code] = {
            text: message || "",
            selected: status === "TRANSLATED" && !needsCarefulCheck(locale),
            note: getSuggestionNote({ status, locale }),
            isProblem: status !== "TRANSLATED",
          };
        });
        return next;
      });
    } catch (error) {
      if (list !== currentList.current) return;
      setToast({ type: "error", label: t(getTranslateErrorNote(error)) });
    }
    setBusy(null);
  };

  const save = async () => {
    const list = currentList.current;
    const problem = ({ code, message }) =>
      !drafts[code].text?.trim() ? "WBH_LOC_ENTER_VALID_MESSAGE" : !samePlaceholders(message, drafts[code].text) && "WBH_LOC_PLACEHOLDER_MISMATCH";
    selected.filter(problem).forEach((row) => changeDraft(row.code, { selected: false, note: problem(row), isProblem: true }));
    const valid = selected.filter((row) => !problem(row));
    if (!valid.length) {
      setToast({ type: "error", label: t("WBH_LOC_ENTER_VALID_MESSAGE") });
      return;
    }
    setBusy("save");
    try {
      await Digit.CustomService.getResponse({
        url: "/localization/messages/v1/_upsert",
        params: {},
        body: {
          tenantId: stateId,
          messages: valid.map(({ code, module: moduleName }) => ({
            code,
            module: moduleName,
            locale: language.code,
            message: drafts[code].text.trim(),
          })),
        },
        useCache: false,
      });
      if (list !== currentList.current) return;
      const saved = new Set(valid.map(({ code }) => code));
      const left = missing.filter(({ code }) => !saved.has(code));
      setMissing(left);
      setPage((current) => Math.min(current, Math.max(0, Math.ceil(left.length / PAGE_SIZE) - 1)));
      setToast({ label: `${t("WBH_LOC_UPSERT_SUCCESS")} (${saved.size})` });
    } catch (error) {
      if (list !== currentList.current) return;
      const code = error?.response?.data?.Errors?.[0]?.code;
      setToast({ type: "error", label: `${t("WBH_LOC_UPSERT_FAIL")}${code ? `: ${t(code)}` : ""}` });
    }
    setBusy(null);
  };

  if (!Digit.Utils.didEmployeeHasAtleastOneRole(TRANSLATE_ROLES)) return null;

  // shown above and below the table, so Save can be reached without scrolling back up
  const actions = (
    <React.Fragment>
      <Button
        variation="secondary"
        className="wbh-missing-suggest"
        label={t("WBH_LOC_SUGGEST")}
        isDisabled={Boolean(busy) || !rows.some(({ code }) => !drafts[code]?.text?.trim())}
        onButtonClick={suggest}
      />
      <Button
        className="wbh-missing-save"
        label={`${t("WBH_LOC_SAVE_SELECTED")} (${selected.length})`}
        isDisabled={Boolean(busy) || !selected.length}
        onButtonClick={save}
      />
    </React.Fragment>
  );

  return (
    <React.Fragment>
      <Header className="works-header-search">{t("WBH_LOC_MISSING_TRANSLATIONS")}</Header>
      <Card>
        <div style={{ display: "flex", gap: "2rem", flexWrap: "wrap" }}>
          <div id="missing-module" style={{ width: "20rem" }}>
            <CardLabel>{t("WBH_LOC_MODULE")}</CardLabel>
            <Dropdown option={masters?.modules || []} optionKey="label" selected={module} select={setModule} disable={Boolean(busy)} t={t} />
          </div>
          <div id="missing-language" style={{ width: "20rem" }}>
            <CardLabel>{t("WBH_LOC_LANG")}</CardLabel>
            <Dropdown option={masters?.languages || []} optionKey="label" selected={language} select={setLanguage} disable={Boolean(busy)} t={t} />
          </div>
        </div>
        {(!module || !language) && (
          <p id="missing-hint" style={{ marginTop: "1rem", color: "#505A5F" }}>
            {t(
              "WBH_LOC_MISSING_HINT",
              "Choose a module and a language to see the texts that have English but no translation in that language yet."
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
      {loadState === "idle" && missing && (
        <Card>
          <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap", marginBottom: "1rem" }}>
            <strong id="missing-count" style={{ flexGrow: 1 }}>
              {t("WBH_LOC_MISSING_COUNT")}: {missing.length}
            </strong>
            {actions}
          </div>
          {busy && <Loader />}
          {missing.length === 0 && (
            <p id="missing-none">{t("WBH_LOC_NOTHING_MISSING", "Every text of this module already has a translation in this language.")}</p>
          )}
          {rows.length > 0 && (
            <div className="wbh-missing-table" style={{ overflowX: "auto" }}>
              {/* fixed layout so the checkbox column keeps its 3rem; narrower screens scroll sideways */}
              <table style={{ width: "100%", minWidth: "40rem", tableLayout: "fixed", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ ...cellStyle, width: "3rem" }}>
                      <input
                        type="checkbox"
                        id="missing-select-all"
                        aria-label={t("WBH_LOC_SELECT_ALL", "Select all on this page")}
                        title={t("WBH_LOC_SELECT_ALL", "Select all on this page")}
                        style={{ width: "1.25rem", height: "1.25rem" }}
                        checked={allSelected}
                        disabled={Boolean(busy) || !selectable.length}
                        onChange={(event) => selectAll(event.target.checked)}
                      />
                    </th>
                    <th style={{ ...cellStyle, width: "25%" }}>{t("WBH_LOC_CODE")}</th>
                    <th style={{ ...cellStyle, width: "32%" }}>{masters?.sourceLabel}</th>
                    <th style={cellStyle}>{language.label}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ code, message }) => {
                    const draft = drafts[code] || {};
                    return (
                      <tr key={code} data-code={code}>
                        <td style={cellStyle}>
                          <input
                            type="checkbox"
                            aria-label={code}
                            style={{ width: "1.25rem", height: "1.25rem" }}
                            checked={Boolean(draft.selected)}
                            disabled={Boolean(busy) || !draft.text?.trim()}
                            onChange={(event) => changeDraft(code, { selected: event.target.checked })}
                          />
                        </td>
                        <td style={{ ...cellStyle, wordBreak: "break-word" }}>{code}</td>
                        <td style={{ ...cellStyle, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{message}</td>
                        <td style={cellStyle}>
                          <textarea
                            className="employee-card-textarea"
                            aria-label={`${code} ${language.label}`}
                            style={{ width: "100%", maxWidth: "100%", height: "auto", margin: 0 }}
                            rows={Math.min(10, Math.max(2, message.split("\n").length))}
                            value={draft.text || ""}
                            disabled={Boolean(busy)}
                            onChange={(event) =>
                              changeDraft(code, { text: event.target.value, selected: Boolean(event.target.value.trim()), note: null })
                            }
                          />
                          {draft.note && <div style={{ color: draft.isProblem ? "#D4351C" : "#00703C" }}>{t(draft.note)}</div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {rows.length > 0 && (
            <div style={{ display: "flex", gap: "1rem", alignItems: "center", justifyContent: "flex-end", flexWrap: "wrap", marginTop: "1rem" }}>
              {actions}
            </div>
          )}
          {pageCount > 1 && (
            <div style={{ display: "flex", gap: "1rem", alignItems: "center", justifyContent: "flex-end", marginTop: "1rem" }}>
              <Button variation="secondary" label={t("WBH_LOC_PREVIOUS")} isDisabled={Boolean(busy) || page === 0} onButtonClick={() => setPage(page - 1)} />
              <span>
                {page + 1} / {pageCount}
              </span>
              <Button variation="secondary" label={t("WBH_LOC_NEXT")} isDisabled={Boolean(busy) || page + 1 >= pageCount} onButtonClick={() => setPage(page + 1)} />
            </div>
          )}
        </Card>
      )}
      {toast && <Toast label={toast.label} type={toast.type} isDleteBtn={true} onClose={() => setToast(null)} />}
    </React.Fragment>
  );
};

export default LocalisationMissing;
