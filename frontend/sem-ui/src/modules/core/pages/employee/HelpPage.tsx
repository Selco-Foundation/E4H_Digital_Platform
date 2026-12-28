import { employeeHomePath, translateOr, useTranslate } from "@/shared";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  CircleHelpIcon,
  type IconComponent,
  PhoneIcon,
  TopBar,
} from "@/ui";
import type { ReactNode } from "react";
import { WalkthroughVideoLibrary } from "../../components/WalkthroughVideoLibrary";
import { useHelpFaqs } from "../../hooks/use-help-faqs";
import { useTollFreeContacts } from "../../hooks/use-toll-free-contacts";

export function HelpPage() {
  const { t } = useTranslate();
  const title = translateOr(t, "CORE_HELP_SECTION", "Help Section");

  return (
    <div className="space-y-6">
      <TopBar
        title={title}
        breadcrumbs={[
          {
            label: translateOr(t, "CORE_COMMON_HOME", "Home"),
            to: employeeHomePath(),
          },
          { label: title },
        ]}
      />

      <HelpSectionCard
        icon={PhoneIcon}
        title={translateOr(t, "CORE_HELP_TOLL_FREE_HEADER", "CRM Toll-free Number")}
        description={translateOr(
          t,
          "CORE_HELP_TOLL_FREE_SUBTEXT",
          "Call our support team for assistance with your solar service requests.",
        )}
      >
        <TollFreeNumbers />
      </HelpSectionCard>

      <WalkthroughVideoLibrary />

      <HelpSectionCard
        icon={CircleHelpIcon}
        // The design sets this one title at 14px; the other two cards use 16px.
        titleClassName="text-body-11"
        title={translateOr(t, "CORE_HELP_FAQS_HEADER", "FAQs")}
        description={translateOr(
          t,
          "CORE_HELP_FAQS_SUBTEXT",
          "Quick answers about raising tickets, tracking status, and follow-up support.",
        )}
      >
        <Faqs />
      </HelpSectionCard>
    </div>
  );
}

/**
 * A Help page card, laid out like the Walkthrough Video Library card beside it (the design gives
 * all three the same frame): 16px sides, 24px top and bottom, an 8px gap to the 40px icon badge,
 * and 16px between the header and the content.
 */
function HelpSectionCard({
  icon: Icon,
  title,
  description,
  titleClassName = "text-body-8",
  children,
}: {
  icon: IconComponent;
  title: string;
  description: string;
  titleClassName?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-[12px] bg-card px-4 py-6 shadow-default">
      <div className="flex items-center gap-2">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-primary-100 bg-primary-50 text-primary-600">
          <Icon strokeWidth={1.5} aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className={`${titleClassName} text-foreground`}>{title}</h2>
          <p className="text-body-9 text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function EmptyLine({ text }: { text: string }) {
  return <p className="text-sm leading-[21px] text-muted-foreground">{text}</p>;
}

function TollFreeNumbers() {
  const { t } = useTranslate();
  const { states, isLoading, isError, refetch } = useTollFreeContacts();

  if (isLoading) {
    return <EmptyLine text={translateOr(t, "CORE_COMMON_LOADING", "Loading...")} />;
  }

  if (isError || states.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3">
        <EmptyLine
          text={translateOr(
            t,
            "CORE_LOGIN_TOLL_FREE_NOT_AVAILABLE",
            "Toll-free numbers are not available right now. Please try again later.",
          )}
        />
        {isError ? (
          <Button variant="outline" size="sm" onClick={refetch}>
            {translateOr(t, "CORE_COMMON_RETRY", "Retry")}
          </Button>
        ) : null}
      </div>
    );
  }

  const numberLabel = translateOr(t, "CORE_HELP_TOLL_FREE_NUMBER", "Toll-free Number");

  return (
    <ul className="flex flex-col gap-3">
      {states.flatMap((state) =>
        state.contacts.map((contact) => (
          <li
            key={`${state.stateCode || state.stateName}-${contact.dial}`}
            className="rounded-lg border border-primary-200 bg-info px-4 py-4"
          >
            {states.length > 1 ? (
              <p className="text-body-11 text-foreground">{state.stateName || state.stateCode}</p>
            ) : null}
            <p className="text-body-7 text-foreground">
              {contact.label || numberLabel}:{" "}
              <a
                href={`tel:${contact.dial}`}
                className="text-primary-600 underline-offset-4 hover:underline focus-visible:underline"
              >
                {contact.display}
              </a>
            </p>
            {contact.availability ? (
              <p className="text-body-12 text-muted-foreground">{contact.availability}</p>
            ) : null}
          </li>
        )),
      )}
    </ul>
  );
}

function Faqs() {
  const { t } = useTranslate();
  const { data: faqs = [], isLoading } = useHelpFaqs();

  if (isLoading) {
    return <EmptyLine text={translateOr(t, "CORE_COMMON_LOADING", "Loading...")} />;
  }

  if (faqs.length === 0) {
    return (
      <EmptyLine
        text={translateOr(t, "CORE_HELP_FAQS_EMPTY", "No FAQs are available right now.")}
      />
    );
  }

  return (
    <Accordion type="single" collapsible className="flex flex-col gap-3">
      {faqs.map((faq, index) => (
        <AccordionItem
          key={`${faq.question}-${index}`}
          value={`faq-${index}`}
          className="rounded-lg border border-border bg-neutral-50 px-4 last:border-b"
        >
          {/* Design: 16px question, 20px Primary_600 chevron, 16px padding, 8px to the answer. */}
          <AccordionTrigger className="items-center py-4 text-body-7 text-foreground hover:no-underline data-[state=open]:pb-2 [&>svg]:size-5 [&>svg]:translate-y-0 [&>svg]:text-primary-600">
            {t(faq.question)}
          </AccordionTrigger>
          <AccordionContent className="pb-4 text-body-9 text-muted-foreground">
            {t(faq.answer)}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
