import 'package:flutter_test/flutter_test.dart';
import 'package:selco/features/home/home_page.dart';
import 'package:selco/features/installations/installation_card_view.dart';
import 'package:selco/features/report/form_schema.dart';
import 'package:selco/features/report/unit_draft_store.dart';
import 'package:selco/features/report/unit_store.dart';
import 'package:shared_preferences/shared_preferences.dart';

Map<String, dynamic> _form(List<Map<String, dynamic>> props) => {
  'name': 'f',
  'pages': [
    {'page': 'p', 'label': 'Page', 'properties': props},
  ],
};

Map<String, dynamic> _p(String key, String label, {String type = 'string', String format = 'text', String? section}) => {
  'fieldName': key,
  'label': label,
  'type': type,
  'format': format,
  if (section != null) 'section': section,
};

void main() {
  test('home rows are sentence case, acronyms kept', () {
    expect(sentenceCase('New Report'), 'New report');
    expect(sentenceCase('For Review'), 'For review');
    expect(sentenceCase('New AMC Report'), 'New AMC report');
  });

  test('system codes read as words', () {
    expect(humanizeCode('ONLY_LIGHT_FAN'), 'Only light fan');
    expect(humanizeCode('Solar'), 'Solar');
  });

  test('form fields: quantities are numbers with their unit, contacts are phones, recording dates past only', () {
    final s = FormSchemaDef.fromTransformed(_form([
      _p('earthing_kit_qty', 'Quantity (Set)'),
      _p('service_person_contact_no', 'Service person contact no'),
      _p('dc_date_of_recording', 'Date of recording', format: 'date'),
      _p('next_service_date', 'Next service date', format: 'date'),
    ]));
    final f = {for (final x in s.fields) x.key: x};
    expect(f['earthing_kit_qty']!.kind, FormFieldKind.number);
    expect(f['earthing_kit_qty']!.unit, 'Set');
    expect(f['service_person_contact_no']!.kind, FormFieldKind.phone);
    expect(f['dc_date_of_recording']!.allowFuture, isFalse);
    expect(f['next_service_date']!.allowFuture, isTrue);
    expect(isValidMobile('9876543210'), isTrue);
    expect(isValidMobile('abc12345678901234'), isFalse);
    expect(isValidMobile('12345'), isFalse);
  });

  test('a section repeated on each question is one group', () {
    final s = FormSchemaDef.fromTransformed(_form([
      _p('a', 'A', section: 'Orientation Checklist'),
      _p('b', 'B', section: 'Orientation Checklist'),
      _p('c', 'C', section: 'Other'),
    ]));
    expect(s.groups.map((g) => g.title), ['Orientation Checklist', 'Other']);
  });

  test('form titles are tidied and numbered items split from their heading', () {
    expect(tidyFormTitle('DC -DC Converter'), 'DC-DC Converter');
    expect(tidyFormTitle('2. Inverter /  Charge Controller'), '2. Inverter / Charge Controller');
    expect(tidyFormTitle('Battery -'), 'Battery');
    expect(splitNumberedTitle('Checklist during scheduled service visit: 1. Solar Panels'),
        ('Checklist during scheduled service visit', '1. Solar Panels'));
    expect(splitNumberedTitle('Orientation Checklist'), (null, 'Orientation Checklist'));
  });

  test('unit page draft is kept until saved', () async {
    SharedPreferences.setMockInitialValues({});
    final store = UnitDraftStore(await SharedPreferences.getInstance());
    await store.save(
      'af1',
      'BATTERY',
      UnitPageDraft(
        count: 2,
        units: [UnitDraft(serial: 'S1', photoPath: '/p.jpg', latitude: '1', longitude: '2')],
        warranty: 'P5Y',
        batteryType: 'VRLA',
        photos: const [GroupPhoto(path: '/g.jpg', name: 'g.jpg', latitude: '1', longitude: '2')],
      ),
    );
    final d = (await store.load('af1', 'battery'))!;
    expect(d.count, 2);
    expect(d.units.single.serial, 'S1');
    expect(d.units.single.hasPhoto, isTrue);
    expect(d.warranty, 'P5Y');
    expect(d.photos.single.path, '/g.jpg');
    expect(await store.codesWithDraft('af1'), {'BATTERY'});
    await store.clear('af1', 'BATTERY');
    expect(await store.load('af1', 'BATTERY'), isNull);
  });
}
