import 'dart:io';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/scheduled_visit/scheduled_visit.dart';
import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../router/app_router.dart';
import '../../utils/extensions.dart';
import '../../utils/utils.dart';
import '../i18n/amc_text.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../report/form_schema.dart';
import '../report/form_store.dart';
import '../report/file_viewer_page.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import 'amc_form_store.dart';
import 'amc_item.dart';
import 'amc_photo_store.dart';

/// A3: a sent AMC visit (Pending Approval, Approved) as a read-only summary:
/// the AMC form's answers by page, and the images. Replaces the old
/// view-only AMC form and media pages.
@RoutePage(name: 'FieldAmcSummaryRoute')
class AmcSummaryPage extends StatefulWidget {
  const AmcSummaryPage({super.key, required this.visit});

  final ScheduledVisit visit;

  @override
  State<AmcSummaryPage> createState() => _AmcSummaryPageState();
}

class _AmcSummaryPageState extends State<AmcSummaryPage> {
  bool _loading = true;
  LoadedForm? _form;
  List<AmcPhoto> _photos = const [];
  List<File?> _files = const [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final isar = context.read<ScheduledVisitBloc>().isar;
    LoadedForm? form;
    try {
      form = await AmcFormBackend(isar, widget.visit).load();
    } catch (_) {
      form = null;
    }
    final photos = await AmcPhotoStore(isar).load(widget.visit);
    final files = <File?>[];
    for (final p in photos) {
      try {
        files.add(await getCachedFile(p.path));
      } catch (_) {
        files.add(null);
      }
    }
    if (!mounted) return;
    setState(() {
      _form = form;
      _photos = photos;
      _files = files;
      _loading = false;
    });
  }

  String? _t(String? key) => key == null || key.isEmpty ? null : context.translate(key);

  Widget _none(String text) => Text(text, style: FieldText.caption.copyWith(color: FieldColors.textSecondary));

  Widget _formCard() {
    final form = _form;
    if (form == null) {
      return FieldCard(child: _none(context.ui(ReportText.reviewNone)));
    }
    final ctx = formVisibilityContext(form.schema, form.values);
    final groups = [
      for (final g in form.schema.groups)
        (g, g.visibleFields.where((f) => formFieldShown(f, ctx)).toList()),
    ].where((e) => e.$2.isNotEmpty).toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (i, e) in groups.indexed) ...[
          if (i > 0) const SizedBox(height: FieldSpace.s3),
          FieldSectionCard(
            icon: null,
            divider: false,
            title: _t(e.$1.title) ?? context.ui(AmcText.formTitle),
            collapsible: true,
            initiallyOpen: i == 0,
            child: FieldKeyValues([
              for (final f in e.$2) (_t(f.label) ?? f.key, formValueText(f, form.values, context.translate)),
            ]),
          ),
        ],
      ],
    );
  }

  void _open(int i) =>
      openReportFile(context, path: _files[i]?.path ?? _photos[i].path, name: '${context.ui(AmcText.photosTitle)} ${i + 1}', pdf: false);

  Widget _photosCard() => FieldSectionCard(
    icon: null,
    divider: false,
    title: context.ui(AmcText.photosTitle),
    trailing: FieldChip(context.uiArgs(AmcText.photoCount, {'n': _photos.length}), tone: FieldChipTone.count),
    child: _photos.isEmpty
        ? _none(context.ui(AmcText.noPhotos))
        : FieldPhotoTiles(
          photos: [for (final f in _files) f == null ? null : FileImage(f)],
          slots: 0,
          readOnly: true,
          onAdd: null,
          onRemove: null,
          onReplace: null,
          onOpen: _open,
          addLabel: '',
          removeLabel: '',
          replaceLabel: '',
          photoLabel: context.ui(ReportText.photoN),
        ),
  );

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
    return FieldPageScaffold(
      header: header,
      bottomNav: appBottomNav(context, AppNavTab.amc),
      onRefresh: _load,
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FieldPageTitle(
            context.ui(AmcText.summaryTitle),
            onBack: () => context.router.maybePop(),
            backLabel: context.ui(ShellText.back),
          ),
          const SizedBox(height: FieldSpace.s4),
          FieldInstallationInfo(
            name: facts.name,
            place: facts.place,
            details: [
              (context.ui(AmcText.amcNumber), facts.amcNumber),
              if (facts.date != null) (context.ui(AmcText.amcDate), fieldDateText(facts.date!.toLocal())),
            ],
          ),
          if (_loading)
            const Padding(padding: EdgeInsets.all(FieldSpace.s8), child: Center(child: FieldSpinner()))
          else ...[
            const SizedBox(height: FieldSpace.s6),
            FieldSectionHeading(context.ui(AmcText.formTitle)),
            const SizedBox(height: FieldSpace.s2),
            _formCard(),
            const SizedBox(height: FieldSpace.s6),
            _photosCard(),
          ],
        ],
      ),
    );
  }
}
