import { useMemo } from "react";
import {
  pruneBoundarySelection,
  translateOr,
  useTranslate,
  type BoundaryHierarchy,
  type BoundaryNode,
  type BoundarySelection,
} from "@/shared";
import { MultiSelect, type MultiSelectOption } from "./multi-select";
import { SelectedGroup } from "./selected-group";

interface BoundaryMultiPickerProps {
  value: BoundarySelection;
  onChange: (value: BoundarySelection) => void;
  /** The boundaries to offer. The caller loads them, so it can limit them to the user's own area. */
  hierarchy: BoundaryHierarchy | undefined;
  isLoading?: boolean;
  disabled?: boolean;
  /** Field names, for a module with its own localization keys. */
  labels?: Partial<Record<Level, string>>;
  /** A boundary's display name. Defaults to its `BOUNDARY_<code>` localization. */
  boundaryName?: (code: string) => string;
}

type Level = keyof BoundarySelection;

/**
 * Cascading State → District → Block multi-select over `hierarchy`. Each list offers only the
 * children of what is selected above it, and deselecting a parent drops its children
 * (`pruneBoundarySelection`).
 *
 * The dropdowns show only a count; what is selected is listed in the "Selected" panel below,
 * one scrolling column per level. Chips under each dropdown made the three fields different
 * heights (so they no longer lined up) and, once a state's worth of blocks was picked, overflowed
 * into a cramped scroll box.
 */
export function BoundaryMultiPicker({
  value,
  onChange,
  hierarchy,
  isLoading = false,
  disabled = false,
  labels,
  boundaryName,
}: Readonly<BoundaryMultiPickerProps>) {
  const { t } = useTranslate();

  const options = useMemo(() => {
    const toOption = (node: BoundaryNode): MultiSelectOption => ({
      code: node.code,
      name: boundaryName?.(node.code) ?? translateOr(t, `BOUNDARY_${node.code}`, node.code),
    });
    const toOptions = (nodes: BoundaryNode[] = []) =>
      nodes.map(toOption).sort((a, b) => a.name.localeCompare(b.name));
    const states = new Set(value.states);
    const districts = new Set(value.districts);
    return {
      states: toOptions(hierarchy?.states),
      districts: toOptions(hierarchy?.districts?.filter((node) => states.has(node.parentCode))),
      blocks: toOptions(hierarchy?.blocks?.filter((node) => districts.has(node.parentCode))),
    };
  }, [hierarchy, value.states, value.districts, t, boundaryName]);

  function change(next: BoundarySelection) {
    onChange(pruneBoundarySelection(next, hierarchy));
  }

  function setLevel(level: Level, codes: string[]) {
    change({ ...value, [level]: codes });
  }

  function selectedItems(level: Level) {
    return options[level].filter((option) => value[level].includes(option.code));
  }

  // Only the state is required: leaving a level empty means "all of it"
  // (`buildBoundaryDataTree`), so district and block narrow the selection rather than complete it.
  const levels: { level: Level; label: string; empty: string; disabled: boolean; required: boolean }[] = [
    {
      level: "states",
      label: labels?.states ?? translateOr(t, "ES_PM_STATES", "State"),
      empty: translateOr(t, "ES_PM_NO_STATE_SELECTED", "No state selected"),
      disabled,
      required: true,
    },
    {
      level: "districts",
      label: labels?.districts ?? translateOr(t, "ES_PM_DISTRICTS", "District(s)"),
      empty: translateOr(t, "ES_PM_NO_DISTRICT_SELECTED", "All districts"),
      disabled: disabled || value.states.length === 0,
      required: false,
    },
    {
      level: "blocks",
      label: labels?.blocks ?? translateOr(t, "ES_PM_BLOCKS", "Block(s)"),
      empty: translateOr(t, "ES_PM_NO_BLOCK_SELECTED", "All blocks"),
      disabled: disabled || value.districts.length === 0,
      required: false,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-3">
        {levels.map(({ level, label, disabled: levelDisabled, required }) => (
          <MultiSelect
            key={level}
            label={label}
            required={required}
            options={options[level]}
            selected={value[level]}
            onChange={(codes) => setLevel(level, codes)}
            disabled={levelDisabled}
            loading={isLoading}
            hideChips
          />
        ))}
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-border bg-neutral-50 p-4">
        <p className="text-body-11 text-foreground">
          {translateOr(t, "ES_PM_SELECTED_SUMMARY", "Selected")}
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          {levels.map(({ level, label, empty }) => (
            <div key={level} className="max-h-40 overflow-y-auto pr-1">
              <SelectedGroup
                title={`${label} (${value[level].length})`}
                emptyLabel={empty}
                items={selectedItems(level)}
                onRemove={(code) => setLevel(level, value[level].filter((existing) => existing !== code))}
                disabled={disabled || isLoading}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
