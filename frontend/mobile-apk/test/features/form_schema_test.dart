import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:selco/features/report/form_schema.dart';
import 'package:selco/utils/utils.dart';

/// Three real MDMS BOM forms (common-masters.BOMFormSchema).
FormSchemaDef _form(String name) {
  final docs = jsonDecode(File('test/fixtures/bom_forms_sample.json').readAsStringSync()) as List;
  final doc = docs.cast<Map<String, dynamic>>().firstWhere((d) => d['data']['name'] == name);
  return FormSchemaDef.fromTransformed(transformSelcoFormMdmsDocToSchema(doc));
}

void main() {
  test('BOM form: one card per item, hidden description kept but not shown', () {
    final f = _form('AssetForm.DC_BOM_Solar');
    final titles = f.groups.map((g) => g.title).toList();
    expect(titles.take(3), ['Module Mounting structure (MMS)', 'Solar Charge Controller (CCU)', 'DC -DC Converter']);
    final mms = f.groups.first;
    expect(mms.visibleFields.map((x) => x.key), ['mms_make', 'mms_capacity', 'mms_qty']);
    expect(mms.fields.map((x) => x.key), contains('mms_description'));
    expect(mms.fields.first.kind, FormFieldKind.dropdown);
    expect(mms.fields.first.options, isNotEmpty);
    expect(mms.fields[2].kind, FormFieldKind.number);
    expect(mms.fields[1].help, 'measured in Set');
    // Every field of the form is kept for saving.
    expect(f.fields.length, 68);
  });

  test('System form: units come from the UOM field, date/time and required rules', () {
    final f = _form('AssetForm.DC_BOM_system');
    final all = {for (final x in f.fields) x.key: x};
    expect(all['dc_date_of_recording']!.kind, FormFieldKind.date);
    expect(all['dc_date_of_recording']!.required, isTrue);
    expect(all['dc_time_of_recording']!.kind, FormFieldKind.time);
    expect(all['dc_off_vmp_rn_string1_mv']!.unit, 'V');
    expect(all['dc_off_vmp_rn_string1_uom']!.visible, isFalse);
    expect(all['dc_off_vmp_rn_array_mv']!.required, isTrue);
    expect(f.groups.first.title, 'SYSTEM FUNCTIONALITY PARAMETERS');
    expect(f.groups[1].title, 'Array Details');
  });

  test('RMS form: phone and the plain required flag is ignored like the old engine', () {
    final f = _form('AssetForm.RMS_COMMON_BOM_rms');
    final all = {for (final x in f.fields) x.key: x};
    expect(all['rms_installer_mobile']!.kind, FormFieldKind.phone);
    expect(all['rms_installation_date']!.kind, FormFieldKind.date);
    expect(all['rms_ip_mac_id']!.required, isFalse);
  });

  test('values are stored like the old engine', () {
    final number = FormFieldDef(key: 'q', kind: FormFieldKind.number, label: '', required: false, visible: true, defaultValue: null);
    final date = FormFieldDef(key: 'd', kind: FormFieldKind.date, label: '', required: false, visible: true, defaultValue: null);
    final time = FormFieldDef(key: 't', kind: FormFieldKind.time, label: '', required: false, visible: true, defaultValue: null);
    expect(formValueToStore(number, '12'), 12);
    expect(formValueToStore(number, ' '), isNull);
    expect(formValueToStore(date, DateTime(2026, 3, 7)), '2026-03-07');
    expect(formValueToStore(time, '9:05'), '09:05');
    expect(formValueToStore(time, '2026-01-01T14:30:00Z'), '14:30');
    expect(initialFormValue(number, {'q': 4}), 4);
  });
}
