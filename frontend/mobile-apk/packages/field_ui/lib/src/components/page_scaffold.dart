import 'package:flutter/material.dart';

import '../foundation/colors.dart';

/// Page frame for new screens: header on top, scrollable [body] on the
/// `bgPage` grey, optional sticky [footer] (actions) and [bottomNav].
class FieldPageScaffold extends StatelessWidget {
  const FieldPageScaffold({
    super.key,
    required this.body,
    this.header,
    this.footer,
    this.bottomNav,
    this.background = FieldColors.bgPage,
    this.scrollable = true,
    this.padding = const EdgeInsets.fromLTRB(24, 16, 24, 24),
    this.onRefresh,
    this.bodyTopColor,
  });

  final Widget? header;

  /// Colour painted behind the first pixels under [header]. Set it when the
  /// body starts with a band of the header's colour (Home): on phones with a
  /// fractional pixel ratio the join would otherwise show a thin light line.
  final Color? bodyTopColor;
  final Widget body;
  final Widget? footer;
  final Widget? bottomNav;
  final Color background;

  /// False when [body] scrolls itself (lists).
  final bool scrollable;
  final EdgeInsetsGeometry padding;

  /// Adds pull-to-refresh when [scrollable].
  final Future<void> Function()? onRefresh;

  @override
  Widget build(BuildContext context) {
    Widget content = scrollable
        ? SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: padding,
            child: body,
          )
        : Padding(padding: padding, child: body);
    if (scrollable && onRefresh != null) {
      content = RefreshIndicator(onRefresh: onRefresh!, color: FieldColors.primary600, child: content);
    }
    if (bodyTopColor != null) {
      content = Stack(children: [
        Positioned(top: 0, left: 0, right: 0, height: 2, child: ColoredBox(color: bodyTopColor!)),
        Positioned.fill(child: content),
      ]);
    }
    return Scaffold(
      backgroundColor: background,
      resizeToAvoidBottomInset: true,
      bottomNavigationBar: bottomNav,
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (header != null) header!,
          Expanded(
            child: MediaQuery.removePadding(context: context, removeTop: header != null, child: content),
          ),
          if (footer != null) footer!,
        ],
      ),
    );
  }
}
