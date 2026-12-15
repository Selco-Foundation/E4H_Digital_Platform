/// Reads an MDMS BOM form (the schema the old dynamic form page renders,
/// after `transformSelcoFormMdmsDocToSchema`) into groups of fields for the
/// new form renderer, and converts values the way the old forms engine
/// stored them.
library;

enum FormFieldKind { text, number, phone, dropdown, date, time }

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
  });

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
  factory FormSchemaDef.fromTransformed(Map<String, dynamic> schema) {
    final groups = <FormGroupDef>[];
    final pages = _ordered(schema['pages']);
    for (final page in pages) {
      final props = _ordered(page['properties']);
      FormGroupDef? current;
      FormFieldDef? lastVisible;
      for (final p in props) {
        final key = _str(p['fieldName']);
        if (key.isEmpty || p['deleteFlag'] == true) continue;
        final section = _str(p['section']);
        if (current == null || section.isNotEmpty) {
          current = FormGroupDef(
            title: section.isNotEmpty ? section : _str(page['label']),
            description: _blank(section.isNotEmpty ? p['sectionDescription'] : page['description']),
            fields: [],
          );
          groups.add(current);
          lastVisible = null;
        }
        final label = _str(p['label']);
        final readOnly = p['readOnly'] == true;
        final isUnit = readOnly && (label.toUpperCase() == 'UOM' || key.toLowerCase().endsWith('_uom'));
        if (isUnit && lastVisible != null && _blank(p['value']) != null) {
          lastVisible.unit = p['value'].toString();
        }
        final hidden = p['hidden'] == true;
        final field = FormFieldDef(
          key: key,
          kind: _kind(p),
          label: label,
          help: _blank(p['helpText']) ?? _blank(p['tooltip']),
          placeholder: _blank(p['innerLabel']),
          required: !hidden && !readOnly && _requiredRule(p['validations']),
          visible: !hidden && !readOnly,
          defaultValue: _blank(p['value']) == null ? null : p['value'],
          options: [
            for (final e in (p['enums'] as List?) ?? const [])
              if (e is Map && _str(e['code']).isNotEmpty) FormOptionDef(_str(e['code']), _str(e['name'] ?? e['code'])),
          ],
        );
        current.fields.add(field);
        if (field.visible) lastVisible = field;
      }
    }
    return FormSchemaDef(name: _str(schema['name']), groups: groups);
  }

  static FormFieldKind _kind(Map p) {
    final format = _str(p['format']).toLowerCase();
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
    final type = _str(p['type']).toLowerCase();
    if (type == 'integer' || format == 'numeric') return FormFieldKind.number;
    return FormFieldKind.text;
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

/// Whether a field counts as filled for "required".
bool isFormValueFilled(Object? v) => v != null && v.toString().trim().isNotEmpty;
