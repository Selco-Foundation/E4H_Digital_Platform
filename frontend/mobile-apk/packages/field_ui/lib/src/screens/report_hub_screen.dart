import 'package:flutter/material.dart';

import '../components/chips.dart';
import '../components/layout.dart';
import '../components/page_scaffold.dart';
import '../components/pressable.dart';
import '../components/progress.dart';
import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';

/// Where a report step stands. Chip colour follows the design
/// (Done green, In progress orange, Not started / Locked grey, Needs fix red).
enum FieldReportStepState { notStarted, inProgress, done, locked, needsFix }

/// One row of the report hub.
class FieldReportStep {
  const FieldReportStep({
    required this.title,
    required this.subtitle,
    required this.state,
    required this.stateLabel,
    this.onTap,
  });

  final String title;

  /// "2 batteries", "Check the list".
  final String subtitle;
  final FieldReportStepState state;

  /// Chip text, already translated ("Done").
  final String stateLabel;

  /// Called for every state except [FieldReportStepState.locked] taps, which go to
  /// [FieldReportHubScreen.onLockedTap].
  final VoidCallback? onTap;
}

/// The installation report hub: end user, place, progress and numbered steps.
class FieldReportHubScreen extends StatelessWidget {
  const FieldReportHubScreen({
    super.key,
    required this.header,
    required this.title,
    required this.name,
    required this.subtitle,
    required this.progressCaption,
    required this.steps,
    this.onBack,
    this.backLabel = 'Back',
    this.notice,
    this.banner,
    this.loading = false,
    this.onLockedTap,
    this.footer,
    this.bottomNav,
    this.onRefresh,
  });

  final Widget header;

  /// Page title ("Installations").
  final String title;
  final VoidCallback? onBack;
  final String backLabel;

  /// End user name.
  final String name;

  /// "Solar system · Block, District".
  final String subtitle;

  /// Blue "Saved on this phone…" line. Ignored when [banner] is set.
  final String? notice;

  /// Replaces [notice] (e.g. the rejection note).
  final Widget? banner;

  /// "3 of 7 steps done".
  final String progressCaption;
  final List<FieldReportStep> steps;
  final bool loading;
  final VoidCallback? onLockedTap;

  /// Under the steps (e.g. "Resubmit for approval").
  final Widget? footer;
  final Widget? bottomNav;
  final Future<void> Function()? onRefresh;

  int get _done => steps.where((s) => s.state == FieldReportStepState.done).length;

  @override
  Widget build(BuildContext context) {
    final value = steps.isEmpty ? 0.0 : _done / steps.length;
    return FieldPageScaffold(
      header: header,
      bottomNav: bottomNav,
      onRefresh: onRefresh,
      padding: const EdgeInsets.fromLTRB(FieldSpace.s6, FieldSpace.s5, FieldSpace.s6, FieldSpace.s6),
      body: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        FieldPageTitle(title, onBack: onBack, backLabel: backLabel),
        const SizedBox(height: FieldSpace.s1),
        Semantics(header: true, child: Text(name, style: FieldText.body7)),
        const SizedBox(height: FieldSpace.s1),
        Text(subtitle, style: FieldText.body9.copyWith(color: FieldColors.textSecondary)),
        if (banner != null)
          Padding(padding: const EdgeInsets.symmetric(vertical: FieldSpace.s4), child: banner!)
        else if (notice != null)
          Padding(padding: const EdgeInsets.symmetric(vertical: FieldSpace.s4), child: _SavedNote(notice!))
        else
          const SizedBox(height: FieldSpace.s4),
        FieldProgressBar(value: value, caption: progressCaption),
        const SizedBox(height: FieldSpace.s5),
        if (loading)
          const Padding(padding: EdgeInsets.all(FieldSpace.s10), child: Center(child: FieldSpinner(size: 32)))
        else
          for (var i = 0; i < steps.length; i++) ...[
            if (i > 0) const SizedBox(height: FieldSpace.s3),
            _StepRow(number: i + 1, step: steps[i], onLockedTap: onLockedTap),
          ],
        if (footer != null) ...[const SizedBox(height: FieldSpace.s6), footer!],
      ]),
    );
  }
}

class _SavedNote extends StatelessWidget {
  const _SavedNote(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      constraints: const BoxConstraints(minHeight: 59),
      padding: const EdgeInsets.fromLTRB(10, FieldSpace.s2, FieldSpace.s3, FieldSpace.s2),
      decoration: BoxDecoration(
        color: FieldColors.primary50,
        border: Border.all(color: FieldColors.primary200),
        borderRadius: BorderRadius.circular(FieldRadius.md),
      ),
      child: Row(children: [
        const FieldIcon(FieldIcons.circleCheck, color: FieldColors.primary600),
        const SizedBox(width: 10),
        Expanded(child: Text(text, style: FieldText.caption)),
      ]),
    );
  }
}

class _StepRow extends StatelessWidget {
  const _StepRow({required this.number, required this.step, this.onLockedTap});

  final int number;
  final FieldReportStep step;
  final VoidCallback? onLockedTap;

  @override
  Widget build(BuildContext context) {
    final locked = step.state == FieldReportStepState.locked;
    final tone = switch (step.state) {
      FieldReportStepState.done => FieldChipTone.success,
      FieldReportStepState.inProgress => FieldChipTone.warning,
      FieldReportStepState.needsFix => FieldChipTone.failed,
      FieldReportStepState.notStarted || FieldReportStepState.locked => FieldChipTone.neutral,
    };
    return FieldPressable(
      onTap: locked ? onLockedTap : step.onTap,
      semanticLabel: '$number. ${step.title}, ${step.subtitle}, ${step.stateLabel}',
      builder: (context, pressed) => Container(
        constraints: const BoxConstraints(minHeight: 72),
        padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s3, vertical: FieldSpace.s3),
        decoration: BoxDecoration(
          color: locked
              ? FieldColors.neutral200
              : pressed
                  ? FieldColors.primary25
                  : FieldColors.surface,
          border: Border.all(
            color: step.state == FieldReportStepState.needsFix ? FieldColors.errorSoftBorder : FieldColors.borderDefault,
            width: 0.5,
          ),
          borderRadius: BorderRadius.circular(FieldRadius.xl),
        ),
        child: Row(children: [
          Container(
            width: 32,
            height: 32,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: locked ? FieldColors.neutral100 : FieldColors.primary50,
              border: Border.all(color: locked ? FieldColors.neutral300 : FieldColors.primary100),
            ),
            child: Text('$number',
                style: FieldText.body10.copyWith(color: locked ? FieldColors.textSecondary : FieldColors.primary600)),
          ),
          const SizedBox(width: FieldSpace.s2),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(step.title, style: FieldText.body7),
              const SizedBox(height: 3),
              Text(step.subtitle, style: FieldText.body9.copyWith(color: FieldColors.textSecondary)),
            ]),
          ),
          const SizedBox(width: FieldSpace.s2),
          FieldChip(step.stateLabel, tone: tone),
        ]),
      ),
    );
  }
}
