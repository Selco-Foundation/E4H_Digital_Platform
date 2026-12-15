/** micro-ui's fixed reopen reasons; the chosen one is saved as its translated text. */
export const REOPEN_REASON_KEYS = [
  "CS_REOPEN_OPTION_ONE",
  "CS_REOPEN_OPTION_TWO",
  "CS_REOPEN_OPTION_THREE",
  "CS_REOPEN_OPTION_FOUR",
  "CS_REOPEN_OPTION_FIVE",
];

/** micro-ui's fixed on hold reasons; the chosen code is saved. "Other" needs a comment. */
export const ON_HOLD_REASON_CODES = ["ON_HOLD_REASON_FUND_UNAVAILABLE", "ON_HOLD_REASON_OTHER"];

/** The Incident MDMS masters the reject, send back and out of scope reasons come from. */
export const ACTION_REASON_MASTERS = {
  reject: "RejectReasons",
  rejectOutOfScope: "RejectOutOfScopeReasons",
  sendBack: "SendBackReasons",
  outOfScope: "OutOfScopeReasons",
  resolvedBy: "ResolvedBy",
} as const;
