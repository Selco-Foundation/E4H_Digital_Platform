import { describe, expect, it } from "vitest";
import { apiErrorText, blobErrorText, duplicateIdentifiers } from "./fa-errors";

const failure = (...Errors: Array<{ code?: string; message?: string }>) => ({ response: { data: { Errors } } });

describe("apiErrorText", () => {
  it("joins every reason the API gave", () => {
    expect(apiErrorText(failure({ message: "One." }, { message: "Two." }))).toBe("One. Two.");
  });
});

describe("duplicateIdentifiers", () => {
  it("names each field that another facility already uses", () => {
    const error = failure({
      code: "FACILITY_DUPLICATE_IDENTIFIER",
      message: "HFR ID 'H1' of facility A; NIN ID 'N1' of facility B",
    });
    expect(duplicateIdentifiers(error)).toEqual(["hfrId", "ninId"]);
  });

  it("ignores other errors", () => {
    expect(duplicateIdentifiers(failure({ code: "OTHER", message: "HFR ID 'H1'" }))).toEqual([]);
    expect(duplicateIdentifiers(new Error("Network Error"))).toEqual([]);
  });
});

describe("blobErrorText", () => {
  it("reads the reason out of a Blob body", async () => {
    const data = new Blob([JSON.stringify({ Errors: [{ message: "Too many facilities" }] })]);
    await expect(blobErrorText({ response: { data } })).resolves.toBe("Too many facilities");
  });

  it("gives nothing for a body that isn't JSON", async () => {
    await expect(blobErrorText({ response: { data: new Blob(["<html>"]) } })).resolves.toBeUndefined();
  });
});
