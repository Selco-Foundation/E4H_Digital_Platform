import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mutate = vi.fn();
let isPending = false;

vi.mock("../hooks/use-profile-photo-upload", () => ({
  PROFILE_PHOTO_UPLOAD_EMPTY: "FILE_UPLOAD_FAILED",
  useProfilePhotoUpload: () => ({ mutate, isPending }),
}));

vi.mock("@/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/ui")>();
  return {
    ...actual,
    toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
  };
});

import { toast } from "@/ui";
import { ProfilePhotoField } from "./ProfilePhotoField";

const onUploaded = vi.fn();
const onDelete = vi.fn();

function renderField(imageUrl?: string) {
  return render(
    <ProfilePhotoField
      imageUrl={imageUrl}
      onUploaded={onUploaded}
      onDelete={onDelete}
    />,
  );
}

function pickFile(file: File) {
  fireEvent.change(screen.getByTestId("profile-photo-input"), { target: { files: [file] } });
}

beforeEach(() => {
  mutate.mockReset();
  onUploaded.mockReset();
  onDelete.mockReset();
  vi.mocked(toast.error).mockReset();
  isPending = false;
});

describe("ProfilePhotoField", () => {
  it("disables Delete when there is no photo", () => {
    renderField();

    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Update" })).toBeEnabled();
  });

  it("calls onDelete when Delete is pressed on an existing photo", async () => {
    const user = userEvent.setup();
    renderField("https://fs/me.png");

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(onDelete).toHaveBeenCalledOnce();
  });

  it("uploads a valid image and reports the new fileStoreId", () => {
    mutate.mockImplementation((_vars, options) => options.onSuccess("fs-1"));
    renderField();
    const file = new File(["x"], "me.png", { type: "image/png" });

    pickFile(file);

    expect(mutate).toHaveBeenCalledWith(file, expect.any(Object));
    expect(onUploaded).toHaveBeenCalledWith("fs-1", file);
  });

  it("limits the picker to images, like micro-ui", () => {
    renderField();

    expect(screen.getByTestId("profile-photo-input")).toHaveAttribute(
      "accept",
      "image/*, .png, .jpeg, .jpg",
    );
  });

  it("rejects an image of 1 MB or more with a toast and an inline error, without uploading", () => {
    renderField();
    const big = new File(["x"], "big.png", { type: "image/png" });
    Object.defineProperty(big, "size", { value: 1_000_000 });

    pickFile(big);

    expect(toast.error).toHaveBeenCalledWith("Image must be smaller than 1 MB");
    expect(screen.getByText("Image must be smaller than 1 MB")).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("shows the file-upload error as a toast and inline when the upload returns no file", () => {
    mutate.mockImplementation((_vars, options) => options.onError(new Error("FILE_UPLOAD_FAILED")));
    renderField();

    pickFile(new File(["x"], "me.png", { type: "image/png" }));

    expect(toast.error).toHaveBeenCalledWith("Could not upload the photo");
    expect(screen.getByText("Could not upload the photo")).toBeInTheDocument();
    expect(onUploaded).not.toHaveBeenCalled();
  });

  it("shows the invalid-file toast when the upload request throws", () => {
    mutate.mockImplementation((_vars, options) => options.onError(new Error("Network Error")));
    renderField();

    pickFile(new File(["x"], "me.png", { type: "image/png" }));

    expect(toast.error).toHaveBeenCalledWith("Invalid file input");
    expect(onUploaded).not.toHaveBeenCalled();
  });

  it("shows an uploading label and disables both buttons while uploading", () => {
    isPending = true;
    renderField("https://fs/me.png");

    expect(screen.getByRole("button", { name: "Uploading..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
  });
});
