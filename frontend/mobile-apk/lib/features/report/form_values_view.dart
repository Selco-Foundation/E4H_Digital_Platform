import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';

import '../../utils/extensions.dart';
import 'form_schema.dart';

/// A saved form's answers, read-only: label and value rows, and a yes/no
/// question as a greyed-out tick box (ticked or not), as the old engine's
/// read-only form showed it.
class FormValuesView extends StatelessWidget {
  const FormValuesView({super.key, required this.fields, required this.values});

  final Iterable<FormFieldDef> fields;
  final Map<String, dynamic> values;

  @override
  Widget build(BuildContext context) {
    String label(FormFieldDef f) =>
        f.label.isEmpty ? f.key : context.translate(f.label);
    final children = <Widget>[];
    var rows = <(String, String)>[];
    void flush() {
      if (rows.isEmpty) return;
      children.add(FieldKeyValues(rows));
      rows = [];
    }

    for (final f in fields) {
      if (f.kind == FormFieldKind.checkbox) {
        flush();
        children.add(
          FieldCheckbox(
            dense: true,
            label: label(f),
            value: isFormChecked(initialFormValue(f, values)),
            onChanged: null,
          ),
        );
      } else {
        rows.add((label(f), formValueText(f, values, context.translate)));
      }
    }
    flush();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: children,
    );
  }
}
