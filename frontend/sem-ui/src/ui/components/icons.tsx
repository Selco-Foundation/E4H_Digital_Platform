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
  Camera as LucideCamera,
  CheckCircle2 as LucideCheckCircle2,
  ChevronDown as LucideChevronDown,
  ChevronLeft as LucideChevronLeft,
  ChevronRight as LucideChevronRight,
  CircleHelp as LucideCircleHelp,
  ClipboardList as LucideClipboardList,
  Clock as LucideClock,
  Eye as LucideEye,
  EyeOff as LucideEyeOff,
  Factory as LucideFactory,
  File as LucideFile,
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
  Menu as LucideMenu,
  Package as LucidePackage,
  Phone as LucidePhone,
  Play as LucidePlay,
  Plus as LucidePlus,
  Search as LucideSearch,
  Send as LucideSend,
  Trash2 as LucideTrash2,
  TriangleAlert as LucideTriangleAlert,
  User as LucideUser,
  Video as LucideVideo,
  X as LucideX,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";
import { forwardRef } from "react";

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
export const CameraIcon = defineIcon(LucideCamera, "CameraIcon");
export const CheckCircle2Icon = defineIcon(LucideCheckCircle2, "CheckCircle2Icon");
export const ChevronDownIcon = defineIcon(LucideChevronDown, "ChevronDownIcon");
export const ChevronLeftIcon = defineIcon(LucideChevronLeft, "ChevronLeftIcon");
export const ChevronRightIcon = defineIcon(LucideChevronRight, "ChevronRightIcon");
export const CircleHelpIcon = defineIcon(LucideCircleHelp, "CircleHelpIcon");
export const ClipboardListIcon = defineIcon(LucideClipboardList, "ClipboardListIcon");
export const ClockIcon = defineIcon(LucideClock, "ClockIcon");
export const EyeIcon = defineIcon(LucideEye, "EyeIcon");
export const EyeOffIcon = defineIcon(LucideEyeOff, "EyeOffIcon");
export const FactoryIcon = defineIcon(LucideFactory, "FactoryIcon");
export const FileIcon = defineIcon(LucideFile, "FileIcon");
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
export const MenuIcon = defineIcon(LucideMenu, "MenuIcon");
export const PackageIcon = defineIcon(LucidePackage, "PackageIcon");
export const PhoneIcon = defineIcon(LucidePhone, "PhoneIcon");
export const PlayIcon = defineIcon(LucidePlay, "PlayIcon");
export const PlusIcon = defineIcon(LucidePlus, "PlusIcon");
export const SearchIcon = defineIcon(LucideSearch, "SearchIcon");
export const SendIcon = defineIcon(LucideSend, "SendIcon");
export const Trash2Icon = defineIcon(LucideTrash2, "Trash2Icon");
export const TriangleAlertIcon = defineIcon(LucideTriangleAlert, "TriangleAlertIcon");
export const UserIcon = defineIcon(LucideUser, "UserIcon");
export const VideoIcon = defineIcon(LucideVideo, "VideoIcon");
export const XIcon = defineIcon(LucideX, "XIcon");
