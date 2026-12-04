import { describe, expect, it } from "vitest";
import { isProfilePhotoTooLarge, profilePhotoUrl } from "./profile-photo";

function fileOf(type: string, size: number) {
  const file = new File(["x"], "photo", { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

describe("isProfilePhotoTooLarge", () => {
  it("flags files of 1,000,000 bytes or more, like micro-ui", () => {
    expect(isProfilePhotoTooLarge(fileOf("image/png", 999_999))).toBe(false);
    expect(isProfilePhotoTooLarge(fileOf("image/png", 1_000_000))).toBe(true);
  });
});

describe("profilePhotoUrl", () => {
  it("returns the original from the resolved URL list", () => {
    expect(profilePhotoUrl("https://fs/orig.png?a=1,https://fs/large.png,https://fs/small.png")).toBe(
      "https://fs/orig.png?a=1",
    );
  });

  it("returns undefined for no photo or an unresolved fileStoreId", () => {
    expect(profilePhotoUrl(null)).toBeUndefined();
    expect(profilePhotoUrl("")).toBeUndefined();
    expect(profilePhotoUrl("3f2a-file-store-id")).toBeUndefined();
  });
});
