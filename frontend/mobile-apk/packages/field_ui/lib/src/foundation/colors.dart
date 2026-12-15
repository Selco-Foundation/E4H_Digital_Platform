import 'package:flutter/painting.dart';

/// Colour tokens. Screens use the semantic names; the numbered scales exist
/// to build new semantics.
abstract final class FieldColors {
  // Primary scale
  static const primary25 = Color(0xFFF7FBFF);
  static const primary50 = Color(0xFFEEF6FE);
  static const primary100 = Color(0xFFD4E7F7);
  static const primary200 = Color(0xFFABD0ED);
  static const primary300 = Color(0xFF7FB4DF);
  static const primary400 = Color(0xFF5099D1);
  static const primary500 = Color(0xFF047BBD);
  static const primary600 = Color(0xFF02669E);
  static const primary700 = Color(0xFF014F7C);
  static const primary800 = Color(0xFF01395B);
  static const primary900 = Color(0xFF00243C);
  static const primary950 = Color(0xFF001525);

  // Neutral scale
  static const neutral25 = Color(0xFFFFFFFF);
  static const neutral50 = Color(0xFFFAFAFA);
  static const neutral100 = Color(0xFFF4F4F5);
  static const neutral200 = Color(0xFFE4E4E7);
  static const neutral300 = Color(0xFFD1D1D6);
  static const neutral400 = Color(0xFFA0A0AB);
  static const neutral500 = Color(0xFF70707B);
  static const neutral600 = Color(0xFF51525C);
  static const neutral700 = Color(0xFF3F3F46);
  static const neutral800 = Color(0xFF26272B);
  static const neutral900 = Color(0xFF1A1A1E);
  static const neutral950 = Color(0xFF1C1C1C);

  // System
  static const success = Color(0xFF079455);
  static const successSoft = Color(0xFFE6FFF4);
  static const warning = Color(0xFFF79009);
  static const warningSoft = Color(0xFFFFF0DB);
  static const error = Color(0xFFD92D20);
  static const errorSoft = Color(0xFFFFEDED);

  // Toasts and alerts
  static const infoSurface = primary50;
  static const infoBorder = primary600;
  static const alertSurface = Color(0xFFFFF0DB);
  static const alertBorder = Color(0xFFF79009);
  static const successSurface = Color(0xFFE6FFF4);
  static const successBorder = Color(0xFF134738);
  static const successSoftBorder = Color(0xFFABEFC6); // success Notice border
  static const errorSoftBorder = Color(0xFFFECDCA); // error Notice border
  static const errorSurface = Color(0xFFFFEDED);

  // Semantic
  static const bgPage = neutral50;
  static const surface = neutral25;
  static const surfaceSubtle = neutral100;
  static const surfaceAccent = primary50;
  static const textPrimary = neutral950;
  static const textSecondary = neutral600;
  static const textTertiary = neutral500;
  static const textDisabled = neutral400;
  static const textPlaceholder = neutral500; // README: neutral-300 fails contrast
  static const textOnPrimary = neutral25;
  static const textLink = primary600;
  static const borderDefault = neutral200;
  static const borderInput = neutral300;
  static const borderAccent = primary300;
  static const borderFocus = primary500;
  static const actionPrimary = primary500;
  static const actionPrimaryHover = primary700;
  static const actionPrimaryPressed = primary800;
  static const actionSecondaryHover = primary400;
  static const actionDisabled = neutral300;
  static const headerBg = primary600;
  static const navActive = primary600;
  static const dividerOnPrimary = neutral25; // divider under the logo in the side menu
  static const progressFill = primary600;
  static const progressTrack = Color(0xFFF1F3F5);
  static const focusRing = primary700;
  static const scrim = Color(0x66151221);
  static const dueCard = Color(0x475099D1);
  static const dueCardBorder = Color(0x997FB4DF);
  static const stepChip = primary50;
  static const stepChipBorder = primary100;
  static const tableStripe = primary50;
  static const tooltipSurface = primary100;

  // Icons
  static const iconDefault = neutral950;
  static const iconMuted = neutral500;
  static const iconInteractive = primary500;
  static const iconOnPrimary = neutral25;
  static const iconDisabled = neutral300;

  // Camera and barcode scanner (design `.cam`, `.vf`, `.scanbox`, `.laser`, `.found`).
  static const cameraBg = Color(0xFF000000);
  static const cameraViewfinder = Color(0xFF111111);
  static const cameraHintBg = Color(0x73000000); // black 45%
  static const cameraCardBg = Color(0x14FFFFFF); // white 8%
  static const cameraTextMuted = Color(0xFFC9C9CF);
  static const cameraTextSoft = neutral200;
  static const scanFound = Color(0xFF3DDC97);
  static const scanLaser = Color(0xFFFF4D4D);

  // Photo tile actions (design `.tacts` drop-shadow: black 50%).
  static const photoActionShadow = Color(0x80000000);
}
