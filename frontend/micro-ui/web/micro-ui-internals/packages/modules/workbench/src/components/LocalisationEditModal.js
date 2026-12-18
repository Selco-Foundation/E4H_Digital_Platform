import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Modal } from "@egovernments/digit-ui-react-components";
import {
  SOURCE_LOCALE,
  TRANSLATE_ROLES,
  getSuggestionNote,
  getTranslateErrorNote,
  loadMessages,
  samePlaceholders,
  suggestTranslations,
  useTranslationLanguages,
} from "../utils/localisationTranslate";
import { onEnterOrSpace } from "../utils/a11y";

const CloseButton = ({ onClick }) => (
  <div className="icon-bg-secondary" role="button" tabIndex={0} aria-label="Close" onClick={onClick} onKeyDown={onEnterOrSpace(onClick)}>
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#FFFFFF">
      <path d="M0 0h24v24H0V0z" fill="none" />
      <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z" />
    </svg>
  </div>
);

const GOOD_NOTES = ["WBH_LOC_SUGGESTED", "WBH_LOC_CHECK_CAREFULLY"];
// English for the notes added by Selco, until their keys are loaded in every language
const NOTE_FALLBACKS = {
  WBH_LOC_CANNOT_CLEAR: "A translation can't be emptied here",
  WBH_LOC_RELOADED: "Loaded again. Check the text and submit again.",
};

/**
 * Selco: edits the text of one key in every language at once. Boxes have several lines, so the line breaks of SMS and
 * email texts are kept. The ticked languages (empty ones are ticked at first) get machine-translated suggestions, also
 * when they already have a text; a changed box is marked and can be undone. Nothing is saved until the admin submits.
 * onSubmit gets { message_<locale>: text } for the languages that were changed.
 */
const LocalisationEditModal = ({ row, languages, onSubmit, closeModal, isSaving }) => {
  const { t } = useTranslation();
  // what the server has, and what is in the boxes
  const [saved, setSaved] = useState(() => Object.fromEntries(languages.map(({ code }) => [code, row.messagesByLocale?.[code] || ""])));
  const [texts, setTexts] = useState(saved);
  const [notes, setNotes] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [isTranslating, setIsTranslating] = useState(false);
  // languages whose text could not be loaded: what the server has is unknown, so they are not saved until a load works
  const [loadFailed, setLoadFailed] = useState({});
  const isOpen = useRef(true);

  // the page updates row.messagesByLocale after each language it saved; take those as the new saved values, so a
  // retry after a partial failure compares against what the server really has
  useEffect(() => {
    const stored = Object.entries(row.messagesByLocale || {}).filter(([code, text]) => text && code in saved);
    if (stored.length) setSaved((current) => ({ ...current, ...Object.fromEntries(stored) }));
  }, [row.messagesByLocale]);

  const english = texts[SOURCE_LOCALE];
  const { isLoading: isLoadingTranslatable, translatable } = useTranslationLanguages();
  const canTranslate = Digit.Utils.didEmployeeHasAtleastOneRole(TRANSLATE_ROLES);
  // English first, then the other languages by name
  const ordered = useMemo(
    () => [
      ...languages.filter(({ code }) => code === SOURCE_LOCALE),
      ...languages.filter(({ code }) => code !== SOURCE_LOCALE).sort((a, b) => (a.label || a.code).localeCompare(b.label || b.code)),
    ],
    [languages]
  );
  // languages that can be machine translated get a checkbox; the others are filled by hand
  const pickable = canTranslate ? ordered.map(({ code }) => code).filter((code) => code !== SOURCE_LOCALE && translatable[code]) : [];
  // ticked languages; the empty ones start ticked once their texts are loaded
  const [picked, setPicked] = useState(null);
  useEffect(() => {
    if (picked || isLoading || isLoadingTranslatable) return;
    setPicked(Object.fromEntries(pickable.filter((code) => !texts[code]?.trim()).map((code) => [code, true])));
  }, [picked, isLoading, isLoadingTranslatable]);
  const pickedLocales = pickable.filter((code) => picked?.[code]);
  const pick = (codes, value) => setPicked((current) => ({ ...current, ...Object.fromEntries(codes.map((code) => [code, value])) }));

  const setNote = (locale, note) => setNotes((current) => ({ ...current, [locale]: note }));

  const changeText = (locale, text) => {
    setTexts((current) => ({ ...current, [locale]: text }));
    setNote(locale, null);
  };

  // What was typed while the suggestion was on its way is kept
  const fillEmpty = (locale, text) =>
    setTexts((current) => (current[locale]?.trim() ? current : { ...current, [locale]: text }));

  // Loads one language again and shows its text. Returns the text, or null when it could not be loaded.
  const loadAgain = async (locale) => {
    try {
      const messages = await loadMessages({ module: row.module, locale, codes: row.code });
      const text = messages.find(({ code }) => code === row.code)?.message || "";
      if (isOpen.current && text.trim()) {
        setSaved((current) => ({ ...current, [locale]: text }));
        fillEmpty(locale, text);
      }
      if (isOpen.current) {
        setNote(locale, null);
        setLoadFailed((current) => ({ ...current, [locale]: false }));
      }
      return text;
    } catch (error) {
      if (isOpen.current) {
        setNote(locale, "WBH_LOC_LOAD_FAILED");
        setLoadFailed((current) => ({ ...current, [locale]: true }));
      }
      return null;
    }
  };

  // The search page shows a language that failed to load as empty, so every empty one is loaded again first
  useEffect(() => {
    const empty = languages.map(({ code }) => code).filter((code) => !saved[code].trim());
    const done = () => isOpen.current && setIsLoading(false);
    // loadAgain reports its own failures (a note, and the language stays blocked from saving)
    Promise.all(empty.map(loadAgain)).then(done, done);
    return () => (isOpen.current = false);
  }, []);

  // Suggests a text for one language. base is the text the suggestion may replace: when the box no longer holds it
  // (typed meanwhile), the typed text is kept.
  const translateOne = async (locale, before) => {
    let base = before;
    if (loadFailed[locale]) {
      const loaded = await loadAgain(locale);
      if (loaded === null) return { note: "WBH_LOC_LOAD_FAILED" };
      if (!before?.trim() && loaded.trim()) base = loaded; // loadAgain put the loaded text in the empty box
    }
    try {
      const [translation] = await suggestTranslations({
        locale,
        messages: [{ code: row.code, module: row.module, message: english }],
      });
      const note = getSuggestionNote({ status: translation?.status, checkCarefully: translatable[locale]?.checkCarefully });
      return { text: translation?.message, note, base };
    } catch (error) {
      return { note: getTranslateErrorNote(error) };
    }
  };

  const generate = async () => {
    const before = { ...texts };
    setIsTranslating(true);
    await Promise.all(
      pickedLocales.map(async (locale) => {
        const { text, note, base } = await translateOne(locale, before[locale]);
        if (!isOpen.current) return;
        if (text) setTexts((current) => ((current[locale] || "") === (base || "") ? { ...current, [locale]: text } : current));
        setNote(locale, note);
      })
    );
    if (isOpen.current) setIsTranslating(false);
  };

  const undo = (locale) => {
    setTexts((current) => ({ ...current, [locale]: saved[locale] }));
    setNote(locale, null);
  };

  const submit = async () => {
    const changed = languages.map(({ code }) => code).filter((code) => texts[code] !== saved[code]);
    // a changed language that could not be loaded is loaded again first; the admin then checks it and submits again
    const notLoaded = changed.filter((code) => loadFailed[code]);
    if (notLoaded.length) {
      setIsLoading(true);
      const loaded = await Promise.all(notLoaded.map(loadAgain));
      if (!isOpen.current) return;
      notLoaded.forEach((code, index) => loaded[index] !== null && setNote(code, "WBH_LOC_RELOADED"));
      setIsLoading(false);
      return;
    }
    // a translation that had text can't be emptied here (compared with what was loaded, not only with the search row)
    const cleared = changed.filter((code) => !texts[code]?.trim() && saved[code]?.trim());
    if (cleared.length) {
      cleared.forEach((code) => setNote(code, "WBH_LOC_CANNOT_CLEAR"));
      return;
    }
    const wrong = changed.filter(
      (code) => code !== SOURCE_LOCALE && texts[code].trim() && english?.trim() && !samePlaceholders(english, texts[code])
    );
    if (wrong.length) {
      wrong.forEach((code) => setNote(code, "WBH_LOC_PLACEHOLDER_MISMATCH"));
      return;
    }
    onSubmit(Object.fromEntries(changed.map((code) => [`message_${code}`, texts[code]])));
  };

  return (
    <Modal
      headerBarMain={<h1 className="heading-m">{t("WBH_LOC_EDIT_LOCALISATION")}</h1>}
      headerBarEnd={<CloseButton onClick={closeModal} />}
      actionCancelLabel={t("WBH_LOC_EDIT_MODAL_CANCEL")}
      actionCancelOnSubmit={closeModal}
      actionSaveLabel={t("WBH_LOC_EDIT_MODAL_SUBMIT")}
      actionSaveOnSubmit={submit}
      isDisabled={isSaving || isTranslating || isLoading}
      popupStyles={{ width: "min(700px, 95vw)" }}
    >
      <p style={{ marginBottom: "1rem", wordBreak: "break-word" }}>
        <strong>{row.code}</strong> ({row.module})
      </p>
      {pickable.length > 0 && (
        <div id="pick-languages" style={{ display: "flex", gap: "0.75rem", alignItems: "center", marginBottom: "0.5rem", color: "#505A5F" }}>
          <span>{t("WBH_LOC_PICK_LABEL", "Languages to translate")}:</span>
          {[
            ["pick-all", t("WBH_LOC_PICK_ALL", "All"), true],
            ["pick-none", t("WBH_LOC_PICK_NONE", "None"), false],
          ].map(([id, label, value]) => (
            <button
              key={id}
              id={id}
              type="button"
              className="wbh-link-button"
              style={{ background: "none", border: 0, padding: 0, color: "#a82227", textDecoration: "underline", cursor: "pointer" }}
              disabled={isTranslating || isSaving}
              onClick={() => pick(pickable, value)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div style={{ maxHeight: "55vh", overflowY: "auto", marginBottom: "1rem", paddingRight: "0.5rem" }}>
        {ordered.map(({ code, label }) => {
          const changed = texts[code] !== saved[code];
          const canPick = pickable.includes(code);
          return (
            <div key={code} style={{ marginBottom: "1rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.25rem" }}>
                {canPick && (
                  <input
                    type="checkbox"
                    id={`pick_${code}`}
                    aria-label={`${t("WBH_LOC_PICK_LABEL", "Languages to translate")}: ${label}`}
                    style={{ width: "1.25rem", height: "1.25rem", margin: 0 }}
                    checked={Boolean(picked?.[code])}
                    disabled={isTranslating || isSaving}
                    onChange={(event) => pick([code], event.target.checked)}
                  />
                )}
                <label htmlFor={canPick ? `pick_${code}` : `message_${code}`} style={{ fontWeight: 600, flexGrow: 1 }}>
                  {label}
                </label>
                {changed && (
                  <button
                    type="button"
                    id={`undo_${code}`}
                    style={{ background: "none", border: 0, padding: 0, color: "#a82227", textDecoration: "underline", cursor: "pointer" }}
                    disabled={isTranslating || isSaving}
                    onClick={() => undo(code)}
                  >
                    {t("WBH_LOC_UNDO", "Undo")}
                  </button>
                )}
              </div>
              <textarea
                id={`message_${code}`}
                aria-label={label}
                className="employee-card-textarea"
                style={{
                  width: "100%",
                  maxWidth: "100%",
                  height: "auto",
                  margin: 0,
                  ...(changed ? { borderColor: "#1D70B8", boxShadow: "0 0 0 1px #1D70B8" } : {}),
                }}
                rows={Math.min(10, Math.max(2, (texts[code] || "").split("\n").length))}
                value={texts[code]}
                disabled={isSaving}
                onChange={(event) => changeText(code, event.target.value)}
              />
              {(notes[code] || loadFailed[code]) && (
                <div id={`note_${code}`} style={{ color: GOOD_NOTES.includes(notes[code]) ? "#00703C" : "#D4351C" }}>
                  {notes[code] ? t(notes[code], NOTE_FALLBACKS[notes[code]]) : t("WBH_LOC_LOAD_FAILED")}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {pickable.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
          <Button
            variation="secondary"
            className="wbh-dialog-generate"
            label={`${t("WBH_LOC_GENERATE_TRANSLATIONS", "Generate translations")} (${pickedLocales.length})`}
            isDisabled={isLoading || isTranslating || isSaving || !english?.trim() || !pickedLocales.length}
            onButtonClick={generate}
          />
          {!pickedLocales.length && !isLoading && (
            <span style={{ color: "#505A5F" }}>{t("WBH_LOC_PICK_HINT", "Tick the languages to translate")}</span>
          )}
        </div>
      )}
    </Modal>
  );
};

export default LocalisationEditModal;
