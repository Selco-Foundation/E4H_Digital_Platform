import { translateOr, useTranslate } from "@/shared";
import { Button } from "@/ui";
import { Link } from "@tanstack/react-router";
import { FolderPlus } from "lucide-react";
import { pmCreateProjectPath } from "../utils/paths";

/** The one "New Project" entry point, in the top bar of both Overview and My Projects. */
export function NewProjectButton() {
  const { t } = useTranslate();

  return (
    // The TopBar's small size, the same as the language switcher beside it.
    <Button asChild size="sm">
      <Link to={pmCreateProjectPath()}>
        <FolderPlus aria-hidden="true" />
        {translateOr(t, "ES_PM_NEW_PROJECT", "New Project")}
      </Link>
    </Button>
  );
}
