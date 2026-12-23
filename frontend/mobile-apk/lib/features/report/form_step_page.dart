import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';

import '../../blocs/activity_facility/activity_facility.dart';
import '../../repositories/dynamic_form_repo.dart';
import '../../router/app_router.dart';
import '../../utils/extensions.dart';
import '../i18n/report_text.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import '../shell/app_languages.dart';
import '../shell/bottom_nav.dart';
import '../shell/side_menu.dart';
import '../shell/user_modules.dart';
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
    this.backend,
    this.navTab = AppNavTab.installations,
  });

  final FormStepRef form;
  final String activityFacilityId;
  final String userType;

  /// The forms after this one: "Save and next" opens the first, the last
  /// form's "Save" goes back to the hub.
  final List<FormStepRef> next;

  /// Load / save of another kind of form (AMC visit); null: the
  /// installation form [form] through [FormStore]. Save then pops `true`.
  final FormBackend? backend;

  /// Bottom bar tab to highlight; null highlights none (assessment), and an
  /// assessment-only user gets no bottom bar.
  final AppNavTab? navTab;

  @override
  State<FormStepPage> createState() => _FormStepPageState();
}

class _FormStepPageState extends State<FormStepPage> {
  late final FormStore _store;
  LoadedForm? _form;
  bool _loading = true;
  bool _saving = false;
  final Map<String, dynamic> _values = {};

  /// Saved before this visit: Save then returns to the hub (final prototype).
  bool _wasDone = false;
  final Map<String, TextEditingController> _text = {};
  String? _error;

  bool get _readOnly => widget.backend?.readOnly ?? false;
  bool get _rules => widget.backend?.checkRules ?? false;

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
    final backend = widget.backend;
    final form = backend != null
        ? await backend.load()
        : await _store.load(
          schemaName: widget.form.schemaName,
          activityFacilityId: widget.activityFacilityId,
          userType: widget.userType,
        );
    final wasDone = backend == null &&
        await BomRepository().hasBomForSchema(
          isar: context.read<ActivityFacilityBloc>().isar,
          projectId: widget.activityFacilityId,
          schemaKey: widget.form.schemaName,
        );
    if (!mounted) return;
    setState(() {
      _wasDone = wasDone;
      _form = form;
      _values
        ..clear()
        ..addAll(form?.values ?? const {});
      _loading = false;
    });
  }

  TextEditingController _controller(FormFieldDef f) =>
      _text.putIfAbsent(f.key, () => TextEditingController(text: _values[f.key]?.toString() ?? ''));

  /// Visibility conditions read the current values.
  Map<String, dynamic> get _ctx =>
      _form == null ? const {} : formVisibilityContext(_form!.schema, _values);

  bool _shown(FormFieldDef f, Map<String, dynamic> ctx) => formFieldShown(f, ctx);

  /// The rule [f]'s value breaks, as a message key (null: none). A mobile
  /// number is always checked, whatever the form's rules say.
  String? _ruleError(FormFieldDef f) {
    if (f.readOnly) return null;
    final v = _values[f.key]?.toString() ?? '';
    if (f.kind == FormFieldKind.phone && v.trim().isNotEmpty && !isValidMobile(v)) return _invalidMobile;
    // A reading with a unit (V, kW, …) must be a number (final prototype).
    if (f.kind == FormFieldKind.text && f.unit != null && v.trim().isNotEmpty && double.tryParse(v.trim()) == null) {
      return _invalidNumber;
    }
    return _rules ? formRuleError(f, _values[f.key]) : null;
  }

  static const _invalidMobile = '\u0000mobile';
  static const _invalidNumber = '\u0000number';

  /// A required checkbox must be ticked; other fields must not be blank.
  bool _answered(FormFieldDef f) =>
      f.kind == FormFieldKind.checkbox ? isFormChecked(_values[f.key]) : isFormValueFilled(_values[f.key]);

  /// Fields still to fill or to correct. A read-only form has none.
  int _missing(Iterable<FormFieldDef> fields) {
    if (_readOnly) return 0;
    final ctx = _ctx;
    return fields
        .where(
          (f) =>
              _shown(f, ctx) &&
              ((f.required && !f.readOnly && !_answered(f)) || _ruleError(f) != null),
        )
        .length;
  }

  /// Values to save: a field hidden by its condition goes back to the form's
  /// default when it has one (the old engine did the same).
  Map<String, dynamic> _valuesToSave(LoadedForm form) {
    final ctx = _ctx;
    return {
      ..._values,
      for (final f in form.schema.fields)
        if (f.visible && f.visibleWhen != null && !_shown(f, ctx) && f.defaultValue != null) f.key: f.defaultValue,
    };
  }

  Future<void> _save() async {
    final form = _form;
    if (form == null || _saving) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final backend = widget.backend;
      if (backend != null) {
        try {
          await backend.save(form, _valuesToSave(form));
        } on FormSaveError catch (e) {
          // Shown above the form; a sent form kept as a draft turns read-only.
          if (mounted) setState(() => _error = context.translate(e.message));
          return;
        }
        if (mounted) await context.router.maybePop(true);
        return;
      }
      await _store.save(
        form: form,
        schemaName: widget.form.schemaName,
        activityFacilityId: widget.activityFacilityId,
        userType: widget.userType,
        values: _valuesToSave(form),
      );
      if (!mounted) return;
      if (_wasDone) {
        showFieldToast(context, title: context.uiArgs(ReportText.pageSaved, {'page': widget.form.title}), tone: FieldTone.success);
        await context.router.maybePop(true);
      } else if (widget.next.isNotEmpty) {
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

  String? _t(String? key) => key == null || key.isEmpty ? null : tidyFormTitle(context.translate(key));

  Widget _field(FormFieldDef f) {
    final label = _t(f.label);
    final help = _t(f.help);
    final ruleKey = _ruleError(f);
    final error = ruleKey == null
        ? null
        : ruleKey == _invalidMobile
        ? context.ui(ReportText.invalidMobile)
        : ruleKey == _invalidNumber
        ? context.ui(ReportText.enterANumber)
        : context.translate(ruleKey);
    if ((_readOnly || f.readOnly) && f.kind == FormFieldKind.checkbox) {
      // Old engine: a read-only tick box, ticked or not.
      return FieldCheckbox(label: label ?? f.key, value: isFormChecked(_values[f.key]), onChanged: null);
    }
    if (_readOnly || f.readOnly) {
      return FieldInput(
        key: ValueKey('ro-${f.key}'),
        label: label,
        helper: help,
        enabled: false,
        initialValue: formValueText(f, _values, context.translate),
      );
    }
    switch (f.kind) {
      case FormFieldKind.checkbox:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            FieldCheckbox(
              label: label ?? f.key,
              value: isFormChecked(_values[f.key]),
              onChanged: (v) => setState(() => _values[f.key] = v),
            ),
            if (help != null || error != null) ...[
              const SizedBox(height: FieldSpace.s1),
              FieldHelperText(helper: help, error: error),
            ],
          ],
        );
      case FormFieldKind.multiSelect:
        final picked = formChoices(_values[f.key]);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (label != null) ...[FieldLabel(label, required: f.required), const SizedBox(height: FieldSpace.s1)],
            for (final o in f.options)
              FieldCheckbox(
                dense: true,
                label: context.translate(o.name),
                value: picked.contains(o.code),
                onChanged: (v) => setState(() {
                  final next = [...picked]..remove(o.code);
                  if (v) next.add(o.code);
                  // Kept as the old engine kept it: codes joined by '.'.
                  _values[f.key] = next.join('.');
                }),
              ),
            if (help != null || error != null) ...[
              const SizedBox(height: FieldSpace.s1),
              FieldHelperText(helper: help, error: error),
            ],
          ],
        );
      case FormFieldKind.dropdown:
        final value = _values[f.key]?.toString();
        final options = [for (final o in f.options) FieldOption(o.code, context.translate(o.name))];
        // A saved value missing from today's list still shows (old engine did the same).
        if (value != null && value.isNotEmpty && !options.any((o) => o.value == value)) {
          options.add(FieldOption(value, context.translate(value)));
        }
        // Final prototype: a two-choice question (Yes / No, Enabled /
        // Disabled) is a row of radio buttons; longer lists stay a dropdown.
        if (options.length == 2) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (label != null) ...[FieldLabel(label, required: f.required), const SizedBox(height: FieldSpace.s1)],
              Wrap(
                spacing: FieldSpace.s8,
                runSpacing: FieldSpace.s2,
                children: [
                  for (final o in options)
                    FieldRadio<String>(
                      dense: true,
                      value: o.value,
                      groupValue: value,
                      label: o.label,
                      onChanged: (v) => setState(() => _values[f.key] = v),
                    ),
                ],
              ),
              if (help != null || error != null) ...[
                const SizedBox(height: FieldSpace.s1),
                FieldHelperText(helper: help, error: error),
              ],
            ],
          );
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
              // Recording dates can't be in the future.
              lastDate: f.allowFuture ? DateTime(2100) : DateUtils.dateOnly(DateTime.now()),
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
          placeholder: _t(f.placeholder) ??
              context.ui(switch (f.kind) {
                FormFieldKind.phone => ReportText.enterMobile,
                FormFieldKind.number => ReportText.enterNumber,
                _ => ReportText.enterValue,
              }),
          suffix: f.unit,
          controller: _controller(f),
          keyboardType: switch (f.kind) {
            FormFieldKind.number => TextInputType.number,
            FormFieldKind.phone => TextInputType.phone,
            _ => f.unit != null ? const TextInputType.numberWithOptions(decimal: true, signed: true) : TextInputType.text,
          },
          error: error,
          inputFormatters: digits ? [FilteringTextInputFormatter.digitsOnly] : null,
          maxLength: f.kind == FormFieldKind.phone ? 10 : null,
          onChanged: (v) => setState(() => _values[f.key] = v),
        );
    }
  }

  Widget _group(FormGroupDef g, bool first) {
    final missing = _missing(g.fields);
    final ctx = _ctx;
    final fields = g.visibleFields.where((f) => _shown(f, ctx)).toList();
    final (heading, title) = splitNumberedTitle(tidyFormTitle(context.translate(g.title)));
    final description = [heading, _t(g.description)].whereType<String>().join('\n');
    return FieldSectionCard(
      icon: FieldIcons.clipboardList,
      title: title,
      description: description.isEmpty ? null : description,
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
    final ctx = _ctx;
    final groups =
        form?.schema.groups.where((g) => g.visibleFields.any((f) => _shown(f, ctx))).toList() ??
        const <FormGroupDef>[];
    final required = form?.schema.fields.where((f) => f.required && !f.readOnly && _shown(f, ctx)).length ?? 0;
    final missing = form == null ? 0 : _missing(form.schema.fields);
    // Progress is how much of the form is filled: the required fields when
    // they are most of the form, else every field. A long form whose only
    // required field has a default (AMC "faults observed") no longer opens
    // at 100% with everything blank.
    final visible =
        form?.schema.fields.where((f) => _shown(f, ctx) && !f.readOnly).toList() ?? const <FormFieldDef>[];
    final filledShare =
        visible.isEmpty ? 0.0 : visible.where((f) => isFormValueFilled(_values[f.key])).length / visible.length;
    final progress = required > 0 && required * 2 >= visible.length
        ? (required - missing) / required
        : filledShare;

    return FieldPageScaffold(
      header: header,
      bottomNav: widget.navTab == null && UserModules.of(context).assessmentOnly
          ? null
          : appBottomNav(context, widget.navTab),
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
            if (_error != null) ...[FieldNotice(_error!, tone: FieldTone.error), const SizedBox(height: FieldSpace.s4)],
            if (!_readOnly) ...[
              FieldProgressBar(value: progress.clamp(0, 1).toDouble(), caption: context.ui(ReportText.completed)),
              const SizedBox(height: FieldSpace.s4),
            ],
            for (var i = 0; i < groups.length; i++) ...[
              if (i > 0) const SizedBox(height: FieldSpace.s3),
              _group(groups[i], i == 0),
            ],
            const SizedBox(height: FieldSpace.s6),
            FieldButton(
              label: widget.backend?.saveLabel != null
                  ? context.translate(widget.backend!.saveLabel!)
                  : context.ui(_wasDone || widget.next.isEmpty || widget.backend != null ? ReportText.save : ReportText.saveNext),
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
