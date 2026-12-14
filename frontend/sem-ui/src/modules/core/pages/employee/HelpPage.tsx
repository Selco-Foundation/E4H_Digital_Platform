import { employeeHomePath, translateOr, useTranslate } from "@/shared";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  CircleHelpIcon,
  FormSectionCard,
  PhoneIcon,
  TopBar,
} from "@/ui";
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
            label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"),
            to: employeeHomePath(),
          },
          { label: title },
        ]}
      />

      <FormSectionCard
        icon={PhoneIcon}
        title={translateOr(t, "CORE_HELP_TOLL_FREE_HEADER", "CRM Toll-free Number")}
        description={translateOr(
          t,
          "CORE_HELP_TOLL_FREE_SUBTEXT",
          "Call our support team for assistance with your solar service requests.",
        )}
      >
        <TollFreeNumbers />
      </FormSectionCard>

      <WalkthroughVideoLibrary />

      <FormSectionCard
        icon={CircleHelpIcon}
        title={translateOr(t, "CORE_HELP_FAQS_HEADER", "FAQs")}
        description={translateOr(
          t,
          "CORE_HELP_FAQS_SUBTEXT",
          "Quick answers about raising tickets, tracking status, and follow-up support.",
        )}
      >
        <Faqs />
      </FormSectionCard>
    </div>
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
            className="rounded-lg border border-primary-100 bg-info px-4 py-3"
          >
            {states.length > 1 ? (
              <p className="text-body-11 text-foreground">{state.stateName || state.stateCode}</p>
            ) : null}
            <p className="text-sm leading-[21px] font-medium text-foreground">
              {contact.label || numberLabel}:{" "}
              <a
                href={`tel:${contact.dial}`}
                className="text-primary underline-offset-4 hover:underline focus-visible:underline"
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
          <AccordionTrigger className="py-3 text-sm leading-[21px] font-medium text-foreground hover:no-underline">
            {t(faq.question)}
          </AccordionTrigger>
          <AccordionContent className="pb-3 text-xs leading-[18px] text-muted-foreground">
            {t(faq.answer)}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
