import type { ReactNode } from "react";
import { Skeleton } from "./ui/skeleton";

/** The card shown in place of a table or page that has nothing to show. */
export function MessageCard({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-neutral-25 px-6 py-16 text-center text-body-9 text-neutral-500 shadow-default">
      {children}
    </div>
  );
}

/** The card shown while a table or page loads. */
export function LoadingCard() {
  return (
    <div className="rounded-xl border border-neutral-200 bg-neutral-25 p-4 shadow-default">
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
