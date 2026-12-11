import 'dart:ui' show ImageFilter;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/theme.dart';
import '../foundation/typography.dart';
import 'pressable.dart';

/// White icon in a 40×40 box on the blue header / side menu.
/// Pressed is 18% white.
class _OnDarkIconButton extends StatelessWidget {
  const _OnDarkIconButton({
    required this.icon,
    required this.label,
    required this.onPressed,
    this.iconSize = 18,
    this.box = FieldSize.controlMd,
    this.radius = FieldRadius.md,
  });

  final String icon;
  final String label;
  final VoidCallback? onPressed;
  final double iconSize;
  final double box;
  final double radius;

  @override
  Widget build(BuildContext context) {
    return FieldPressable(
      onTap: onPressed,
      semanticLabel: label,
      builder:
          (context, pressed) => Container(
            width: box,
            height: box,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: pressed ? Colors.white.withValues(alpha: 0.18) : null,
              borderRadius: BorderRadius.circular(radius),
            ),
            child: FieldIcon(
              icon,
              size: iconSize,
              color: FieldColors.textOnPrimary,
            ),
          ),
    );
  }
}

/// A language offered in the [FieldLanguageMenu].
class FieldLanguage {
  const FieldLanguage({
    required this.code,
    required this.nativeName,
    this.englishName,
  });

  final String code;

  /// The name in its own script, e.g. "हिन्दी".
  final String nativeName;

  /// e.g. "Hindi"; hidden when null or equal to [nativeName].
  final String? englishName;
}

/// The list that drops from the 文A button.
class FieldLanguageMenu extends StatelessWidget {
  const FieldLanguageMenu({
    super.key,
    required this.languages,
    required this.selected,
    required this.onSelected,
  });

  final List<FieldLanguage> languages;
  final String? selected;
  final ValueChanged<String> onSelected;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 200,
      padding: const EdgeInsets.symmetric(vertical: FieldSpace.s1),
      decoration: BoxDecoration(
        color: FieldColors.surface,
        border: Border.all(color: FieldColors.borderDefault),
        borderRadius: BorderRadius.circular(FieldRadius.md),
        boxShadow: FieldShadows.floating,
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (final l in languages)
            FieldPressable(
              onTap: () => onSelected(l.code),
              semanticLabel: l.englishName ?? l.nativeName,
              selected: l.code == selected,
              builder: (context, pressed) {
                final isSel = l.code == selected;
                final fg =
                    isSel ? FieldColors.primary600 : FieldColors.textPrimary;
                return Container(
                  constraints: const BoxConstraints(
                    minHeight: FieldSize.touchTarget,
                  ),
                  padding: const EdgeInsets.symmetric(
                    horizontal: FieldSpace.s3,
                  ),
                  color:
                      isSel
                          ? FieldColors.primary50
                          : pressed
                          ? FieldColors.primary25
                          : null,
                  child: Row(
                    children: [
                      Text(
                        l.nativeName,
                        style: FieldText.body10.copyWith(color: fg),
                      ),
                      if (l.englishName != null &&
                          l.englishName != l.nativeName) ...[
                        const SizedBox(width: FieldSpace.s2),
                        Expanded(
                          child: Text(
                            l.englishName!,
                            overflow: TextOverflow.ellipsis,
                            style: FieldText.caption.copyWith(
                              color:
                                  isSel
                                      ? FieldColors.primary600
                                      : FieldColors.textTertiary,
                            ),
                          ),
                        ),
                      ] else
                        const Spacer(),
                      if (isSel)
                        const FieldIcon(
                          FieldIcons.check,
                          size: FieldSize.iconSm,
                          color: FieldColors.primary600,
                        ),
                    ],
                  ),
                );
              },
            ),
        ],
      ),
    );
  }
}

/// Opens a [FieldLanguageMenu] under the widget whose [anchorContext] is given.
Future<String?> showFieldLanguageMenu(
  BuildContext anchorContext, {
  required List<FieldLanguage> languages,
  required String? selected,
}) {
  final box = anchorContext.findRenderObject() as RenderBox?;
  final overlay =
      Navigator.of(anchorContext).overlay!.context.findRenderObject()
          as RenderBox;
  final rect =
      box == null
          ? Rect.zero
          : Rect.fromPoints(
            box.localToGlobal(Offset.zero, ancestor: overlay),
            box.localToGlobal(
              box.size.bottomRight(Offset.zero),
              ancestor: overlay,
            ),
          );
  final isRtl = Directionality.of(anchorContext) == TextDirection.rtl;
  return showGeneralDialog<String>(
    context: anchorContext,
    barrierDismissible: true,
    barrierLabel:
        MaterialLocalizations.of(anchorContext).modalBarrierDismissLabel,
    barrierColor: const Color(0x00000000),
    transitionDuration: const Duration(milliseconds: 120),
    pageBuilder:
        (context, _, __) => Stack(
          children: [
            Positioned(
              top: rect.bottom + FieldSpace.s1,
              right:
                  isRtl
                      ? null
                      : (overlay.size.width - rect.right).clamp(
                        FieldSpace.s3,
                        double.infinity,
                      ),
              left:
                  isRtl
                      ? rect.left.clamp(FieldSpace.s3, double.infinity)
                      : null,
              child: Material(
                type: MaterialType.transparency,
                child: FieldLanguageMenu(
                  languages: languages,
                  selected: selected,
                  onSelected: (code) => Navigator.of(context).pop(code),
                ),
              ),
            ),
          ],
        ),
    transitionBuilder:
        (context, anim, _, child) =>
            FadeTransition(opacity: anim, child: child),
  );
}

/// The blue top bar: menu or back, the brand logo, and the language button.
/// It paints under the status bar. Put header [FieldTabs] in [bottom].
class FieldAppHeader extends StatelessWidget {
  const FieldAppHeader({
    super.key,
    this.onMenu,
    this.menuLabel = 'Menu',
    this.onBack,
    this.backLabel = 'Back',
    this.languages,
    this.currentLanguage,
    this.onLanguageChanged,
    this.languageLabel = 'Change language',
    this.title,
    this.bottom,
    this.trailing,
    this.elevated = true,
  });

  /// False when a blue band continues below (Home), so no shadow shows.
  final bool elevated;

  final VoidCallback? onMenu;
  final String menuLabel;

  /// When set, a back arrow replaces the menu button.
  final VoidCallback? onBack;
  final String backLabel;

  /// When set (with [onLanguageChanged]) the 文A button opens the menu.
  final List<FieldLanguage>? languages;
  final String? currentLanguage;
  final ValueChanged<String>? onLanguageChanged;
  final String languageLabel;

  /// Large white line under the bar ("Welcome back").
  final String? title;
  final Widget? bottom;

  /// Extra widgets before the language button.
  final List<Widget>? trailing;

  @override
  Widget build(BuildContext context) {
    final brand = FieldBrandScope.maybeOf(context);
    final top = MediaQuery.paddingOf(context).top;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light.copyWith(
        statusBarColor: const Color(0x00000000),
      ),
      child: Container(
        decoration: BoxDecoration(
          color: FieldColors.headerBg,
          boxShadow: elevated ? FieldShadows.header : null,
        ),
        padding: EdgeInsets.only(top: top),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SizedBox(
              height: 56,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s3),
                child: Row(
                  children: [
                    if (onBack != null)
                      _OnDarkIconButton(
                        icon: FieldIcons.arrowLeft,
                        label: backLabel,
                        onPressed: onBack,
                      )
                    else if (onMenu != null)
                      _OnDarkIconButton(
                        icon: FieldIcons.menu,
                        label: menuLabel,
                        onPressed: onMenu,
                      ),
                    const SizedBox(width: FieldSpace.s1),
                    if (brand != null)
                      Semantics(
                        label: brand.appName,
                        image: true,
                        child: ExcludeSemantics(
                          child: SizedBox(height: 32, child: brand.logoOnDark),
                        ),
                      ),
                    const Spacer(),
                    ...?trailing,
                    if (languages != null && onLanguageChanged != null)
                      Builder(
                        builder:
                            (btnContext) => _OnDarkIconButton(
                              icon: FieldIcons.translate,
                              label: languageLabel,
                              iconSize: 17,
                              onPressed: () async {
                                final code = await showFieldLanguageMenu(
                                  btnContext,
                                  languages: languages!,
                                  selected: currentLanguage,
                                );
                                if (code != null && code != currentLanguage) {
                                  onLanguageChanged!(code);
                                }
                              },
                            ),
                      ),
                  ],
                ),
              ),
            ),
            if (title != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(
                  FieldSpace.s6,
                  FieldSpace.s2,
                  FieldSpace.s6,
                  FieldSpace.s4,
                ),
                child: Semantics(
                  header: true,
                  child: Text(
                    title!,
                    style: FieldText.body4.copyWith(
                      color: FieldColors.textOnPrimary,
                    ),
                  ),
                ),
              ),
            if (bottom != null) bottom!,
          ],
        ),
      ),
    );
  }
}

/// A destination in [FieldBottomNav].
class FieldNavItem<T> {
  const FieldNavItem({
    required this.value,
    required this.label,
    required this.icon,
  });

  final T value;
  final String label;
  final String icon;
}

/// Bar fixed to the bottom. With two items the pills share the width.
class FieldBottomNav<T> extends StatelessWidget {
  const FieldBottomNav({
    super.key,
    required this.items,
    required this.value,
    required this.onChanged,
    this.showLabels = false,
  });

  final List<FieldNavItem<T>> items;
  final T value;
  final ValueChanged<T> onChanged;
  final bool showLabels;

  @override
  Widget build(BuildContext context) {
    final bottom = MediaQuery.paddingOf(context).bottom;
    final two = items.length <= 2;
    final pills = [
      for (final it in items)
        FieldPressable(
          onTap: () => onChanged(it.value),
          semanticLabel: it.label,
          selected: it.value == value,
          builder: (context, pressed) {
            final active = it.value == value;
            final fg =
                active ? FieldColors.textOnPrimary : FieldColors.textSecondary;
            return Container(
              constraints: const BoxConstraints(minWidth: 96),
              height: showLabels ? FieldSize.touchTarget : FieldSize.controlSm,
              decoration: BoxDecoration(
                color:
                    active
                        ? FieldColors.navActive
                        : pressed
                        ? FieldColors.surfaceAccent
                        : null,
                borderRadius: BorderRadius.circular(FieldRadius.xl3),
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  FieldIcon(
                    it.icon,
                    size: showLabels ? FieldSize.iconMd : FieldSize.iconSm,
                    color: fg,
                  ),
                  if (showLabels) ...[
                    const SizedBox(height: 2),
                    Text(
                      it.label,
                      style: FieldText.captionMedium.copyWith(color: fg),
                    ),
                  ],
                ],
              ),
            );
          },
        ),
    ];
    return Container(
      padding: EdgeInsets.only(bottom: bottom),
      decoration: const BoxDecoration(
        color: FieldColors.surface,
        border: Border(top: BorderSide(color: FieldColors.borderDefault)),
        boxShadow: FieldShadows.floating,
      ),
      child: SizedBox(
        height: FieldSize.bottomNavHeight,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s6),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children:
                two
                    ? [
                      for (var i = 0; i < pills.length; i++) ...[
                        if (i > 0) const SizedBox(width: 17),
                        Expanded(child: pills[i]),
                      ],
                    ]
                    : pills,
          ),
        ),
      ),
    );
  }
}

/// A row in [FieldSideNav].
class FieldSideNavItem {
  const FieldSideNavItem({
    required this.icon,
    required this.label,
    required this.onTap,
    this.current = false,
  });

  final String icon;
  final String label;
  final VoidCallback onTap;
  final bool current;
}

/// The menu drawer panel (280px, blue). Use [showFieldSideNav] to open it.
class FieldSideNav extends StatelessWidget {
  const FieldSideNav({
    super.key,
    required this.items,
    required this.userName,
    required this.onLogout,
    this.logoutLabel = 'Log out',
    this.avatar,
  });

  final List<FieldSideNavItem> items;
  final String userName;
  final VoidCallback onLogout;
  final String logoutLabel;

  /// 32px image; initials are shown when null.
  final ImageProvider? avatar;

  @override
  Widget build(BuildContext context) {
    final brand = FieldBrandScope.maybeOf(context);
    final pad = MediaQuery.paddingOf(context);
    final initials =
        userName
            .trim()
            .split(RegExp(r'\s+'))
            .where((p) => p.isNotEmpty)
            .take(2)
            .map((p) => p[0])
            .join()
            .toUpperCase();
    return Container(
      width: 280,
      color: FieldColors.headerBg,
      padding: EdgeInsets.fromLTRB(28, 72 + pad.top * 0.5, 28, 28 + pad.bottom),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (brand != null)
            Padding(
              padding: const EdgeInsets.only(bottom: FieldSpace.s1),
              child: Semantics(
                label: brand.appName,
                image: true,
                child: ExcludeSemantics(
                  child: SizedBox(
                    height: 64,
                    child: Center(child: brand.logoMarkOnDark),
                  ),
                ),
              ),
            ),
          const SizedBox(height: FieldSpace.s5),
          const Divider(
            height: 1,
            thickness: 1,
            color: FieldColors.dividerOnPrimary,
          ),
          const SizedBox(height: FieldSpace.s5),
          Expanded(
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (var i = 0; i < items.length; i++) ...[
                    if (i > 0) const SizedBox(height: FieldSpace.s4),
                    _item(items[i]),
                  ],
                ],
              ),
            ),
          ),
          const Divider(height: 1, thickness: 1, color: FieldColors.neutral400),
          const SizedBox(height: FieldSpace.s3),
          Row(
            children: [
              Container(
                width: 32,
                height: 32,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: FieldColors.primary700,
                  border: Border.all(color: FieldColors.neutral300, width: 1.5),
                  image:
                      avatar == null
                          ? null
                          : DecorationImage(image: avatar!, fit: BoxFit.cover),
                ),
                alignment: Alignment.center,
                child:
                    avatar == null
                        ? Text(
                          initials,
                          style: FieldText.captionSemibold.copyWith(
                            color: FieldColors.textOnPrimary,
                          ),
                        )
                        : null,
              ),
              const SizedBox(width: FieldSpace.s2),
              Expanded(
                child: Text(
                  userName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: FieldText.body10.copyWith(
                    color: FieldColors.textOnPrimary,
                  ),
                ),
              ),
              _OnDarkIconButton(
                icon: FieldIcons.logOut,
                label: logoutLabel,
                onPressed: onLogout,
                iconSize: FieldSize.iconMd,
                box: 36,
                radius: FieldRadius.sm,
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _item(FieldSideNavItem it) {
    return FieldPressable(
      onTap: it.onTap,
      semanticLabel: it.label,
      selected: it.current,
      builder: (context, pressed) {
        final fg =
            it.current ? FieldColors.primary600 : FieldColors.textOnPrimary;
        return Container(
          height: 36,
          padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s3),
          decoration: BoxDecoration(
            color:
                it.current
                    ? FieldColors.surface
                    : pressed
                    ? Colors.white.withValues(alpha: 0.12)
                    : null,
            borderRadius: BorderRadius.circular(FieldRadius.md),
          ),
          child: Row(
            children: [
              FieldIcon(it.icon, color: fg),
              const SizedBox(width: FieldSpace.s2),
              Expanded(
                child: Text(
                  it.label,
                  style: FieldText.body10.copyWith(color: fg),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

/// Slides a [FieldSideNav] in from the start edge over a blurred scrim.
Future<void> showFieldSideNav(
  BuildContext context, {
  required WidgetBuilder builder,
}) {
  return showGeneralDialog<void>(
    context: context,
    barrierDismissible: true,
    barrierLabel: MaterialLocalizations.of(context).modalBarrierDismissLabel,
    barrierColor: const Color(0x00000000),
    transitionDuration: const Duration(milliseconds: 200),
    pageBuilder: (context, _, __) => const SizedBox.shrink(),
    transitionBuilder: (context, anim, _, __) {
      final curved = CurvedAnimation(parent: anim, curve: Curves.easeOutCubic);
      return Stack(
        children: [
          Positioned.fill(
            child: GestureDetector(
              onTap: () => Navigator.of(context).pop(),
              child: BackdropFilter(
                filter: ImageFilter.blur(
                  sigmaX: 16 * curved.value,
                  sigmaY: 16 * curved.value,
                ),
                child: ColoredBox(
                  color:
                      Color.lerp(
                        const Color(0x00000000),
                        FieldColors.scrim,
                        curved.value,
                      )!,
                ),
              ),
            ),
          ),
          PositionedDirectional(
            top: 0,
            bottom: 0,
            start: 0,
            child: FractionalTranslation(
              translation: Offset(
                -(1 - curved.value) *
                    (Directionality.of(context) == TextDirection.rtl ? -1 : 1),
                0,
              ),
              child: Material(
                type: MaterialType.transparency,
                child: builder(context),
              ),
            ),
          ),
        ],
      );
    },
  );
}
