import { setLocale, translateOr, useLanguages, useLocaleStore, useTranslate } from "@/shared";
import { useState } from "react";
import { cn } from "../lib/utils";
import { ChevronDownIcon, LanguagesIcon, Loader2Icon } from "./icons";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { toast } from "sonner";

interface LanguageSwitcherProps {
  compact?: boolean;
  /** Icon-only split button from the login design: language icon, divider, chevron (36px high). */
  split?: boolean;
  /**
   * Split button size. "md" (default): the login design, 36px high with 20px icons.
   * "sm": the top bar design, 32px high, 25px halves, 16px icons, 18px divider, 6px corners.
   */
  size?: "md" | "sm";
}

export function LanguageSwitcher({
  compact = false,
  split = false,
  size = "md",
}: LanguageSwitcherProps = {}) {
  const small = size === "sm";
  const currentLocale = useLocaleStore((state) => state.locale);
  const languages = useLanguages();
  const [isSwitching, setIsSwitching] = useState(false);
  const { t } = useTranslate();

  const current =
    languages.find((language) => language.code === currentLocale) ?? languages[0];

  const handleSelect = async (code: string) => {
    if (code === currentLocale || isSwitching) {
      return;
    }

    setIsSwitching(true);
    try {
      await setLocale(code);
    } catch (error) {
      toast.error(translateOr(t, "CORE_LANGUAGE_SWITCH_FAILURE_TOAST", "Failed to change language"), {
        description: error instanceof Error
          ? error.message
          : translateOr(t, "CORE_LANGUAGE_SWITCH_ERROR_GENERIC", "Please try again."),
      });
    } finally {
      setIsSwitching(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {compact ? (
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={isSwitching}
            aria-label={current?.nativeLabel ?? translateOr(t, "CORE_LANGUAGE_FALLBACK", "Language")}
            className="text-current hover:bg-white/10 hover:text-current"
          >
            <LanguagesIcon className="size-5" />
          </Button>
        ) : split ? (
          // Figma "Icon Only / Secondary Split": two 36px halves (icon | chevron) with a divider.
          // Enabled: primary-500 stroke and icon, neutral-400 divider and chevron.
          // Hover / pressed: the stroke goes primary-700 / -800, the icon primary-400 / -700, and the
          // chevron half fills primary-400 / -700 with a white chevron; the divider becomes the stroke.
          // Open (menu showing): stays in the pressed look; Radix sets data-state="open" on the trigger.
          // Processing (while switching): enabled colours with a spinner instead of the icon.
          <Button
            variant="outline"
            size="sm"
            disabled={isSwitching}
            aria-busy={isSwitching}
            aria-label={current?.nativeLabel ?? translateOr(t, "CORE_LANGUAGE_FALLBACK", "Language")}
            className={cn(
              "group gap-0 overflow-hidden p-0 has-[>svg]:px-0",
              small ? "h-8 rounded-md" : "h-9 rounded-lg",
              "hover:bg-neutral-25 hover:text-primary-400 active:bg-neutral-25 active:text-primary-700",
              "data-[state=open]:border-primary-800 data-[state=open]:text-primary-700",
              isSwitching && "disabled:border-brand-primary disabled:text-brand-primary",
            )}
          >
            <span className={cn("flex items-center justify-center", small ? "h-8 w-[25px]" : "size-9")}>
              {isSwitching ? (
                <Loader2Icon className={cn("animate-spin", small ? "size-4" : "size-5")} aria-hidden="true" />
              ) : (
                <LanguagesIcon className={small ? "size-4" : "size-5"} aria-hidden="true" />
              )}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "w-px bg-neutral-400",
                small ? "h-[18px]" : "h-5",
                "group-hover:h-full group-hover:bg-primary-700 group-active:h-full group-active:bg-primary-800 group-data-[state=open]:h-full group-data-[state=open]:bg-primary-800",
              )}
            />
            <span
              className={cn(
                "flex items-center justify-center",
                small ? "h-8 w-[25px]" : "size-9",
                "text-neutral-400 group-hover:bg-primary-400 group-hover:text-neutral-25 group-active:bg-primary-700 group-active:text-neutral-25 group-data-[state=open]:bg-primary-700 group-data-[state=open]:text-neutral-25",
              )}
            >
              <ChevronDownIcon className={small ? "size-4" : "size-5"} aria-hidden="true" />
            </span>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled={isSwitching} className="gap-1">
            <LanguagesIcon className="size-4 opacity-60" />
            <span className="hidden lg:inline">{current?.nativeLabel ?? translateOr(t, "CORE_LANGUAGE_FALLBACK", "Language")}</span>
            <ChevronDownIcon className="size-4 opacity-60" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {languages.map((language) => (
          <DropdownMenuItem
            key={language.code}
            className="cursor-pointer"
            onClick={() => void handleSelect(language.code)}
          >
            {language.nativeLabel}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
