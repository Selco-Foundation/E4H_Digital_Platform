import { translateOr, useTranslate, type BoundaryHierarchy } from "@/shared";
import { FormSectionCard, MapPinIcon, MultiSelect, SearchableSelect, SelectedGroup } from "@/ui";
import { useMemo } from "react";
import type { GeographyForm, ProjectGeographyDetails } from "../../types/project";
import { boundaryLabel } from "../../utils/project-labels";
import { boundaryParents, pruneGeography } from "../../utils/project-wizard";
import { STEP_TITLE_CLASS } from "./step-styles";

interface GeographyDetailsStepProps {
  value: GeographyForm;
  onChange: (value: GeographyForm) => void;
  /** The places on offer: the user's jurisdictions. */
  hierarchy: BoundaryHierarchy | undefined;
  loading?: boolean;
  /** What the project already stores; its places stay listed even outside `hierarchy`. */
  saved?: ProjectGeographyDetails;
  /** Fixed once the project is saved. */
  lockState?: boolean;
  /** Districts and blocks that can't be removed: a scheduled project already covers them. */
  locked: ReadonlySet<string>;
}

interface GeographyFieldsProps extends GeographyDetailsStepProps {
  /** Field labels, when the place picked is not a project's (a field plan's). */
  labels?: { state: string; districts: string; blocks: string };
  /** Why a locked place can't be removed, shown on hover. */
  lockReason?: string;
}

interface Option {
  code: string;
  name: string;
}

/** Step 2: the one state the project is in, and its districts and blocks. */
export function GeographyDetailsStep(props: Readonly<GeographyDetailsStepProps>) {
  const { t } = useTranslate();

  return (
    <FormSectionCard
      icon={MapPinIcon}
      titleClassName={STEP_TITLE_CLASS}
      title={translateOr(t, "PM_CREATE_PROJECT_HEAD_GEOGRAPHY_DETAILS", "Geography Details")}
      description={translateOr(
        t,
        "PM_CREATE_PROJECT_HEAD_GEOGRAPHY_DETAILS_DESC",
        "Select the state, districts and blocks this project covers",
      )}
    >
      <GeographyFields {...props} />
    </FormSectionCard>
  );
}

/** The state, district and block selects beside a panel listing what is picked. */
export function GeographyFields({
  value,
  onChange,
  hierarchy,
  loading = false,
  saved,
  lockState = false,
  locked,
  labels,
  lockReason,
}: Readonly<GeographyFieldsProps>) {
  const { t } = useTranslate();
  const parents = useMemo(() => boundaryParents(hierarchy, saved), [hierarchy, saved]);

  const options = useMemo(() => {
    const toOptions = (codes: string[]): Option[] =>
      [...new Set(codes)].map((code) => ({ code, name: boundaryLabel(t, code) }));
    const districtSet = new Set(value.districtCodes);
    const savedDistricts = (saved?.districts ?? []).map((district) => district.code);
    const savedBlocks = (saved?.blocks ?? []).map((block) => block.code);
    return {
      states: toOptions([
        ...(hierarchy?.states ?? []).map((node) => node.code),
        ...(saved?.state?.code ? [saved.state.code] : []),
      ]),
      districts: toOptions(
        [...(hierarchy?.districts ?? []).map((node) => node.code), ...savedDistricts].filter(
          (code) => parents.get(code) === value.stateCode,
        ),
      ),
      blocks: toOptions(
        [...(hierarchy?.blocks ?? []).map((node) => node.code), ...savedBlocks].filter((code) =>
          districtSet.has(parents.get(code) ?? ""),
        ),
      ),
    };
  }, [hierarchy, saved, parents, value.stateCode, value.districtCodes, t]);

  const lockText = lockReason ?? translateOr(t, "ES_PM_GEOGRAPHY_LOCKED", "Already part of the project");
  const lockedMap = useMemo(() => new Map([...locked].map((code) => [code, lockText])), [locked, lockText]);

  function change(next: GeographyForm) {
    onChange(pruneGeography(next, parents));
  }

  // A removed district takes its blocks with it, but never one the project already covers.
  function keepLocked(codes: string[], current: string[]) {
    return [...new Set([...codes, ...current.filter((code) => locked.has(code))])];
  }

  const selectedItems = (codes: string[]): Option[] =>
    codes.map((code) => ({ code, name: boundaryLabel(t, code) })).sort((a, b) => a.name.localeCompare(b.name));

  const stateLabel = labels?.state ?? translateOr(t, "PM_CREATE_PROJECT_LABEL_STATE", "State");
  const districtsLabel = labels?.districts ?? translateOr(t, "PM_CREATE_PROJECT_LABEL_DISTRICTS", "District(s)");
  const blocksLabel = labels?.blocks ?? translateOr(t, "PM_CREATE_PROJECT_LABEL_BLOCKS", "Block(s)");

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <div className="space-y-4">
        <SearchableSelect
          label={stateLabel}
          required
          value={value.stateCode}
          options={options.states}
          disabled={lockState || loading}
          onChange={(option) => change({ ...value, stateCode: option?.code ?? "" })}
        />
        <MultiSelect
          label={districtsLabel}
          required
          options={options.districts}
          selected={value.districtCodes}
          loading={loading}
          disabled={!value.stateCode}
          locked={lockedMap}
          selectAllLabel={translateOr(t, "PM_ACTION_SELECT_ALL_DISTRICTS", "Select All Districts")}
          onChange={(codes) => change({ ...value, districtCodes: keepLocked(codes, value.districtCodes) })}
          hideChips
        />
        <MultiSelect
          label={blocksLabel}
          required
          options={options.blocks}
          selected={value.blockCodes}
          loading={loading}
          disabled={value.districtCodes.length === 0}
          locked={lockedMap}
          selectAllLabel={translateOr(t, "PM_ACTION_SELECT_ALL_BLOCKS", "Select All Blocks")}
          onChange={(codes) => change({ ...value, blockCodes: keepLocked(codes, value.blockCodes) })}
          hideChips
        />
      </div>

      <div className="rounded-lg border border-border bg-neutral-50 p-4">
        <p className="mb-3 text-sm font-semibold text-foreground">
          {translateOr(t, "ES_PM_SELECTED_SUMMARY", "Selected")}
        </p>
        <div className="max-h-[220px] space-y-4 overflow-y-auto pr-1">
          <SelectedGroup
            title={stateLabel}
            emptyLabel={translateOr(t, "ES_PM_NO_STATE_SELECTED", "No state selected")}
            items={selectedItems(value.stateCode ? [value.stateCode] : [])}
            onRemove={lockState ? undefined : () => change({ ...value, stateCode: "" })}
          />
          <SelectedGroup
            title={`${districtsLabel} (${value.districtCodes.length})`}
            emptyLabel={translateOr(t, "ES_PM_NO_DISTRICTS_SELECTED", "No district selected")}
            items={selectedItems(value.districtCodes)}
            locked={lockedMap}
            onRemove={(code) =>
              change({ ...value, districtCodes: value.districtCodes.filter((existing) => existing !== code) })
            }
          />
          <SelectedGroup
            title={`${blocksLabel} (${value.blockCodes.length})`}
            emptyLabel={translateOr(t, "ES_PM_NO_BLOCKS_SELECTED", "No block selected")}
            items={selectedItems(value.blockCodes)}
            locked={lockedMap}
            onRemove={(code) =>
              change({ ...value, blockCodes: value.blockCodes.filter((existing) => existing !== code) })
            }
          />
        </div>
      </div>
    </div>
  );
}
