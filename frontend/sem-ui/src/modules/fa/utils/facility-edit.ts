import { identifierFields, HEALTH, type FacilityFormValues, type IdentifierField } from "./facility-form";

export interface FacilityChange {
  field: IdentifierField | "district" | "block";
  from: string;
  to: string;
}

export interface FacilityEdit {
  /** The changes to confirm before saving; none when the edit can be saved straight away. */
  changes: FacilityChange[];
  /** Set when the point of contact will sign in with something else (`to` is "" when with nothing). */
  loginChange: { from: string; to: string } | null;
  /** The new block when the facility moves. Only the block is sent; it implies the district. */
  newBlock: string | null;
}

/** The username the API gives a facility's point of contact: the PoC username, or for HEALTH the HFR ID, else the NIN. */
function pocLogin(values: FacilityFormValues): string {
  return values.category && values.category !== HEALTH
    ? values.pocUsername.trim()
    : values.hfrId.trim() || values.ninId.trim();
}

/** What an edit changes that reaches beyond the form: the identifiers and the facility's block. */
export function facilityEdit(before: FacilityFormValues, after: FacilityFormValues): FacilityEdit {
  const changes: FacilityChange[] = identifierFields(after.category)
    .map((field) => ({ field, from: before[field].trim(), to: after[field].trim() }))
    .filter(({ from, to }) => from !== to);

  const isMoving = Boolean(after.block) && after.block !== before.block;
  if (isMoving) {
    if (after.district && after.district !== before.district) {
      changes.push({ field: "district", from: before.district, to: after.district });
    }
    changes.push({ field: "block", from: before.block, to: after.block });
  }

  const login = { from: pocLogin(before), to: pocLogin(after) };
  return {
    changes,
    loginChange: login.from === login.to ? null : login,
    newBlock: isMoving ? after.block : null,
  };
}
