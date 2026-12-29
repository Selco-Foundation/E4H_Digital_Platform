import { translateOr, useTranslate } from "@/shared";
import { ClipboardListIcon, InfoItem } from "@/ui";
import type { AssessmentAnswer, AssessmentSection } from "../../utils/assessment";
import { CollapsibleCard } from "../CollapsibleCard";

/** The answers of one assessment, page by page; nothing when there are none. */
export function AssessmentAnswers({ title, sections }: { title: string; sections: AssessmentSection[] }) {
  const { t } = useTranslate();
  const answerText = ({ values, isOption }: AssessmentAnswer) =>
    values.map((value) => (isOption ? translateOr(t, value, value) : value)).join(", ");

  if (!sections.length) {
    return null;
  }
  return (
    <CollapsibleCard icon={ClipboardListIcon} title={title} defaultOpen>
      <div className="space-y-6">
        {sections.map((section) => (
          <section key={section.key}>
            <h3 className="mb-3 text-body-10 text-primary-600">{translateOr(t, section.label, section.label)}</h3>
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {section.answers.map((answer) => (
                <InfoItem
                  key={answer.label}
                  label={translateOr(t, answer.label, answer.label)}
                  value={answerText(answer)}
                />
              ))}
            </dl>
          </section>
        ))}
      </div>
    </CollapsibleCard>
  );
}
