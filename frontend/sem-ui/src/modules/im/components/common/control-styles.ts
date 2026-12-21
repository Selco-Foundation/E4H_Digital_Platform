/** The Figma's checkbox, for the @/ui Checkbox: 14.5px, 3px corners, a primary-600 border. */
export const CHECKBOX_CLASS =
  "size-[14.5px] rounded-[3px] border-primary-600 data-[state=checked]:border-primary-600 data-[state=checked]:bg-primary-600 [&_svg]:size-3";

// The style guide's input field, as a text box: 4px corners, no resize handle, a faint placeholder.
// Selected turns the border Primary_500 (no ring), error is a 2px Failure_100 border, and disabled
// greys the text to Neutral_400 without fading.
export const TEXTAREA_CLASS =
  "w-full resize-none rounded-sm border border-neutral-300 bg-neutral-25 px-3 py-2 text-body-9 text-neutral-950 outline-none placeholder:text-neutral-300 focus-visible:border-primary-500 aria-invalid:border-2 aria-invalid:border-failure-100 disabled:cursor-not-allowed disabled:text-neutral-400 disabled:placeholder:text-neutral-400";

// The Reopen frame's buttons (Button size="lg"): full width side by side on phones.
export const DIALOG_FOOTER_BUTTON = "flex-1 sm:flex-none";

// The Take Action dialog's dropdowns: full width; size and colours come from the shared SelectTrigger.
export const SELECT_TRIGGER = "w-full";
