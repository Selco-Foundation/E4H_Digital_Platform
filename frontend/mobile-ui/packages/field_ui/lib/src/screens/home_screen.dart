import 'package:flutter/material.dart';

import '../components/layout.dart';
import '../components/page_scaffold.dart';
import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/typography.dart';

/// Home: blue band (welcome line, due cards, optional resume card and
/// Installation/AMC tabs), then "Needs your attention" status rows.
class FieldHomeScreen extends StatelessWidget {
  const FieldHomeScreen({
    super.key,
    required this.header,
    required this.title,
    required this.dueCards,
    required this.attentionTitle,
    required this.statusCards,
    this.resume,
    this.tabs,
    this.viewAllLabel,
    this.onViewAll,
    this.bottomNav,
    this.onRefresh,
    this.notice,
  });

  /// A [FieldAppHeader] with `elevated: false`.
  final Widget header;
  final String title;

  /// One (full width) or two [FieldDueCard]s.
  final List<Widget> dueCards;
  final Widget? resume;

  /// Header-variant [FieldTabs]; only when the user has both roles.
  final Widget? tabs;
  final String attentionTitle;
  final String? viewAllLabel;
  final VoidCallback? onViewAll;

  /// [FieldStatusCard]s.
  final List<Widget> statusCards;

  /// Optional message above the status rows (e.g. unsent reports).
  final Widget? notice;
  final Widget? bottomNav;
  final Future<void> Function()? onRefresh;

  @override
  Widget build(BuildContext context) {
    return FieldPageScaffold(
      header: header,
      bottomNav: bottomNav,
      onRefresh: onRefresh,
      padding: EdgeInsets.zero,
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            color: FieldColors.headerBg,
            padding: EdgeInsets.only(
              top: FieldSpace.s2,
              bottom: tabs == null ? FieldSpace.s6 : 0,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: FieldSpace.s6,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Semantics(
                        header: true,
                        child: Text(
                          title,
                          style: FieldText.body4.copyWith(
                            color: FieldColors.textOnPrimary,
                          ),
                        ),
                      ),
                      const SizedBox(height: FieldSpace.s4),
                      Row(
                        children: [
                          for (var i = 0; i < dueCards.length; i++) ...[
                            if (i > 0) const SizedBox(width: 17),
                            Expanded(child: dueCards[i]),
                          ],
                        ],
                      ),
                      if (resume != null) ...[
                        const SizedBox(height: FieldSpace.s4),
                        resume!,
                      ],
                    ],
                  ),
                ),
                if (tabs != null) ...[
                  const SizedBox(height: FieldSpace.s4),
                  tabs!,
                ],
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(
              FieldSpace.s6,
              19,
              FieldSpace.s6,
              FieldSpace.s6,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (notice != null) ...[
                  notice!,
                  const SizedBox(height: FieldSpace.s4),
                ],
                FieldSectionHeading(
                  attentionTitle,
                  actionLabel: viewAllLabel,
                  onAction: onViewAll,
                ),
                const SizedBox(height: FieldSpace.s3),
                for (var i = 0; i < statusCards.length; i++) ...[
                  if (i > 0) const SizedBox(height: FieldSpace.s3),
                  statusCards[i],
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
