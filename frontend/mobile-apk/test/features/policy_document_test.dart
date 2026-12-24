import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:field_ui/field_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:selco/features/shell/policy_document.dart';
import 'package:selco/utils/envConfig.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  /// The dev record of commonUiConfig.TermsOfUse (keys only).
  Map<String, dynamic> terms() =>
      jsonDecode(File('test/fixtures/policy_terms_of_use.json').readAsStringSync()) as Map<String, dynamic>;

  test('reads the real Terms of Use record: sections, kinds and sub-points', () {
    final doc = parsePolicyDoc(terms())!;
    expect(doc.title, 'E4H_TOU_HEADER');
    expect(doc.sections, hasLength(27));
    expect(doc.sections.first.heading, 'E4H_TOU_HEADER_0_SUB_0');
    final lines = doc.sections.expand((s) => s.lines).toList();
    expect(lines.any((l) => l.kind == FieldPolicyLineKind.bullet), isTrue);
    expect(lines.any((l) => l.kind == FieldPolicyLineKind.step), isTrue);
    expect(lines.expand((l) => l.children).length, 17);
    expect(doc.allKeys.length, 113);
  });

  test('texts: user language, else the key itself', () {
    final doc = parsePolicyDoc({
      'header': 'T',
      'contents': [
        {
          'header': 'H1',
          'descriptions': [
            {'text': 'D1', 'type': 'null'},
            {
              'text': 'D2',
              'type': 'points',
              'isBold': true,
              'subDescriptions': [
                {'text': 'S1', 'type': 'points'},
              ],
            },
          ],
        },
      ],
    })!;
    final sections = policySections(doc, (k) => {'H1': 'Heading', 'D1': 'Para'}[k]);
    expect(sections.single.heading, 'Heading');
    expect(sections.single.lines.first.text, 'Para');
    expect(sections.single.lines.first.kind, FieldPolicyLineKind.paragraph);
    final d2 = sections.single.lines[1];
    expect(d2.text, 'D2');
    expect(d2.bold, isTrue);
    expect(d2.kind, FieldPolicyLineKind.bullet);
    expect(d2.children.single.text, 'S1');
  });

  test('a record without sections is not a document', () {
    expect(parsePolicyDoc({'header': 'T'}), isNull);
    expect(parsePolicyDoc({'header': 'T', 'contents': []}), isNull);
  });

  test('reads the v1 search (open before login), and sends the token when there is one', () async {
    SharedPreferences.setMockInitialValues({});
    await envConfig.initialize();
    final sent = <Object?>[];
    final paths = <String>[];
    Dio fake() => Dio()
      ..interceptors.add(InterceptorsWrapper(onRequest: (o, h) {
        sent.add((o.data as Map)['RequestInfo']);
        paths.add(o.path);
        h.resolve(Response(requestOptions: o, data: {
          'MdmsRes': {
            'commonUiConfig': {
              'TermsOfUse': [
                {'module': 'OTHER', 'active': true, 'header': 'X', 'contents': []},
                {...terms(), 'module': 'E4H'},
              ],
            },
          },
        }));
      }));

    final doc = await PolicyDocumentStore(dio: fake(), token: () async => 'tok-1').load(PolicyKind.terms);
    expect(doc, isNotNull);
    expect(paths.last, endsWith('egov-mdms-service/v1/_search'));
    expect((sent.last as Map)['authToken'], 'tok-1');

    await PolicyDocumentStore(dio: fake(), token: () async => null).load(PolicyKind.terms);
    expect((sent.last as Map).containsKey('authToken'), isFalse);
  });
}
