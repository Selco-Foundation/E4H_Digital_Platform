import React, { useEffect, useRef, useState } from "react";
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
 * email texts are kept. Empty languages can be filled with suggestions, which are saved only when the admin submits.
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
  const emptyLocales = languages.map(({ code }) => code).filter((code) => code !== SOURCE_LOCALE && !texts[code]?.trim());
  const canTranslate = Digit.Utils.didEmployeeHasAtleastOneRole(TRANSLATE_ROLES);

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

  const translateOne = async (locale) => {
    const text = await loadAgain(locale);
    if (text === null) return { note: "WBH_LOC_LOAD_FAILED" };
    if (text.trim()) return {};
    try {
      const [translation] = await suggestTranslations({
        locale,
        messages: [{ code: row.code, module: row.module, message: english }],
      });
      return { text: translation?.message, note: getSuggestionNote({ status: translation?.status, locale }) };
    } catch (error) {
      return { note: getTranslateErrorNote(error) };
    }
  };

  const translateEmpty = async () => {
    setIsTranslating(true);
    await Promise.all(
      emptyLocales.map(async (locale) => {
        const { text, note } = await translateOne(locale);
        if (!isOpen.current) return;
        if (text) fillEmpty(locale, text);
        setNote(locale, note);
      })
    );
    if (isOpen.current) setIsTranslating(false);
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
      <div style={{ maxHeight: "55vh", overflowY: "auto", marginBottom: "1rem", paddingRight: "0.5rem" }}>
        {languages.map(({ code, label }) => (
          <div key={code} style={{ marginBottom: "1rem" }}>
            <label htmlFor={`message_${code}`} style={{ display: "block", fontWeight: 600, marginBottom: "0.25rem" }}>
              {label}
            </label>
            <textarea
              id={`message_${code}`}
              className="employee-card-textarea"
              style={{ width: "100%", maxWidth: "100%", height: "auto", margin: 0 }}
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
        ))}
      </div>
      {canTranslate && (
        <Button
          variation="secondary"
          label={t("WBH_LOC_TRANSLATE_EMPTY")}
          isDisabled={isLoading || isTranslating || isSaving || !english?.trim() || !emptyLocales.length}
          onButtonClick={translateEmpty}
        />
      )}
    </Modal>
  );
};

export default LocalisationEditModal;
