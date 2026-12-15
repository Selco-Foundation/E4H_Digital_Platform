import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';

import '../../blocs/activity_facility/activity_facility.dart';
import '../../router/app_router.dart';
import '../../utils/extensions.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import 'form_schema.dart';
import 'form_store.dart';

/// One MDMS form of the report, as the hub lists it.
class FormStepRef {
  const FormStepRef({required this.schemaName, required this.title});

  final String schemaName;
  final String title;
}

/// An MDMS form of the installation report (design "Bill of Material",
/// "System Parameters"): every group of the form is a card of fields. It
/// replaces the old dynamic form page and saves the same data.
@RoutePage(name: 'FieldFormStepRoute')
class FormStepPage extends StatefulWidget {
  const FormStepPage({
    super.key,
    required this.form,
    required this.activityFacilityId,
    required this.userType,
    this.next = const [],
  });

  final FormStepRef form;
  final String activityFacilityId;
  final String userType;

  /// The forms after this one: "Save and next" opens the first, the last
  /// form's "Save" goes back to the hub.
  final List<FormStepRef> next;

  @override
  State<FormStepPage> createState() => _FormStepPageState();
}

class _FormStepPageState extends State<FormStepPage> {
  late final FormStore _store;
  LoadedForm? _form;
  bool _loading = true;
  bool _saving = false;
  final Map<String, dynamic> _values = {};
  final Map<String, TextEditingController> _text = {};

  @override
  void initState() {
    super.initState();
    _store = FormStore(context.read<ActivityFacilityBloc>().isar);
    _load();
  }

  @override
  void dispose() {
    for (final c in _text.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    final form = await _store.load(
      schemaName: widget.form.schemaName,
      activityFacilityId: widget.activityFacilityId,
      userType: widget.userType,
    );
    if (!mounted) return;
    setState(() {
      _form = form;
      _values
        ..clear()
        ..addAll(form?.values ?? const {});
      _loading = false;
    });
  }

  TextEditingController _controller(FormFieldDef f) =>
      _text.putIfAbsent(f.key, () => TextEditingController(text: _values[f.key]?.toString() ?? ''));

  int _missing(Iterable<FormFieldDef> fields) =>
      fields.where((f) => f.required && !isFormValueFilled(_values[f.key])).length;

  Future<void> _save() async {
    final form = _form;
    if (form == null || _saving) return;
    setState(() => _saving = true);
    try {
      await _store.save(
        form: form,
        schemaName: widget.form.schemaName,
        activityFacilityId: widget.activityFacilityId,
        userType: widget.userType,
        values: _values,
      );
      if (!mounted) return;
      if (widget.next.isNotEmpty) {
        final n = widget.next.first;
        await context.router.replace(
          FieldFormStepRoute(
            key: ValueKey(n.schemaName),
            form: n,
            activityFacilityId: widget.activityFacilityId,
            userType: widget.userType,
            next: widget.next.sublist(1),
          ),
        );
      } else {
        await context.router.maybePop();
      }
    } catch (_) {
      if (mounted) showFieldToast(context, title: context.ui(ReportText.saveFailed), tone: FieldTone.error);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  // ---- Fields ----

  String? _t(String? key) => key == null || key.isEmpty ? null : context.translate(key);

  Widget _field(FormFieldDef f) {
    final label = _t(f.label);
    final help = _t(f.help);
    switch (f.kind) {
      case FormFieldKind.dropdown:
        final value = _values[f.key]?.toString();
        final options = [for (final o in f.options) FieldOption(o.code, context.translate(o.name))];
        // A saved value missing from today's list still shows (old engine did the same).
        if (value != null && value.isNotEmpty && !options.any((o) => o.value == value)) {
          options.add(FieldOption(value, context.translate(value)));
        }
        return FieldDropdown<String>(
          label: label,
          required: f.required,
          helper: help,
          placeholder: _t(f.placeholder) ?? context.ui(ReportText.select),
          options: options,
          value: value == null || value.isEmpty ? null : value,
          onChanged: (v) => setState(() => _values[f.key] = v),
        );
      case FormFieldKind.date:
        final d = _values[f.key] is DateTime ? _values[f.key] as DateTime : DateTime.tryParse('${_values[f.key] ?? ''}');
        return FieldPickerField(
          label: label,
          required: f.required,
          helper: help,
          valueText: d == null ? null : DateFormat('d MMMM y').format(d),
          placeholder: context.ui(ReportText.pickSelect),
          onTap: () async {
            final picked = await showFieldDatePicker(
              context,
              initial: d,
              firstDate: DateTime(2000),
              lastDate: DateTime(2100),
              title: context.ui(ReportText.pickDate),
              cancelLabel: context.ui(ReportText.cancel),
              selectLabel: context.ui(ReportText.pickSelect),
            );
            if (picked != null && mounted) setState(() => _values[f.key] = formValueToStore(f, picked));
          },
        );
      case FormFieldKind.time:
        final hm = parseFormTime(_values[f.key]);
        final time = hm == null
            ? null
            : TimeOfDay(hour: int.parse(hm.substring(0, 2)), minute: int.parse(hm.substring(3)));
        return FieldPickerField(
          label: label,
          required: f.required,
          helper: help,
          icon: FieldIcons.clock,
          valueText: time?.format(context),
          placeholder: context.ui(ReportText.pickSelect),
          onTap: () async {
            final picked = await showFieldTimePicker(
              context,
              initial: time,
              title: context.ui(ReportText.pickTime),
              cancelLabel: context.ui(ReportText.cancel),
              selectLabel: context.ui(ReportText.pickSelect),
            );
            if (picked != null && mounted) {
              setState(() => _values[f.key] =
                  '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}');
            }
          },
        );
      case FormFieldKind.text:
      case FormFieldKind.number:
      case FormFieldKind.phone:
        final digits = f.kind != FormFieldKind.text;
        return FieldInput(
          label: label,
          required: f.required,
          helper: help,
          placeholder: _t(f.placeholder),
          suffix: f.unit,
          controller: _controller(f),
          keyboardType: switch (f.kind) {
            FormFieldKind.number => TextInputType.number,
            FormFieldKind.phone => TextInputType.phone,
            _ => f.unit != null ? const TextInputType.numberWithOptions(decimal: true, signed: true) : TextInputType.text,
          },
          inputFormatters: digits ? [FilteringTextInputFormatter.digitsOnly] : null,
          maxLength: f.kind == FormFieldKind.phone ? 10 : null,
          onChanged: (v) => setState(() => _values[f.key] = v),
        );
    }
  }

  Widget _group(FormGroupDef g, bool first) {
    final missing = _missing(g.fields);
    final fields = g.visibleFields.toList();
    return FieldSectionCard(
      icon: FieldIcons.clipboardList,
      title: context.translate(g.title),
      description: _t(g.description),
      collapsible: true,
      initiallyOpen: first,
      trailing: missing > 0
          ? FieldChip(context.uiArgs(ReportText.toFill, {'n': missing}), tone: FieldChipTone.warning)
          : null,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (var i = 0; i < fields.length; i++) ...[
            if (i > 0) const SizedBox(height: FieldSpace.s4),
            _field(fields[i]),
          ],
        ],
      ),
    );
  }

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
    final form = _form;
    final groups = form?.schema.groups.where((g) => g.visibleFields.isNotEmpty).toList() ?? const <FormGroupDef>[];
    final required = form?.schema.fields.where((f) => f.required).length ?? 0;
    final missing = form == null ? 0 : _missing(form.schema.fields);
    // With no required field, progress follows how many fields are filled.
    final visible = form?.schema.fields.where((f) => f.visible).toList() ?? const <FormFieldDef>[];
    final progress = required > 0
        ? (required - missing) / required
        : visible.isEmpty
        ? 0.0
        : visible.where((f) => isFormValueFilled(_values[f.key])).length / visible.length;

    return FieldPageScaffold(
      header: header,
      bottomNav: appBottomNav(context, AppNavTab.installations),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FieldPageTitle(
            widget.form.title,
            onBack: () => context.router.maybePop(),
            backLabel: context.ui(ShellText.back),
          ),
          const SizedBox(height: FieldSpace.s4),
          if (_loading)
            const Padding(padding: EdgeInsets.all(FieldSpace.s8), child: Center(child: FieldSpinner()))
          else if (form == null)
            FieldNotice(context.ui(ReportText.formMissing), tone: FieldTone.warning)
          else ...[
            FieldProgressBar(value: progress.clamp(0, 1).toDouble(), caption: context.ui(ReportText.completed)),
            const SizedBox(height: FieldSpace.s4),
            for (var i = 0; i < groups.length; i++) ...[
              if (i > 0) const SizedBox(height: FieldSpace.s3),
              _group(groups[i], i == 0),
            ],
            const SizedBox(height: FieldSpace.s6),
            FieldButton(
              label: context.ui(widget.next.isEmpty ? ReportText.save : ReportText.saveNext),
              size: FieldButtonSize.md,
              fullWidth: true,
              processing: _saving,
              onPressed: missing == 0 && !_saving ? _save : null,
            ),
          ],
        ],
      ),
    );
  }
}
