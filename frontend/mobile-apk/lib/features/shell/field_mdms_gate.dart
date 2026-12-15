import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';

import '../../blocs/app_init/app_init.dart';
import '../../utils/extensions.dart';
import '../../utils/i18_key_constants.dart' as i18;
import '../../widgets/mdms/mdms_gate.dart';

/// [MdmsGate] in the new look: same loading rules, field_ui loading box
/// and failed view.
class FieldMdmsGate extends StatelessWidget {
  const FieldMdmsGate({super.key, required this.module, required this.child});

  final MdmsModule module;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return MdmsGate(
      module: module,
      barrierColor: FieldColors.scrim,
      loadingBuilder: (context) => FieldLoadingModal(text: context.translate(i18.common.loadingAppData)),
      failedBuilder:
          (context, retry) => ColoredBox(
            color: FieldColors.bgPage,
            child: Center(
              child: FieldEmptyState(
                icon: FieldIcons.alert,
                title: context.translate(i18.home.somethingWentWrong),
                actionLabel: context.translate(i18.common.retry),
                onAction: retry,
              ),
            ),
          ),
      child: child,
    );
  }
}
