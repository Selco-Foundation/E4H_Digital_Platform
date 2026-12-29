import type { CodeName, VendorOrganisationRecord } from "../types/facility";

const byName = (a: CodeName, b: CodeName) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

/** Organisations sorted by name. Two may share a name, so those are shown with their code: "Name (CODE)". */
export function toVendorOptions(organisations: VendorOrganisationRecord[] | undefined): CodeName[] {
  const rows = (organisations ?? []).flatMap(({ code, name }) => (code ? [{ code, name: (name ?? "").trim() }] : []));
  const uses = new Map<string, number>();
  for (const { name } of rows) {
    uses.set(name.toLowerCase(), (uses.get(name.toLowerCase()) ?? 0) + 1);
  }
  return rows
    .map(({ code, name }) => ({
      code,
      name: !name || uses.get(name.toLowerCase())! > 1 ? `${name || code} (${code})` : name,
    }))
    .sort(byName);
}

/** What can be picked for a facility: the active vendors, and those already mapped even if no longer active. */
export function withMappedVendors(vendors: CodeName[], mapped: CodeName[]): CodeName[] {
  const listed = new Set(vendors.map((vendor) => vendor.code));
  return [...vendors, ...mapped.filter((vendor) => !listed.has(vendor.code))].sort(byName);
}

export function vendorChanges(before: CodeName[], after: CodeName[]) {
  const without = (list: CodeName[], other: CodeName[]) =>
    list.filter((vendor) => !other.some((entry) => entry.code === vendor.code));
  return { added: without(after, before), removed: without(before, after) };
}
