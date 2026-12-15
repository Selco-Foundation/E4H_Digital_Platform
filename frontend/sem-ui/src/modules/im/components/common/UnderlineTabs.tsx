import { Tabs, TabsList, TabsTrigger } from "@/ui";

export interface UnderlineTab<T extends string> {
  value: T;
  label: string;
}

interface UnderlineTabsProps<T extends string> {
  tabs: ReadonlyArray<UnderlineTab<T>>;
  value: T;
  onValueChange: (value: T) => void;
  ariaLabel: string;
}

/**
 * The style guide's "Primary Tab": grey labels on a grey rule, the active one blue and underlined.
 * The rule is an inset shadow and the underline sits inside the list, so nothing overflows it: an
 * overflowing list grew a scrollbar and clipped the underline.
 */
export function UnderlineTabs<T extends string>({
  tabs,
  value,
  onValueChange,
  ariaLabel,
}: UnderlineTabsProps<T>) {
  return (
    <Tabs value={value} onValueChange={(next) => onValueChange(next as T)}>
      <TabsList
        variant="line"
        aria-label={ariaLabel}
        className="h-auto max-w-full gap-0 rounded-none p-0 shadow-[inset_0_-2px_0_var(--color-neutral-200)]"
      >
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.value}
            value={tab.value}
            className="h-auto flex-none rounded-none px-4 pt-1 pb-2 text-body-10 text-neutral-400 hover:text-neutral-700 data-[state=active]:text-body-11 data-[state=active]:text-primary-500 group-data-[orientation=horizontal]/tabs:after:bottom-0 after:bg-primary-500"
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
