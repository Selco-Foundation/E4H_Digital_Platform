import 'package:digit_ui_components/services/location_bloc.dart';
import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/scheduled_visit/scheduled_visit.dart';
import '../../blocs/scheduled_visit_submission/scheduled_visit_submission.dart';
import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../router/app_router.dart';
import '../../utils/extensions.dart';
import '../../utils/utils.dart';
import '../i18n/amc_text.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import '../home/resume_store.dart';
import '../i18n/installations_text.dart';
import 'amc_item.dart';
import 'amc_photo_store.dart';

/// A3: sending the AMC report (I5 look). Sends as the old media page's
/// Submit did (background sender); sent → the end user code; not sent →
/// Try again or Submit later (the visit keeps the failed mark, as before).
@RoutePage(name: 'FieldAmcSendRoute')
class AmcSendPage extends StatefulWidget {
  const AmcSendPage({super.key, required this.visit});

  final ScheduledVisit visit;

  @override
  State<AmcSendPage> createState() => _AmcSendPageState();
}

class _AmcSendPageState extends State<AmcSendPage> {
  bool _failed = false;
  String? _error;

  String get _id => widget.visit.id ?? '';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _send());
  }

  Future<void> _send() async {
    setState(() {
      _failed = false;
      _error = null;
    });
    final loc = context.read<LocationBloc>().state;
    await AmcPhotoStore(context.read<ScheduledVisitBloc>().isar).keepServerPhotos(
      widget.visit,
      latitude: loc.latitude?.toString() ?? '',
      longitude: loc.longitude?.toString() ?? '',
    );
    if (!mounted) return;
    context.read<ScheduleVisitSubmitBloc>().add(
      ScheduleVisitSubmitEvent.submit(scheduledVisitId: _id, userType: USER_TYPES.AMC.name),
    );
  }

  void _onState(BuildContext context, ScheduleVisitSubmitState state) {
    state.whenOrNull(
      success: () {
        ResumeStore().clear(USER_TYPES.AMC.name, _id);
        context.router.replace(FieldAmcCodeRoute(visit: widget.visit));
      },
      failure: (error) {
        if (isSessionExpiredMessage(error)) {
          handleSessionExpired(context);
          return;
        }
        setState(() {
          _failed = true;
          _error = context.localizeError(error);
        });
      },
    );
  }

  /// Back to the AMC list; the send keeps running in the background.
  void _leave() => openAmcModule(context, tab: AmcTab.assigned.name, fresh: true);

  @override
  Widget build(BuildContext context) {
    final header = FieldAppHeader(
      onMenu: () => openSideMenu(context),
      menuLabel: context.ui(ShellText.menu),
      languages: appLanguages(context),
      currentLanguage: currentLanguage(context),
      onLanguageChanged: (code) => switchLanguage(context, code),
      languageLabel: context.ui(ShellText.changeLanguage),
    );
    final facts = AmcFacts(widget.visit);
    final system = amcSystemText(context, facts);
    final info = FieldInstallationInfo(
      name: facts.name,
      place: facts.place,
      details: [
        if (system.isNotEmpty) (context.ui(InstallationsText.solarSystem), system),
        (
          context.ui(AmcText.lastService),
          facts.lastService == null ? context.ui(AmcText.noServiceYet) : fieldDateText(facts.lastService!.toLocal()),
        ),
      ],
    );
    final body = _failed
        ? FieldOutcomeView(
          top: const FieldResultIcon(success: false),
          title: context.ui(ReportText.notSentTitle),
          message: context.ui(AmcText.notSentBody),
          detail: _error,
          content: [info],
          actions: [
            FieldButton.secondary(label: context.ui(ReportText.submitLater), onPressed: _leave),
            FieldButton(label: context.ui(ReportText.tryAgain), onPressed: _send),
          ],
        )
        : FieldOutcomeView(
          top: const SizedBox(height: 96, child: Center(child: FieldSpinner(size: FieldSize.touchTarget))),
          title: context.ui(ReportText.sendingTitle),
          message: context.ui(ReportText.sendingBody),
          content: [info],
          actions: [FieldButton.secondary(label: context.ui(ReportText.sendLater), fullWidth: true, onPressed: _leave)],
        );
    return BlocListener<ScheduleVisitSubmitBloc, ScheduleVisitSubmitState>(
      listener: _onState,
      child: PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) _leave();
        },
        child: FieldPageScaffold(
          header: header,
          bottomNav: _failed ? appBottomNav(context, AppNavTab.amc) : null,
          body: Padding(padding: const EdgeInsets.only(top: FieldSpace.s4), child: body),
        ),
      ),
    );
  }
}
