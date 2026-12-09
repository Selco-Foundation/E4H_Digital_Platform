import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TollFreeState } from "../utils/help-content";
import { LoginTollFreeHelp } from "./LoginTollFreeHelp";

const refetch = vi.fn();
let hookResult: {
  data?: TollFreeState[];
  isLoading: boolean;
  isError: boolean;
  refetch: typeof refetch;
};
const useLoginTollFreeContacts = vi.fn((_enabled: boolean) => hookResult);

vi.mock("../hooks/use-login-toll-free-contacts", () => ({
  useLoginTollFreeContacts: (enabled: boolean) => useLoginTollFreeContacts(enabled),
}));

let isMobile = false;
vi.mock("@/ui/hooks/use-mobile", () => ({ useIsMobile: () => isMobile }));

function state(stateName: string, dial = "18004251234", extra: Partial<TollFreeState> = {}): TollFreeState {
  return {
    stateCode: stateName.toUpperCase(),
    stateName,
    order: 1,
    contacts: [
      { label: "CRM Helpline", display: "1800-425-1234", dial, availability: "Mon-Sat, 9 AM - 6 PM" },
    ],
    ...extra,
  };
}

async function openPopup() {
  const user = userEvent.setup();
  render(<LoginTollFreeHelp />);
  await user.click(screen.getByRole("button", { name: "Call toll-free" }));
  return user;
}

beforeEach(() => {
  refetch.mockReset();
  useLoginTollFreeContacts.mockClear();
  isMobile = false;
  hookResult = { data: [state("Karnataka")], isLoading: false, isError: false, refetch };
});

describe("LoginTollFreeHelp", () => {
  it("shows the footer text and does not load numbers until the popup is opened", () => {
    render(<LoginTollFreeHelp />);

    expect(screen.getByText(/Unable to log in\?/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Call toll-free" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(useLoginTollFreeContacts).not.toHaveBeenCalled();
  });

  it("opens a dialog listing each state's label, tel: link and availability", async () => {
    await openPopup();

    const dialog = screen.getByRole("dialog", { name: "CRM Toll-free Numbers" });
    expect(dialog).toBeInTheDocument();
    expect(
      screen.getByText("If you are unable to log in, call the CRM toll-free number for your state."),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Karnataka" })).toBeInTheDocument();
    expect(screen.getByText("CRM Helpline")).toBeInTheDocument();
    expect(screen.getByText("Mon-Sat, 9 AM - 6 PM")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Call Karnataka CRM Helpline 1800-425-1234" }),
    ).toHaveAttribute("href", "tel:18004251234");
  });

  it("copies the number on desktop", async () => {
    const user = await openPopup();
    // userEvent.setup() installs its own clipboard, so spy on it after setup.
    const writeText = vi.spyOn(navigator.clipboard, "writeText");

    await user.click(screen.getByRole("button", { name: "Copy 1800-425-1234" }));

    expect(writeText).toHaveBeenCalledWith("18004251234");
    expect(await screen.findByText("Copied")).toBeInTheDocument();
  });

  it("hides the Copy button on mobile", async () => {
    isMobile = true;
    await openPopup();

    expect(screen.queryByRole("button", { name: /^Copy/ })).not.toBeInTheDocument();
  });

  it("shows a loading message while fetching", async () => {
    hookResult = { data: undefined, isLoading: true, isError: false, refetch };
    await openPopup();

    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("offers Retry when loading failed", async () => {
    hookResult = { data: undefined, isLoading: false, isError: true, refetch };
    const user = await openPopup();

    expect(
      screen.getByText("Toll-free numbers are not available right now. Please try again later."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("shows the not-available message without Retry when there are no numbers", async () => {
    hookResult = { data: [], isLoading: false, isError: false, refetch };
    await openPopup();

    expect(
      screen.getByText("Toll-free numbers are not available right now. Please try again later."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });

  it("filters states by name or code once there are more than six", async () => {
    hookResult = {
      data: ["Assam", "Bihar", "Goa", "Karnataka", "Kerala", "Punjab", "Sikkim"].map((name, i) =>
        state(name, `1800000000${i}`),
      ),
      isLoading: false,
      isError: false,
      refetch,
    };
    const user = await openPopup();

    await user.type(screen.getByRole("searchbox", { name: "Search state" }), "ker");
    expect(screen.getByRole("heading", { name: "Kerala" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Karnataka" })).not.toBeInTheDocument();

    await user.clear(screen.getByRole("searchbox", { name: "Search state" }));
    await user.type(screen.getByRole("searchbox", { name: "Search state" }), "zzz");
    expect(screen.getByText("No state matches your search.")).toBeInTheDocument();
  });

  it("has no search box for six states or fewer", async () => {
    await openPopup();

    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });

  it("closes on Escape and returns focus to the link", async () => {
    const user = await openPopup();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Call toll-free" })).toHaveFocus();
  });
});
