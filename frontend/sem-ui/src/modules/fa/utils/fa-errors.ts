import { extractApiErrorMessage } from "@/shared";
import type { IdentifierField } from "./facility-form";

interface ApiError {
  code?: string;
  message?: string;
}

function apiErrors(error: unknown): ApiError[] {
  const errors = (error as { response?: { data?: { Errors?: unknown } } })?.response?.data?.Errors;
  return Array.isArray(errors) ? (errors as ApiError[]) : [];
}

/** Every reason the API gave for a failed save: one request can fail for several. */
export function apiErrorText(error: unknown): string | undefined {
  const messages = apiErrors(error).flatMap((entry) => entry?.message || []);
  return messages.join(" ") || extractApiErrorMessage(error);
}

/** How facility-service names each identifier in its messages. */
const API_LABELS: Record<IdentifierField, string> = {
  hfrId: "HFR ID",
  ninId: "NIN ID",
  pocUsername: "PoC Username",
};

/**
 * The fields holding an identifier another facility already uses. The API lists each clash as
 * "<field> '<value>' of facility ...", joined with ";".
 */
export function duplicateIdentifiers(error: unknown): IdentifierField[] {
  const clashes = apiErrors(error)
    .filter((entry) => entry?.code === "FACILITY_DUPLICATE_IDENTIFIER")
    .flatMap((entry) => (entry.message ?? "").split(";").map((part) => part.trim()));
  return (Object.keys(API_LABELS) as IdentifierField[]).filter((field) =>
    clashes.some((clash) => clash.startsWith(`${API_LABELS[field]} '`)),
  );
}

/** The reason in a failed file request, whose error body arrives as a Blob too. */
export async function blobErrorText(error: unknown): Promise<string | undefined> {
  const response = (error as { response?: { data?: unknown } })?.response;
  if (!(response?.data instanceof Blob)) {
    return extractApiErrorMessage(error);
  }
  try {
    return extractApiErrorMessage({ response: { data: JSON.parse(await response.data.text()) as unknown } });
  } catch {
    return undefined;
  }
}
