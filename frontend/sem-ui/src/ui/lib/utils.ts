import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// globals.css's type scale (text-h1…h7, text-body-1…13, text-pretitle-*) are font sizes. Without this,
// tailwind-merge reads them as text colours, so "text-body-9 text-neutral-950" lost its size and a
// Button given "text-body-11" lost its white text.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        ...Array.from({ length: 7 }, (_, index) => `h${index + 1}`),
        ...Array.from({ length: 13 }, (_, index) => `body-${index + 1}`),
        "pretitle-lg",
        "pretitle-md",
        "pretitle-sm",
      ],
      // Style guide shadows (globals.css). Without this, "shadow-floating" was kept next to a
      // shadcn default such as "shadow-md" instead of replacing it, and CSS order picked the winner.
      shadow: ["default", "active", "floating"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
