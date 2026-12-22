import { Tutorial, useTourState, Help } from "@egovernments/digit-ui-react-components";
import React from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";

import { TourSteps } from "../utils/TourSteps";
import { onEnterOrSpace } from "../utils/a11y";

// Selco: tour buttons in the button maroon instead of the library's orange
const TOUR_THEME = { primaryColor: "#7A2829" };

const WorkbenchHeader = () => {
  const { tourState, setTourState } = useTourState();
  const { t } = useTranslation();
  const { pathname } = useLocation();
  // Selco: steps are keyed by the page's path after "/workbench/"
  const pageSteps = TourSteps[pathname.split("/workbench/")[1]?.split("/")[0]] || [];

  const startTour = () => {
    // leave out steps whose target is not on the screen (e.g. the results table before a search, or a hidden button)
    const isShown = (element) =>
      element && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
    const steps = pageSteps
      .filter(({ target }) => isShown(document.querySelector(target)))
      .map(({ title, content, ...rest }) => ({ ...rest, title: t(title.key, title.text), content: t(content.key, content.text) }));
    setTourState({ run: steps.length > 0, steps, tourActive: steps.length > 0 });
  };

  return (
    <React.Fragment>
      <Tutorial tutorial={tourState} updateTutorial={setTourState} theme={TOUR_THEME} />
      {/* Selco: no Help link on pages without a tour, where it did nothing */}
      <div className="wbh-header">
        {/* the library's Help is a click-only div: the wrapper makes it reachable and usable from the keyboard */}
        {pageSteps.length > 0 && (
          <span role="button" tabIndex={0} aria-label={t("Help")} className="wbh-help" onKeyDown={onEnterOrSpace(startTour)}>
            <Help startTour={startTour} />
          </span>
        )}
      </div>
    </React.Fragment>
  );
};

export default WorkbenchHeader;
