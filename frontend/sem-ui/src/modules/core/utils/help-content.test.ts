import {
  filterTollFreeStatesByCodes,
  splitTollFreeHelpLabel,
  type TollFreeState,
} from "./help-content";

function state(stateCode: string): TollFreeState {
  return {
    stateCode,
    stateName: stateCode,
    order: 1,
    contacts: [{ label: "", display: "1800-425-1234", dial: "18004251234", availability: "" }],
  };
}

describe("filterTollFreeStatesByCodes", () => {
  const states = [state("KARNATAKA"), state("TAMIL_NADU"), state("ODISHA")];

  it("matches a boundary code that carries the country prefix", () => {
    expect(filterTollFreeStatesByCodes(states, ["INDIA_KARNATAKA"])).toEqual([state("KARNATAKA")]);
  });

  it("matches multi-word state codes", () => {
    expect(filterTollFreeStatesByCodes(states, ["INDIA_TAMIL_NADU"])).toEqual([
      state("TAMIL_NADU"),
    ]);
  });

  it("matches a boundary code equal to the master's code, ignoring case and spaces", () => {
    expect(filterTollFreeStatesByCodes(states, [" karnataka "])).toEqual([state("KARNATAKA")]);
  });

  it("keeps every state the user works in", () => {
    expect(filterTollFreeStatesByCodes(states, ["INDIA_KARNATAKA", "INDIA_ODISHA"])).toEqual([
      state("KARNATAKA"),
      state("ODISHA"),
    ]);
  });

  it("does not match a code that only ends with the same letters", () => {
    expect(filterTollFreeStatesByCodes(states, ["INDIA_NORTHKARNATAKA"])).toEqual([]);
  });

  it("drops states without a stateCode and returns nothing for no boundary codes", () => {
    expect(filterTollFreeStatesByCodes([state("")], ["INDIA_KARNATAKA"])).toEqual([]);
    expect(filterTollFreeStatesByCodes(states, [])).toEqual([]);
  });
});

describe("splitTollFreeHelpLabel", () => {
  it("splits after the question mark", () => {
    expect(splitTollFreeHelpLabel("Unable to log in? Call toll-free")).toEqual({
      prompt: "Unable to log in?",
      action: "Call toll-free",
    });
  });

  it("makes the whole label the link when there is no question mark or nothing after it", () => {
    expect(splitTollFreeHelpLabel("Call toll-free")).toEqual({ prompt: "", action: "Call toll-free" });
    expect(splitTollFreeHelpLabel("Need help?")).toEqual({ prompt: "", action: "Need help?" });
  });
});
