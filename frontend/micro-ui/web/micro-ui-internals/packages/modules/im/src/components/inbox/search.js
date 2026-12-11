import React, { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { TextInput, Label, SubmitBar, LinkLabel, ActionBar, CloseSvg, Dropdown } from "@selco/digit-ui-react-components";
export const isCodePresent = (array, codeToCheck) => {
  return array.some((item) => item.code === codeToCheck);
};
// How long typing has to pause before the inbox searches on its own.
const SEARCH_DEBOUNCE_MS = 500;

const SearchComplaint = ({ onSearch, type, onClose, searchParams }) => {
  // `applicationNumber` is what this box sent before it searched by "contains"; a bookmarked URL
  // may still carry it.
  const restoredSearch = searchParams?.search?.searchText || searchParams?.search?.applicationNumber || "";
  const [complaintNo, setComplaintNo] = useState(restoredSearch);
  const [viewportHeight, setViewportHeight] = useState(window.innerHeight);
  const bottomPosition = window.innerHeight - viewportHeight;
  const { register, errors, handleSubmit, reset } = useForm();
  const { t } = useTranslation();

  const debounceTimer = useRef(null);
  // The text the inbox is currently filtered by, so a pause in typing that changes nothing
  // doesn't search again.
  const lastSearched = useRef(restoredSearch.trim());

  const cancelPendingSearch = () => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
      debounceTimer.current = null;
    }
  };

  useEffect(() => cancelPendingSearch, []);

  const runSearch = (value, meta) => {
    const text = (value || "").trim();
    lastSearched.current = text;
    onSearch(text ? { searchText: text } : {}, meta);
  };

  const onSubmitInput = (data) => {
    cancelPendingSearch();
    if (!Object.keys(errors).filter((i) => errors[i]).length) {
      runSearch(data.serviceRequestId);

      if (type === "mobile") {
        onClose();
      }
    }
  };

  function clearSearch() {
    cancelPendingSearch();
    reset();
    runSearch("");
    setComplaintNo("");
  }

  const searchWhileTyping = (value) => {
    cancelPendingSearch();
    const text = (value || "").trim();
    if (text === lastSearched.current) return;
    if (!text) {
      // Emptying the box brings the full list back straight away, like Clear does.
      runSearch("", { typing: true });
      return;
    }
    debounceTimer.current = setTimeout(() => {
      debounceTimer.current = null;
      runSearch(text, { typing: true });
    }, SEARCH_DEBOUNCE_MS);
  };

  const clearAll = () => {
    return (
      <LinkLabel className="clear-search-label" style={{ color: "#7a2829" }} onClick={clearSearch}>
        {t("ES_COMMON_CLEAR_SEARCH")}
      </LinkLabel>
    );
  };

  function setComplaint(e) {
    setComplaintNo(e.target.value);
    searchWhileTyping(e.target.value);
  }

  useEffect(() => {
    const handleResize = () => {
      // Update the viewport height when the keyboard opens/closes
      setViewportHeight(window.visualViewport ? window.visualViewport.height : window.innerHeight);
    };

    // Add event listeners for viewport resize
    window.addEventListener("resize", handleResize);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", handleResize);
    }

    // Cleanup event listeners
    return () => {
      window.removeEventListener("resize", handleResize);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", handleResize);
      }
    };
  }, []);

  return (
    <form onSubmit={handleSubmit(onSubmitInput)} style={{ marginLeft: "24px" }}>
      <React.Fragment>
        <div className="search-container" style={{ width: "auto" }}>
          <div className="search-complaint-container">
            {type === "mobile" && (
              <div className="complaint-header">
                <h2> {t("CS_COMMON_SEARCH_BY")}:</h2>
                <span onClick={onClose}>
                  <CloseSvg />
                </span>
              </div>
            )}
            <div className="complaint-input-container" style={{ display: "grid", height: "83px" }}>
              <span className="complaint-input">
                <Label style={{ marginTop: "5px" }}>{t("CS_COMMON_TICKET_NO")}</Label>
                <TextInput
                  name="serviceRequestId"
                  value={complaintNo}
                  onChange={setComplaint}
                  // The box matches more than the ticket number (see the inbox searchText config),
                  // so say what it searches.
                  placeholder={t("CS_INBOX_SEARCH_PLACEHOLDER")}
                  inputRef={register({
                    pattern: /(?!^$)([^\s])/,
                  })}
                  style={{ marginBottom: "8px" }}
                ></TextInput>
              </span>

              {type === "desktop" && (
                <div style={{ display: "flex", marginTop: "32px", marginLeft: "50px" }}>
                  <SubmitBar
                    style={{ marginLeft: "10px" }}
                    label={t("ES_COMMON_SEARCH")}
                    submit={true}
                    disabled={Object.keys(errors).filter((i) => errors[i]).length}
                  />
                  <span className="clear-search" style={{ color: "#7a2829", marginTop: "10px", marginLeft: "50px" }}>
                    {clearAll()}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
        {type === "mobile" && (
          <ActionBar style={{ bottom: `${bottomPosition}px` }}>
            <SubmitBar label="Search" submit={true} />
          </ActionBar>
        )}
      </React.Fragment>
    </form>
  );
};

export default SearchComplaint;
