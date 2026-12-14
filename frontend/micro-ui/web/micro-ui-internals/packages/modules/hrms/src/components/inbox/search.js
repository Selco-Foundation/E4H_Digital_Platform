import { ActionBar, CloseSvg, DatePicker, Label, LinkLabel, SubmitBar, TextInput } from "@selco/digit-ui-react-components";
import React, { useEffect, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

const SEARCH_ON_TYPE_DELAY_MS = 500;

const SearchApplication = ({ onSearch, type, onClose, searchFields, searchParams, isInboxPage, defaultSearchParams }) => {
  const { t } = useTranslation();
  const { register, handleSubmit, reset, watch, control } = useForm({
    defaultValues: searchParams,
  });
  const mobileView = innerWidth <= 640;

  // Fields marked searchOnType also search while the user types, after a short pause. Only that
  // field is sent; the others still apply on Search, as before.
  const typeSearchFields = (searchFields || []).filter((field) => field.searchOnType).map((field) => field.name);
  const typedValues = watch(typeSearchFields);
  const typeTimerRef = useRef(null);
  const cancelTypeSearch = () => {
    if (typeTimerRef.current) {
      clearTimeout(typeTimerRef.current);
      typeTimerRef.current = null;
    }
  };
  const typedKey = typeSearchFields.map((name) => (typedValues?.[name] || "").trim()).join("\u0000");
  useEffect(() => {
    const changed = typeSearchFields.filter((name) => (typedValues?.[name] || "").trim() !== (searchParams?.[name] || "").trim());
    if (!changed.length) return;
    cancelTypeSearch();
    const apply = () => {
      const params = { delete: [] };
      changed.forEach((name) => {
        const value = (typedValues?.[name] || "").trim();
        if (value) params[name] = value;
        else params.delete.push(name);
      });
      onSearch(params);
    };
    // Emptying the box resets at once; typing waits for a pause.
    const cleared = changed.every((name) => !(typedValues?.[name] || "").trim());
    if (cleared) apply();
    else typeTimerRef.current = setTimeout(apply, SEARCH_ON_TYPE_DELAY_MS);
    return cancelTypeSearch;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typedKey]);

  const onSubmitInput = (data) => {
    cancelTypeSearch();
    searchFields.forEach((field) => {
      if (field.searchOnType && typeof data[field.name] === "string") data[field.name] = data[field.name].trim();
    });
    if (!data.mobileNumber) {
      delete data.mobileNumber;
    }
    data.delete = [];
    searchFields.forEach((field) => {
      if (!data[field.name]) data.delete.push(field.name);
    });
    onSearch(data);
    if (type === "mobile") {
      onClose();
    }
  };

  function clearSearch() {
    cancelTypeSearch();
    const resetValues = searchFields.reduce((acc, field) => ({ ...acc, [field?.name]: "" }), {});
    reset(resetValues);
    const _newParams = { ...searchParams };
    _newParams.delete = [];
    searchFields.forEach((e) => {
      _newParams.delete.push(e?.name);
    });
    onSearch({ ..._newParams });
  }

  const clearAll = (mobileView) => {
    const mobileViewStyles = mobileView ? { margin: 0 } : {};
    return (
      <LinkLabel style={{ display: "inline", ...mobileViewStyles }} onClick={clearSearch}>
        {t("HR_COMMON_CLEAR_SEARCH")}
      </LinkLabel>
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmitInput)}>
      <React.Fragment>
        <div className="search-container" style={{ width: "auto", marginLeft: isInboxPage ? "24px" : "revert" }}>
          <div className="search-complaint-container">
            {(type === "mobile" || mobileView) && (
              <div className="complaint-header" style={{ display: 'flex', justifyContent: "space-between" }}>
                <h2>{t("ES_COMMON_SEARCH_BY")}</h2>
                <span onClick={onClose}>
                  <CloseSvg />
                </span>
              </div>
            )}
            <div className="complaint-input-container" style={{ width: "100%" }}>
              {searchFields
                ?.filter((e) => true)
                ?.map((input, index) => (
                  <div key={input.name} className="input-fields">
                    <span className={"mobile-input"}>
                      <Label>{input.label}</Label>
                      {input.type !== "date" ? (
                        <div className="field-container">
                          {input?.componentInFront ? (
                            <span className="citizen-card-input citizen-card-input--front" style={{ flex: "none" }}>
                              {input?.componentInFront}
                            </span>
                          ) : null}
                          <TextInput {...input} searchOnType={undefined} inputRef={register} watch={watch} shouldUpdate={true} />
                        </div>
                      ) : (
                        <Controller
                          render={(props) => <DatePicker date={props.value} onChange={props.onChange} />}
                          name={input.name}
                          control={control}
                          defaultValue={null}
                        />
                      )}{" "}
                    </span>
                  </div>
                ))}
            </div>
            <div className="inbox-action-container">
              {type === "desktop" && !mobileView && (
                <span style={{ paddingTop: "9px" }} className="clear-search">
                  {clearAll()}
                </span>
              )}
              {type === "desktop" && !mobileView && (
                <SubmitBar
                  style={{ marginTop: "unset" }}
                  className="submit-bar-search"
                  label={t("ES_COMMON_SEARCH")}
                  submit
                />
              )}
            </div>
          </div>
        </div>
        {(type === "mobile" || mobileView) && (
          <ActionBar className="clear-search-container">
            <button className="clear-search" style={{ flex: 1 }}>
              {clearAll(mobileView)}
            </button>
            <SubmitBar label={t("HR_COMMON_SEARCH")} style={{ flex: 1 }} submit={true} />
          </ActionBar>
        )}
      </React.Fragment>
    </form>
  );
};

export default SearchApplication;
