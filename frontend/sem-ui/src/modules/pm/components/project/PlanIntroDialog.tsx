import { translateOr, useTranslate } from "@/shared";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui";
import { ArrowRight } from "lucide-react";
import teamImage from "../../assets/intro-1.png";
import facilitiesImage from "../../assets/intro-2.png";
import reportsImage from "../../assets/intro-3.png";

/** The keys of one plan kind's intro text. */
export interface PlanIntroText {
  titleKey: string;
  title: string;
  subTitleKey: string;
  subTitle: string;
  descriptionKey: string;
  description: string;
}

interface PlanIntroDialogProps {
  intro: PlanIntroText | null;
  onClose: () => void;
  onProceed: () => void;
}

/**
 * installation-ui's "Before creating …" intro, shown before a plan's create page: what to have ready
 * (team members, the facility list) and what comes out (reports). The style guide's modal: 24px
 * corners and 20px 24px padding.
 */
export function PlanIntroDialog({ intro, onClose, onProceed }: PlanIntroDialogProps) {
  const { t } = useTranslate();

  const items = [
    {
      key: "team",
      image: teamImage,
      title: translateOr(t, "PM_TEAM_MEMBER_DETAILS", "Team member details"),
      description: translateOr(t, "PM_TEAM_MEMBER_FIELDS", "Names and contact details of the team"),
    },
    {
      key: "facilities",
      image: facilitiesImage,
      title: translateOr(t, "PM_HEALTH_FACILITIES_LIST", "List of health facilities"),
      description: translateOr(t, "PM_HEALTH_FACILITIES_DESC", "The health facilities the plan covers"),
    },
    {
      key: "reports",
      image: reportsImage,
      title: translateOr(t, "PM_SAVE_REPORTS", "Save reports"),
      description: translateOr(t, "PM_SAVE_REPORTS_DESC", "Reports are saved as the plan progresses"),
    },
  ];

  return (
    <Dialog open={intro !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gap-6 rounded-3xl px-6 py-5 sm:max-w-4xl">
        {intro ? (
          <>
            <DialogHeader className="gap-1 pr-6">
              <DialogTitle className="text-body-4 text-neutral-950">
                {translateOr(t, intro.titleKey, intro.title)}
              </DialogTitle>
              <p className="text-body-7 text-neutral-950">{translateOr(t, intro.subTitleKey, intro.subTitle)}</p>
            </DialogHeader>
            <DialogDescription className="text-body-9 text-neutral-700">
              {translateOr(t, intro.descriptionKey, intro.description)}
            </DialogDescription>
            <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {items.map((item, index) => (
                <li
                  key={item.key}
                  className={
                    index < items.length - 1
                      ? "flex items-center gap-3 lg:border-r lg:border-neutral-200 lg:pr-5"
                      : "flex items-center gap-3"
                  }
                >
                  <img src={item.image} alt="" className="w-24 shrink-0" />
                  <div className="space-y-1">
                    <p className="text-body-10 text-neutral-950">{item.title}</p>
                    <p className="text-body-12 text-neutral-500">{item.description}</p>
                  </div>
                </li>
              ))}
            </ul>
            <DialogFooter>
              <Button type="button" size="lg" onClick={onProceed}>
                {translateOr(t, "PROCEED", "Proceed")}
                <ArrowRight aria-hidden="true" />
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
