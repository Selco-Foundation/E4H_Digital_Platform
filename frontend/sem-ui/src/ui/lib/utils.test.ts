import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("joins multiple class strings", () => {
    expect(cn("foo", "bar")).toBe("foo bar");
  });

  it("drops falsy/conditional class inputs", () => {
    expect(cn("foo", false && "bar", undefined, null, "baz")).toBe("foo baz");
  });

  it("merges conflicting Tailwind utility classes, keeping the last one", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
  });

  it("supports object-form conditional classes", () => {
    expect(cn({ foo: true, bar: false })).toBe("foo");
  });

  it("treats the style guide's type scale as font sizes, not colours", () => {
    expect(cn("text-body-9 text-neutral-950")).toBe("text-body-9 text-neutral-950");
    expect(cn("bg-primary text-primary-foreground", "text-body-11")).toBe("bg-primary text-primary-foreground text-body-11");
    expect(cn("text-h7 text-neutral-950", "text-h5")).toBe("text-neutral-950 text-h5");
    expect(cn("text-sm", "text-pretitle-md")).toBe("text-pretitle-md");
  });
});
