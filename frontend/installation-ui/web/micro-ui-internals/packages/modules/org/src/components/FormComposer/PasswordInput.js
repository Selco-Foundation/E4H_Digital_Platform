import React, { useState } from "react";
import { TextInput } from "@egovernments/digit-ui-components";

/**
 * A password box with the show/hide eye, as on the login screen.
 *
 * The org forms use digit-ui-react-components' FormComposerV2, whose `type: "password"` has no eye;
 * the login screen's comes from digit-ui-components' TextInput, used here as a custom field.
 * Never pre-filled: it starts empty and only reports what is typed.
 *
 * customProps:
 *   name     - the form field it fills
 *   validate - (value) => true | message. Run when the box is left, then on every change while a
 *              message shows. The forms check the pair again on submit, so a bad value is never sent.
 */
const PasswordInput = ({ setValue, setError, clearErrors, props }) => {
  const { name, validate } = props;
  const [value, setLocalValue] = useState("");
  const [showsError, setShowsError] = useState(false);

  const check = (next) => {
    const result = typeof validate === "function" ? validate(next) : true;
    if (result === true) {
      clearErrors(name);
      setShowsError(false);
    } else {
      setError(name, { type: "manual", message: result });
      setShowsError(true);
    }
  };

  const onChange = (event) => {
    const next = event.target.value;
    setLocalValue(next);
    setValue(name, next);
    if (showsError) check(next);
  };

  // The 24px below matches the composer's own inputs: the field's hint text is pulled up by that much.
  return (
    <div style={{ marginBottom: "24px" }}>
      <TextInput type="password" name={name} value={value} onChange={onChange} onBlur={() => check(value)} />
    </div>
  );
};

export default PasswordInput;
