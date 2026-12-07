import React, { useState } from "react";
import { TextInput } from "@egovernments/digit-ui-components";

/**
 * A password box with the show/hide eye, as on the login screen.
 *
 * The org forms use digit-ui-react-components' FormComposerV2, whose `type: "password"` has no eye;
 * the login screen's comes from digit-ui-components' TextInput, used here as a custom field.
 * Never pre-filled: it starts empty and only reports what is typed.
 *
 * It draws its own hint and error (box, hint, error, in that order) so the organisation form and the
 * user form look the same. Don't also give the field a `description`, or the hint shows twice. The
 * error is kept here rather than in the form's errors, which the composer would draw a second time.
 * Pair the field with PASSWORD_ROW_STYLE so its label sits level with the box.
 *
 * customProps:
 *   name     - the form field it fills
 *   hint     - text under the box (optional)
 *   validate - (value) => true | message. Run when the box is left, then on every change while a
 *              message shows. The forms check the pair again on submit, so a bad value is never sent.
 */

/** `populators.customStyle` for a password row: the label at the top, level with the box. */
export const PASSWORD_ROW_STYLE = { alignItems: "flex-start" };

const hintStyle = { margin: "4px 0 0", fontSize: "14px", lineHeight: "20px", color: "#505A5F" };
const errorStyle = { margin: "4px 0 0", fontSize: "14px", lineHeight: "20px", color: "#D4351C" };

const PasswordInput = ({ setValue, props }) => {
  const { name, hint, validate } = props;
  const [value, setLocalValue] = useState("");
  const [error, setError] = useState(null);

  const check = (next) => {
    const result = typeof validate === "function" ? validate(next) : true;
    setError(result === true ? null : result);
  };

  const onChange = (event) => {
    const next = event.target.value;
    setLocalValue(next);
    setValue(name, next);
    if (error) check(next);
  };

  return (
    <div style={{ width: "100%", marginBottom: "24px" }}>
      <TextInput type="password" name={name} value={value} onChange={onChange} onBlur={() => check(value)} />
      {hint ? <p style={hintStyle}>{hint}</p> : null}
      {error ? <p style={errorStyle}>{error}</p> : null}
    </div>
  );
};

export default PasswordInput;
