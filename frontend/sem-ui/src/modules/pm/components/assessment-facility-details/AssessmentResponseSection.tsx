import { translateOr, useTranslate } from "@/shared";
import { LabeledValueGroup, ReviewSectionCard } from "@/ui";
import type { AssessmentResponseField, AssessmentResponseSection as Section } from "../../types/assessment-facility-details";

interface AssessmentResponseSectionProps {
  id: string;
  title: string;
  /** The answered pages of one submitted form. */
  sections: Section[];
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}

/** One assessment's answers: a card that opens to a box per answered page of its form. */
export function AssessmentResponseSection({ id, title, sections, expanded, onExpandedChange }: AssessmentResponseSectionProps) {
  const { t } = useTranslate();

  // Labels and option names come from the form schema and may be translation keys; a typed answer,
  // number or date is shown as given.
  const valueText = (field: AssessmentResponseField) => {
    const values = Array.isArray(field.value) ? field.value : [field.value];
    return values.map((value) => (field.translateValue ? translateOr(t, value, value) : value)).join(", ");
  };

  return (
    <ReviewSectionCard id={id} title={title} expanded={expanded} onExpandedChange={onExpandedChange}>
      <div className="space-y-4">
        {sections.map((section) => (
          <LabeledValueGroup
            key={section.key}
            title={translateOr(t, section.label, section.label)}
            items={section.fields.map((field) => ({
              label: translateOr(t, field.label, field.label),
              value: valueText(field),
            }))}
          />
        ))}
      </div>
    </ReviewSectionCard>
  );
}
