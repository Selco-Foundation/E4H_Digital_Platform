/// Reads an MDMS BOM form (the schema the old dynamic form page renders,
/// after `transformSelcoFormMdmsDocToSchema`) into groups of fields for the
/// new form renderer, and converts values the way the old forms engine
/// stored them.
library;

import 'package:digit_forms_engine/utils/utils.dart' show evaluateVisibilityExpression;
import 'package:intl/intl.dart';

enum FormFieldKind { text, number, phone, dropdown, multiSelect, date, time, checkbox }

/// A field rule from the form's `validations` (old engine: minLength,
/// maxLength, min, max, pattern), with the message key the form gives.
class FormRuleDef {
  const FormRuleDef(this.type, this.value, this.message);

  final String type;
  final dynamic value;
  final String? message;
}

class FormOptionDef {
  const FormOptionDef(this.code, this.name);

  final String code;
  final String name;
}

class FormFieldDef {
  FormFieldDef({
    required this.key,
    required this.kind,
    required this.label,
    required this.required,
    required this.visible,
    required this.defaultValue,
    this.help,
    this.placeholder,
    this.options = const [],
    this.unit,
    this.page = '',
    this.visibleWhen,
    this.readOnly = false,
    this.otherFor,
    this.rules = const [],
    this.integer = false,
    this.allowFuture = false,
  });

  /// A date that may be after today (next service, expiry…). Recording
  /// dates and the like can't be.
  final bool allowFuture;

  /// Shown but not editable (assessment facility details).
  final bool readOnly;

  /// Assessment "Other" box: shown only while the field [otherFor] on the
  /// same page has OTHER among its choices.
  final String? otherFor;

  /// The other `validations` rules besides required.
  final List<FormRuleDef> rules;

  /// Schema type integer (length rules do not apply, as in the old engine).
  final bool integer;

  /// MDMS fieldName: the key the value is saved under.
  final String key;
  final FormFieldKind kind;
  final String label;
  final String? help;
  final String? placeholder;

  /// Only `validations: [{type: required}]` counts, as in the old engine
  /// (the plain `required: true` flag was never applied).
  final bool required;

  /// False for hidden fields and read-only unit fields: not drawn, but their
  /// value is kept and saved.
  final bool visible;
  final dynamic defaultValue;
  final List<FormOptionDef> options;

  /// Unit from the read-only "UOM" field right after this one (V, A, Hz…).
  String? unit;

  /// Page key; visibility expressions name fields as `page.field`.
  final String page;

  /// MDMS `visibilityCondition.expression` of the field or its page: shown
  /// only while it holds (the old engine's rule). Null: always shown.
  final String? visibleWhen;
}

class FormGroupDef {
  FormGroupDef({required this.title, this.description, required this.fields});

  final String title;
  final String? description;
  final List<FormFieldDef> fields;

  Iterable<FormFieldDef> get visibleFields => fields.where((f) => f.visible);
}

class FormSchemaDef {
  const FormSchemaDef({required this.name, required this.groups});

  final String name;
  final List<FormGroupDef> groups;

  Iterable<FormFieldDef> get fields => groups.expand((g) => g.fields);

  /// Pages in order; inside a page, a field with `section` starts a new group
  /// (one card). The first group of a page takes the page's label.
  /// [showReadOnly]: read-only fields are drawn (disabled) instead of kept
  /// hidden, as the assessment form showed them; unit fields stay units.
  factory FormSchemaDef.fromTransformed(Map<String, dynamic> schema, {bool showReadOnly = false}) {
    final groups = <FormGroupDef>[];
    final pages = _ordered(schema['pages']);
    for (final page in pages) {
      final pageKey = _str(page['page'] ?? page['name']);
      final pageWhen = _expression(page['visibilityCondition']);
      final props = _ordered(page['properties']);
      FormGroupDef? current;
      FormFieldDef? lastVisible;
      for (final p in props) {
        final key = _str(p['fieldName']);
        if (key.isEmpty || p['deleteFlag'] == true) continue;
        var section = _str(p['section']);
        var label = _str(p['label']);
        // A field with no label whose section has two lines ("Performance and
        // Preventive Maintenance \nBattery Bank Voltage"): the last line is the
        // field's own heading, the rest the group's.
        final cut = section.lastIndexOf('\n');
        if (label.isEmpty && cut > 0 && section.substring(cut + 1).trim().isNotEmpty) {
          label = section.substring(cut + 1).trim();
          section = section.substring(0, cut).trim();
        }
        // A field repeating its group's section stays in that group (forms
        // list "Orientation Checklist" on every question of the section).
        if (current == null || (section.isNotEmpty && section != current.title)) {
          current = FormGroupDef(
            title: section.isNotEmpty ? section : _str(page['label']),
            description: _blank(section.isNotEmpty ? p['sectionDescription'] : page['description']),
            fields: [],
          );
          groups.add(current);
          lastVisible = null;
        }
        final readOnly = p['readOnly'] == true;
        final displayOnly = p['displayOnly'] == true;
        final isUnit = readOnly && (label.toUpperCase() == 'UOM' || key.toLowerCase().endsWith('_uom'));
        if (isUnit && lastVisible != null && _blank(p['value']) != null) {
          lastVisible.unit = p['value'].toString();
        }
        final hidden = p['hidden'] == true;
        final when = [pageWhen, _expression(p['visibilityCondition'] ?? (p['conditions'] as Map?)?['visibilityCondition'])]
            .whereType<String>()
            .toList();
        final schemaCode = _str(p['schemaCode']);
        const otherPrefix = 'ASSESSMENT_OTHER_FOR:';
        final field = FormFieldDef(
          readOnly: readOnly || displayOnly,
          otherFor: schemaCode.startsWith(otherPrefix) ? schemaCode.substring(otherPrefix.length) : null,
          rules: [
            for (final r in (p['validations'] as List?) ?? const [])
              if (r is Map && _str(r['type']).isNotEmpty && _str(r['type']) != 'required')
                FormRuleDef(_str(r['type']), r['value'], _blank(r['message'])),
          ],
          integer: _str(p['type']).toLowerCase() == 'integer',
          page: pageKey,
          visibleWhen: when.isEmpty ? null : when.map((e) => '($e)').join(' && '),
          key: key,
          kind: _kind(p),
          allowFuture: _allowsFuture(key, label),
          label: label,
          help: _blank(p['helpText']) ?? _blank(p['tooltip']),
          placeholder: _blank(p['innerLabel']),
          required: !hidden && !readOnly && _requiredRule(p['validations']),
          visible: !hidden && !isUnit && (!readOnly || showReadOnly),
          defaultValue: _blank(p['value']) == null ? null : p['value'],
          options: [
            for (final e in (p['enums'] as List?) ?? const [])
              if (e is Map && _str(e['code']).isNotEmpty) FormOptionDef(_str(e['code']), _str(e['name'] ?? e['code'])),
          ],
        );
        if (field.kind == FormFieldKind.number && field.unit == null) {
          final m = RegExp(r'\(([^()]{1,12})\)\s*$').firstMatch(label);
          if (m != null) field.unit = m[1]!.trim();
        }
        current.fields.add(field);
        if (field.visible) lastVisible = field;
      }
    }
    return FormSchemaDef(name: _str(schema['name']), groups: groups);
  }

  static FormFieldKind _kind(Map p) {
    final format = _str(p['format']).toLowerCase();
    // A yes/no question (AMC checklist: type boolean, format checkbox).
    if (_str(p['type']).toLowerCase() == 'boolean' || format == 'checkbox') return FormFieldKind.checkbox;
    if (p['isMultiSelect'] == true && (p['enums'] as List?)?.isNotEmpty == true) return FormFieldKind.multiSelect;
    if ((p['enums'] as List?)?.isNotEmpty == true || format == 'dropdown' || format == 'select' || format == 'radio') {
      return FormFieldKind.dropdown;
    }
    switch (format) {
      case 'date':
      case 'dob':
        return FormFieldKind.date;
      case 'time':
        return FormFieldKind.time;
      case 'tel':
      case 'mobilenumber':
        return FormFieldKind.phone;
    }
    final key = _str(p['fieldName']).toLowerCase();
    final label = _str(p['label']).toLowerCase();
    // Contact numbers come as plain text in some forms ("Service person
    // contact no"). Only a name that IS a number counts: "mobile" inside a
    // name (BOM "Mobile Charging with USB port", mobile_charging_qty) is not
    // a phone number, and checking it as one blocked Save.
    if (RegExp(r'(^|_)(mobile|phone)(_?(no|num|number))?$|contact_?(no|num|number)$').hasMatch(key) ||
        RegExp(r'\b(mobile|phone|contact) ?(no|number)\b|\b(mobile|phone)$').hasMatch(label)) {
      return FormFieldKind.phone;
    }
    final type = _str(p['type']).toLowerCase();
    if (type == 'integer' || format == 'numeric') return FormFieldKind.number;
    // Quantities are whole numbers even where the form types them as text.
    if (key.endsWith('_qty') || key.endsWith('_quantity') || label.startsWith('quantity')) return FormFieldKind.number;
    return FormFieldKind.text;
  }

  static bool _allowsFuture(String key, String label) =>
      RegExp(r'(next|due|expiry|expire|valid|schedul|planned)').hasMatch('${key.toLowerCase()} ${label.toLowerCase()}');

  static String? _expression(Object? node) {
    final e = node is Map ? node['expression'] : node;
    return _blank(e);
  }

  static bool _requiredRule(Object? rules) =>
      rules is List && rules.any((r) => r is Map && r['type'] == 'required' && r['value'] != false);

  /// Pages / properties come as a map (transformed) or a list (raw MDMS);
  /// both are sorted by `order`, keeping the original order for ties.
  static List<Map<String, dynamic>> _ordered(Object? node) {
    final items = <Map<String, dynamic>>[
      if (node is Map)
        for (final v in node.values)
          if (v is Map) Map<String, dynamic>.from(v),
      if (node is List)
        for (final v in node)
          if (v is Map) Map<String, dynamic>.from(v),
    ];
    final indexed = items.indexed.toList()
      ..sort((a, b) {
        final c = _order(a.$2).compareTo(_order(b.$2));
        return c != 0 ? c : a.$1.compareTo(b.$1);
      });
    return [for (final e in indexed) e.$2];
  }

  static num _order(Map m) => num.tryParse(_str(m['order'])) ?? 0;
}

String _str(Object? v) => (v ?? '').toString().trim();
String? _blank(Object? v) => _str(v).isEmpty ? null : _str(v);

/// The value shown in the form: the saved value if there is one, else the
/// form's default, as the old page did.
dynamic initialFormValue(FormFieldDef f, Map<String, dynamic> saved) =>
    saved.containsKey(f.key) ? saved[f.key] : f.defaultValue;

/// Saved values as the old engine stored them: numbers as int, dates as
/// yyyy-MM-dd, times as HH:mm, blank as null.
dynamic formValueToStore(FormFieldDef f, Object? value) {
  if (value == null) return null;
  if (value is String && value.trim().isEmpty) return null;
  switch (f.kind) {
    case FormFieldKind.number:
      if (value is num) return value.toInt();
      return int.tryParse(value.toString().trim()) ?? value.toString().trim();
    case FormFieldKind.date:
      final d = value is DateTime ? value : DateTime.tryParse(value.toString());
      if (d == null) return value;
      return '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
    case FormFieldKind.time:
      return parseFormTime(value) ?? value;
    case FormFieldKind.checkbox:
      return isFormChecked(value);
    default:
      return value is String ? value.trim() : value;
  }
}

/// HH:mm from "H:mm", "HH:mm:ss" or an ISO timestamp; null when invalid.
String? parseFormTime(Object? value) {
  final m = RegExp(r'(?:^|[T ])(\d{1,2}):(\d{2})').firstMatch(value?.toString().trim() ?? '');
  if (m == null) return null;
  final h = int.parse(m[1]!);
  final min = int.parse(m[2]!);
  if (h > 23 || min > 59) return null;
  return '${h.toString().padLeft(2, '0')}:${min.toString().padLeft(2, '0')}';
}

/// A checkbox value as a bool (saved as true / false, or "true").
bool isFormChecked(Object? v) => v == true || v?.toString().trim().toLowerCase() == 'true';

/// Whether a field counts as filled for "required".
bool isFormValueFilled(Object? v) => v != null && v.toString().trim().isNotEmpty;

/// Values as visibility expressions read them: `page.field` → value ('' when
/// empty), as the old engine's evaluation context.
Map<String, dynamic> formVisibilityContext(FormSchemaDef schema, Map<String, dynamic> values) => {
  for (final f in schema.fields) '${f.page}.${f.key}': values[f.key] ?? '',
};

/// Whether [f] is shown now. A field whose condition fails is hidden and not
/// required; an expression that can't be read keeps the field shown.
bool formFieldShown(FormFieldDef f, Map<String, dynamic> context) {
  if (!f.visible) return false;
  final other = f.otherFor;
  if (other != null) {
    return formChoices(context['${f.page}.$other']).map((e) => e.toUpperCase()).contains('OTHER');
  }
  final e = f.visibleWhen;
  if (e == null) return true;
  try {
    return evaluateVisibilityExpression(e, context);
  } catch (_) {
    return true;
  }
}

/// A saved value as read-only text: dropdowns show the option's name, dates
/// and times are formatted, a unit follows the value, empty shows a dash.
/// (A checkbox is shown as a greyed-out tick box, see FormValuesView.)
String formValueText(FormFieldDef f, Map<String, dynamic> values, String Function(String) translate) {
  final v = initialFormValue(f, values);
  if (!isFormValueFilled(v)) return '—';
  switch (f.kind) {
    case FormFieldKind.dropdown:
      final code = v.toString();
      final o = f.options.where((o) => o.code == code).firstOrNull;
      return translate(o?.name ?? code);
    case FormFieldKind.multiSelect:
      return formChoices(v)
          .map((c) => translate(f.options.where((o) => o.code == c).firstOrNull?.name ?? c))
          .join(', ');
    case FormFieldKind.date:
      final d = v is DateTime ? v : DateTime.tryParse(v.toString());
      return d == null ? v.toString() : DateFormat('d MMMM y').format(d);
    case FormFieldKind.time:
      return parseFormTime(v) ?? v.toString();
    default:
      final unit = f.unit;
      return unit == null || unit.isEmpty ? v.toString() : '$v $unit';
  }
}

/// A multi-select value as its codes: the old engine kept "A.B", drafts
/// keep a list.
List<String> formChoices(Object? v) {
  final parts = v is List ? v.map((e) => '$e') : (v?.toString() ?? '').split('.');
  return [for (final p in parts) if (p.trim().isNotEmpty) p.trim()];
}

/// The first rule [value] breaks (old engine: length rules skip integer
/// fields; every rule passes an empty value), as its message key, or
/// `FIELD_VALIDATION_ERROR` when the rule has no message. Null: no error.
String? formRuleError(FormFieldDef f, Object? value) {
  final text = value?.toString() ?? '';
  if (text.trim().isEmpty) return null;
  for (final r in f.rules) {
    final n = num.tryParse('${r.value}');
    final broken = switch (r.type) {
      'minLength' => !f.integer && n != null && text.length < n,
      'maxLength' => !f.integer && n != null && text.length > n,
      'min' || 'minValue' => n != null && (num.tryParse(text) ?? n) < n,
      'max' || 'maxValue' => n != null && (num.tryParse(text) ?? n) > n,
      'pattern' => _patternBroken(r.value, text),
      _ => false,
    };
    if (broken) return r.message ?? 'FIELD_VALIDATION_ERROR';
  }
  return null;
}

bool _patternBroken(Object? rule, String text) {
  final source = rule is List ? (rule.isEmpty ? null : '${rule.first}') : rule?.toString();
  if (source == null || source.isEmpty) return false;
  try {
    return !RegExp(source).hasMatch(text);
  } catch (_) {
    return false;
  }
}

/// A 10-digit Indian mobile number (starts 6–9).
bool isValidMobile(String text) => RegExp(r'^[6-9]\d{9}$').hasMatch(text.trim());

/// Form titles as MDMS writes them, tidied for display: spaces collapsed,
/// "DC -DC" joined, a dangling " -" dropped.
String tidyFormTitle(String text) {
  var t = text.replaceAll(RegExp(r'\s+'), ' ').trim();
  t = t.replaceAllMapped(RegExp(r'(\w) -(\w)'), (m) => '${m[1]}-${m[2]}');
  t = t.replaceAll(RegExp(r'[\s\-–:]+$'), '');
  return t;
}

/// "Checklist during scheduled service visit: 1. Solar Panels" -> the heading
/// and the item, so the card title is the item and the heading its line above.
(String? heading, String title) splitNumberedTitle(String text) {
  final m = RegExp(r'^(.+?):\s*(\d+\.\s*.+)$').firstMatch(text);
  if (m == null) return (null, text);
  return (m[1]!.trim(), m[2]!.trim());
}
