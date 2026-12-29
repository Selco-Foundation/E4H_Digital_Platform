// Selco: lets a clickable non-button element (div, span) be used from the keyboard as well: use it as
// onKeyDown={onEnterOrSpace(handler)} next to role="button", tabIndex={0} and onClick={handler}.
export const onEnterOrSpace = (handler) => (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    handler(event);
  }
};
