import { Badge } from "@/ui";

/** A role's name as a chip, one step darker than the tinted table rows so it shows on them. */
export function RoleBadge({ name }: { name: string }) {
  return (
    <Badge className="max-w-full bg-primary-100 text-primary-700">
      <span className="truncate" title={name}>
        {name}
      </span>
    </Badge>
  );
}
