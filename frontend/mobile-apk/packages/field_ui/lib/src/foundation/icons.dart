import 'package:flutter/widgets.dart';
import 'package:flutter_svg/flutter_svg.dart';

import 'colors.dart';
import 'dimens.dart';

/// Names of the SVGs in assets/icons (Lucide stroke set, 44px grid).
abstract final class FieldIcons {
  static const alertCircle = 'alert-circle';
  static const alert = 'alert';
  static const arrowLeft = 'arrow-left';
  static const arrowRight = 'arrow-right';
  static const arrowUpDown = 'arrow-up-down';
  static const battery = 'battery-full';
  static const bookmark = 'bookmark';
  static const calendar = 'calendar';
  static const camera = 'camera';
  static const check = 'check';
  static const chevronDown = 'chevron-down';
  static const chevronLeft = 'chevron-left';
  static const chevronRight = 'chevron-right';
  static const chevronUp = 'chevron-up';
  static const circleCheckBig = 'circle-check-big';
  static const circleCheck = 'circle-check';
  static const circleDot = 'circle-dot';
  static const circleEllipsis = 'circle-ellipsis';
  static const circlePlus = 'circle-plus';
  static const circleX = 'circle-x';
  static const clipboardList = 'clipboard-list';
  static const clock = 'clock';
  static const cog = 'cog';
  static const cogs = 'cogs';
  static const download = 'download';
  static const edit = 'edit';
  static const eye = 'eye';
  static const eyeOff = 'eye-off';
  static const fileText = 'file-text';
  static const file = 'file';
  static const filter = 'filter';
  static const hardDrive = 'hard-drive';
  static const help = 'help';
  static const home = 'home';
  static const inbox = 'inbox';
  static const info = 'info';
  static const loader = 'loader';
  static const lock = 'lock';
  static const logOut = 'log-out';
  static const mapPin = 'map-pin';
  static const menu = 'menu';
  static const minus = 'minus';
  static const phone = 'phone';
  static const playCircle = 'play-circle';
  static const plus = 'plus';
  static const scan = 'scan';
  static const search = 'search';
  static const settings = 'settings';
  static const sliders = 'sliders';
  static const stApproved = 'st-approved';
  static const stAssigned = 'st-assigned';
  static const stBookmarked = 'st-bookmarked';
  static const stCode = 'st-code';
  static const stPending = 'st-pending';
  static const stProjects = 'st-projects';
  static const stRejected = 'st-rejected';
  static const star = 'star';
  static const translate = 'translate';
  static const trash = 'trash';
  static const upload = 'upload';
  static const user = 'user';
  static const video = 'video';
  static const wrench = 'wrench';
  static const x = 'x';
  static const zap = 'zap';
}

/// A non-clickable icon. Clickable icons use FieldIconButton.
class FieldIcon extends StatelessWidget {
  const FieldIcon(
    this.name, {
    super.key,
    this.size = FieldSize.iconMd,
    this.color = FieldColors.iconDefault,
    this.semanticLabel,
  });

  final String name;
  final double size;
  final Color color;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    return SvgPicture.asset(
      'assets/icons/$name.svg',
      package: 'field_ui',
      width: size,
      height: size,
      colorFilter: ColorFilter.mode(color, BlendMode.srcIn),
      semanticsLabel: semanticLabel,
      excludeFromSemantics: semanticLabel == null,
    );
  }
}
