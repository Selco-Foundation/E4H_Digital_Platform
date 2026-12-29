import React, { useEffect, useRef, useState } from "react";
import { TextInput, LinkLabel, SearchIcon } from "@egovernments/digit-ui-react-components";

const DEBOUNCE_MS = 500;

const SearchActionCentre = ({ t, projectQueryFilter, onSearch }) => {

  const [textToSearch, setTextToSearch] = useState(projectQueryFilter.facilitySearch.name || "");
  // The term the list was last searched with, so the same term is not searched twice.
  const searchedText = useRef((projectQueryFilter.facilitySearch.name || "").trim());
  const debounceTimer = useRef(null);

  // The server matches the term partially, case-insensitively (searchCriteria.searchText).
  const handleSearch = (name) => {
    clearTimeout(debounceTimer.current);
    const term = name.trim();
    if (term === searchedText.current) return;
    searchedText.current = term;

    const facilitySearchQuery = {};
    if (term) {
      facilitySearchQuery.searchText = term;
    }

    onSearch({
      facilitySearch: {
        name: term,
      },
      facilitySearchQuery
    })
  }

  // Typing searches too, once the user pauses. The timer calls the latest handleSearch, so a
  // filter changed while it waits is not overwritten.
  const latestHandleSearch = useRef(handleSearch);
  latestHandleSearch.current = handleSearch;

  useEffect(() => {
    debounceTimer.current = setTimeout(() => latestHandleSearch.current(textToSearch), DEBOUNCE_MS);
    return () => clearTimeout(debounceTimer.current);
  }, [textToSearch]);

  const handleClear = () => {
    setTextToSearch("");
    handleSearch("");
  }

  const ClickableSearchIcon = () => (
    <button
      style={{
        backgroundColor: "white",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <SearchIcon />
    </button>
  )

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: "10px",
        minWidth: "fit-content",
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSearch(textToSearch);
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <TextInput
            name="facilityName"
            value={textToSearch}
            placeholder={t("CS_SEARCH_HEALTH_FACILITIES")}
            onChange={(e) => {
              setTextToSearch(e.target.value);
            }}
            className={"search-action"}
            signature={true}
            signatureImg={<ClickableSearchIcon />}
            style={{
              marginTop: "auto",
              marginBottom: "auto",
              border: "none",
              width: "300px",
              height: "38px"
            }}
          />
          <LinkLabel
            style={{
              fontSize: "18px",
              marginTop: "auto",
              marginBottom: "auto",
              minWidth: "fit-content",
            }}
            onClick={handleClear}
          >
            {t("CORE_COMMON_CLEAR")}
          </LinkLabel>
        </div>
      </form>
    </div>
  );
};

export default SearchActionCentre;
