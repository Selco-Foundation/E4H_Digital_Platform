/**
 * The app's icon set (style guide "04. Icons"): every icon used in sem-ui is
 * registered here once, and screens use only these instances. Import them from
 * `@/ui` (or `./icons` inside `src/ui/components`), never from `lucide-react`.
 *
 * Defaults, per the guide:
 *  - Library: lucide (shadcn's icon set).
 *  - Size: 20px. Override with a `size-*` class (16/20/24px = `size-4`/`size-5`/`size-6`)
 *    or the `size` prop. CSS classes win over the default.
 *  - Color: `currentColor`, so an icon takes its parent's text color. Body text is
 *    Neutral_950 (`text-foreground`), so that is the default. Set `text-*` on the icon
 *    or its parent to change it.
 *
 * To add an icon: import it from lucide-react below (aliased `Lucide<Name>`), and
 * export `<Name>Icon = defineIcon(Lucide<Name>, "<Name>Icon")` in alphabetical order.
 *
 * Exception: shadcn/reui CLI output in `components/ui/` and `components/reui/` keeps
 * importing lucide directly, so those folders stay regenerable.
 */
import {
  ArrowLeft as LucideArrowLeft,
  ArrowRight as LucideArrowRight,
  Ban as LucideBan,
  Calendar as LucideCalendar,
  Camera as LucideCamera,
  CheckCircle2 as LucideCheckCircle2,
  ChevronDown as LucideChevronDown,
  ChevronLeft as LucideChevronLeft,
  ChevronRight as LucideChevronRight,
  CircleCheckBig as LucideCircleCheckBig,
  CircleHelp as LucideCircleHelp,
  CirclePlay as LucideCirclePlay,
  ClipboardList as LucideClipboardList,
  Clock as LucideClock,
  Download as LucideDownload,
  Eye as LucideEye,
  EyeOff as LucideEyeOff,
  Factory as LucideFactory,
  File as LucideFile,
  FileSpreadsheet as LucideFileSpreadsheet,
  FileText as LucideFileText,
  Files as LucideFiles,
  Filter as LucideFilter,
  History as LucideHistory,
  Home as LucideHome,
  Image as LucideImage,
  Inbox as LucideInbox,
  Info as LucideInfo,
  Languages as LucideLanguages,
  Loader2 as LucideLoader2,
  Lock as LucideLock,
  LogOut as LucideLogOut,
  MapPin as LucideMapPin,
  Menu as LucideMenu,
  Package as LucidePackage,
  Phone as LucidePhone,
  Play as LucidePlay,
  Plus as LucidePlus,
  Search as LucideSearch,
  Send as LucideSend,
  Trash2 as LucideTrash2,
  TriangleAlert as LucideTriangleAlert,
  Upload as LucideUpload,
  User as LucideUser,
  Video as LucideVideo,
  X as LucideX,
  createLucideIcon,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";
import { forwardRef, type SVGProps } from "react";

/** Style guide default icon size, in px. */
export const DEFAULT_ICON_SIZE = 20;

/** Any icon from this file; use for props such as `icon: IconComponent`. */
export type IconComponent = LucideIcon;
export type IconProps = Omit<LucideProps, "ref">;

function defineIcon(Glyph: LucideIcon, displayName: string): IconComponent {
  const Icon = forwardRef<SVGSVGElement, IconProps>((props, ref) => (
    <Glyph ref={ref} size={DEFAULT_ICON_SIZE} {...props} />
  ));
  Icon.displayName = displayName;
  return Icon;
}

export const ArrowLeftIcon = defineIcon(LucideArrowLeft, "ArrowLeftIcon");
export const ArrowRightIcon = defineIcon(LucideArrowRight, "ArrowRightIcon");
export const BanIcon = defineIcon(LucideBan, "BanIcon");
export const CalendarIcon = defineIcon(LucideCalendar, "CalendarIcon");
export const CameraIcon = defineIcon(LucideCamera, "CameraIcon");
export const CheckCircle2Icon = defineIcon(LucideCheckCircle2, "CheckCircle2Icon");
export const ChevronDownIcon = defineIcon(LucideChevronDown, "ChevronDownIcon");
export const ChevronLeftIcon = defineIcon(LucideChevronLeft, "ChevronLeftIcon");
export const ChevronRightIcon = defineIcon(LucideChevronRight, "ChevronRightIcon");
export const CircleCheckBigIcon = defineIcon(LucideCircleCheckBig, "CircleCheckBigIcon");
export const CircleHelpIcon = defineIcon(LucideCircleHelp, "CircleHelpIcon");
export const CirclePlayIcon = defineIcon(LucideCirclePlay, "CirclePlayIcon");
export const ClipboardListIcon = defineIcon(LucideClipboardList, "ClipboardListIcon");
export const ClockIcon = defineIcon(LucideClock, "ClockIcon");
// The style guide's bare arrow (lucide's upload arrow without the tray), turned to point down.
export const DownloadArrowIcon = defineIcon(
  createLucideIcon("download-arrow", [
    ["path", { d: "M12 21V9", key: "shaft" }],
    ["path", { d: "m7 16 5 5 5-5", key: "head" }],
  ]),
  "DownloadArrowIcon",
);
export const DownloadIcon = defineIcon(LucideDownload, "DownloadIcon");
export const EyeIcon = defineIcon(LucideEye, "EyeIcon");
export const EyeOffIcon = defineIcon(LucideEyeOff, "EyeOffIcon");
export const FactoryIcon = defineIcon(LucideFactory, "FactoryIcon");
export const FileIcon = defineIcon(LucideFile, "FileIcon");
export const FileSpreadsheetIcon = defineIcon(LucideFileSpreadsheet, "FileSpreadsheetIcon");
export const FileTextIcon = defineIcon(LucideFileText, "FileTextIcon");
export const FilesIcon = defineIcon(LucideFiles, "FilesIcon");
export const FilterIcon = defineIcon(LucideFilter, "FilterIcon");
export const HistoryIcon = defineIcon(LucideHistory, "HistoryIcon");
export const HomeIcon = defineIcon(LucideHome, "HomeIcon");
export const ImageIcon = defineIcon(LucideImage, "ImageIcon");
export const InboxIcon = defineIcon(LucideInbox, "InboxIcon");
export const InfoIcon = defineIcon(LucideInfo, "InfoIcon");
export const LanguagesIcon = defineIcon(LucideLanguages, "LanguagesIcon");
export const Loader2Icon = defineIcon(LucideLoader2, "Loader2Icon");
export const LockIcon = defineIcon(LucideLock, "LockIcon");
export const LogOutIcon = defineIcon(LucideLogOut, "LogOutIcon");
export const MapPinIcon = defineIcon(LucideMapPin, "MapPinIcon");
export const MenuIcon = defineIcon(LucideMenu, "MenuIcon");
export const PackageIcon = defineIcon(LucidePackage, "PackageIcon");
export const PhoneIcon = defineIcon(LucidePhone, "PhoneIcon");
export const PlayIcon = defineIcon(LucidePlay, "PlayIcon");
export const PlusIcon = defineIcon(LucidePlus, "PlusIcon");
export const SearchIcon = defineIcon(LucideSearch, "SearchIcon");
export const SendIcon = defineIcon(LucideSend, "SendIcon");
export const Trash2Icon = defineIcon(LucideTrash2, "Trash2Icon");
export const TriangleAlertIcon = defineIcon(LucideTriangleAlert, "TriangleAlertIcon");
export const UploadIcon = defineIcon(LucideUpload, "UploadIcon");
export const UserIcon = defineIcon(LucideUser, "UserIcon");
export const VideoIcon = defineIcon(LucideVideo, "VideoIcon");
export const XIcon = defineIcon(LucideX, "XIcon");

/*
 * Badge icons, as handed off by design (shared across platforms and apps): each is a fixed-size
 * SVG with its own tinted circle and 1.5px outline glyph, so the colours are fixed here and not
 * taken from the text colour. Render them at their own size, without an extra background or
 * border around them: the Home tile icons (48px) fill the tile's icon slot (`size-full`), and the
 * card-header icons are 40px.
 */
type BadgeIconProps = Omit<SVGProps<SVGSVGElement>, "children" | "viewBox" | "fill">;

const stroke = { strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Total: a document on a light blue circle. */
export function TotalStatIcon(props: BadgeIconProps) {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <rect width="48" height="48" rx="24" fill="#EEF6FE" />
      <path
        d="M26.9165 12.3333H16.9998C16.381 12.3333 15.7875 12.5792 15.3499 13.0168C14.9123 13.4543 14.6665 14.0478 14.6665 14.6667V33.3333C14.6665 33.9522 14.9123 34.5457 15.3499 34.9833C15.7875 35.4208 16.381 35.6667 16.9998 35.6667H30.9998C31.6187 35.6667 32.2122 35.4208 32.6498 34.9833C33.0873 34.5457 33.3332 33.9522 33.3332 33.3333V18.75L26.9165 12.3333Z"
        stroke="#02669E"
        {...stroke}
      />
      <path d="M26.3335 12.3333V19.3333H33.3335" stroke="#02669E" {...stroke} />
      <path d="M28.6668 25.1667H19.3335" stroke="#02669E" {...stroke} />
      <path d="M28.6668 29.8333H19.3335" stroke="#02669E" {...stroke} />
      <path d="M21.6668 20.5H19.3335" stroke="#02669E" {...stroke} />
    </svg>
  );
}

/** Nearing SLA: a clock on a light yellow circle. */
export function NearingSlaStatIcon(props: BadgeIconProps) {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <rect width="48" height="48" rx="24" fill="#FFFBD7" />
      <path
        d="M35.6668 24C35.6668 30.4433 30.4435 35.6667 24.0002 35.6667C17.5568 35.6667 12.3335 30.4433 12.3335 24C12.3335 17.5567 17.5568 12.3333 24.0002 12.3333C30.4435 12.3333 35.6668 17.5567 35.6668 24Z"
        stroke="#F79009"
        {...stroke}
      />
      <path d="M24 17V24L28.6667 26.3333" stroke="#F79009" {...stroke} />
    </svg>
  );
}

/** Resolved: a check in a circle on a light green circle. */
export function ResolvedStatIcon(props: BadgeIconProps) {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <rect width="48" height="48" rx="24" fill="#E7F9EB" />
      <path
        d="M35.6532 22.9265V23.9999C35.6517 26.5157 34.8371 28.9636 33.3307 30.9786C31.8244 32.9937 29.707 34.4677 27.2944 35.1811C24.8818 35.8944 22.3033 35.8087 19.9434 34.9369C17.5835 34.065 15.5686 32.4536 14.1993 30.3431C12.83 28.2326 12.1796 25.7359 12.3451 23.2256C12.5106 20.7152 13.4832 18.3256 15.1178 16.4131C16.7524 14.5006 18.9614 13.1678 21.4154 12.6134C23.8693 12.0589 26.4368 12.3126 28.7348 13.3365"
        stroke="#079455"
        {...stroke}
      />
      <path d="M35.653 14.6667L23.9863 26.345L20.4863 22.845" stroke="#079455" {...stroke} />
    </svg>
  );
}

function Badge() {
  return <circle cx="20" cy="20" r="19.5" fill="#EEF6FE" stroke="#D4E7F7" />;
}

/** User on a light blue circle (e.g. Personal Details). */
export function UserSectionIcon(props: BadgeIconProps) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true" {...props}>
      <Badge />
      <path
        d="M25.8327 27.5V25.8333C25.8327 24.9493 25.4815 24.1014 24.8564 23.4763C24.2313 22.8512 23.3834 22.5 22.4993 22.5H17.4993C16.6153 22.5 15.7674 22.8512 15.1423 23.4763C14.5172 24.1014 14.166 24.9493 14.166 25.8333V27.5"
        stroke="#02669E"
        {...stroke}
      />
      <path
        d="M23.3327 15.8333C23.3327 17.6743 21.8403 19.1667 19.9993 19.1667C18.1584 19.1667 16.666 17.6743 16.666 15.8333C16.666 13.9924 18.1584 12.5 19.9993 12.5C21.8403 12.5 23.3327 13.9924 23.3327 15.8333Z"
        stroke="#02669E"
        {...stroke}
      />
    </svg>
  );
}

/** Padlock on a light blue circle (e.g. Password). */
export function LockSectionIcon(props: BadgeIconProps) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true" {...props}>
      <Badge />
      <path
        d="M14.1667 19.167H25.8333C26.7538 19.167 27.5 19.913 27.5 20.833V26.667C27.5 27.587 26.7538 28.333 25.8333 28.333H14.1667C13.2462 28.333 12.5 27.587 12.5 26.667V20.833C12.5 19.913 13.2462 19.167 14.1667 19.167Z"
        stroke="#02669E"
        {...stroke}
      />
      <path
        d="M15.834 19.167V15.833C15.834 14.728 16.273 13.668 17.0544 12.887C17.8358 12.106 18.8956 11.667 20.0007 11.667C21.1057 11.667 22.1655 12.106 22.9469 12.887C23.7283 13.668 24.1673 14.728 24.1673 15.833V19.167"
        stroke="#02669E"
        {...stroke}
      />
    </svg>
  );
}

/** Timeline: the picked step, a ring with a dot (24px, design paths). */
export function TimelineCurrentStepIcon(props: BadgeIconProps) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <circle cx="12" cy="12" r="6" fill="#02669E" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 0a12 12 0 1 0 0 24 12 12 0 1 0 0-24Zm0 2.4a9.6 9.6 0 1 1 0 19.2 9.6 9.6 0 1 1 0-19.2Z"
        fill="#02669E"
      />
    </svg>
  );
}

/** Timeline: any other step, a tick on a light blue circle (24px, design paths). */
export function TimelineDoneStepIcon(props: BadgeIconProps) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <circle cx="12" cy="12" r="12" fill="#EEF6FE" />
      <path d="M17.3327 8L9.9993 15.333L6.666 12" stroke="#02669E" {...stroke} />
    </svg>
  );
}

/**
 * Uploaded-file tile (40px, design paths): a document outline with an orange tab showing the
 * file's extension (e.g. "PNG"). The label is the file's own data, so it is not translated.
 */
export function FileTypeIcon({ label, className }: { label: string; className?: string }) {
  return (
    <span className={`relative inline-block size-10 shrink-0 ${className ?? ""}`} aria-hidden="true">
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" className="absolute inset-0">
        <path
          d="M27 0.75H11A3.25 3.25 0 0 0 7.75 4V36A3.25 3.25 0 0 0 11 39.25H35A3.25 3.25 0 0 0 38.25 36V12a.45.45 0 0 0-.13-.32L27.32.88A.45.45 0 0 0 27 .75Z"
          stroke="#A0A0AB"
          strokeWidth="1.5"
        />
        <path d="M27 .5V8A4 4 0 0 0 31 12H38.5" stroke="#A0A0AB" strokeWidth="1.5" />
      </svg>
      <span className="absolute top-[18px] left-0 flex h-4 min-w-7 items-center justify-center rounded-[2px] bg-warning-100 px-[3px] text-[10px] leading-none font-bold text-white">
        {label}
      </span>
    </span>
  );
}
