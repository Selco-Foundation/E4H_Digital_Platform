import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:field_ui/field_ui.dart';
import 'package:isar_community/isar.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../data/nosql/localization.dart';
import '../../utils/envConfig.dart';

/// Privacy Policy and Terms of Use: the same MDMS masters the web portal
/// shows (`commonUiConfig.PrivacyPolicy`, `commonUiConfig.TermsOfUse`).
/// MDMS holds the structure as localisation keys; the texts are in the
/// `rainmaker-common` module the app already loads.
enum PolicyKind { privacy, terms }

String policySchemaCode(PolicyKind kind) =>
    kind == PolicyKind.privacy ? 'commonUiConfig.PrivacyPolicy' : 'commonUiConfig.TermsOfUse';

/// One description line of the MDMS record, still as keys.
class PolicyLineKeys {
  const PolicyLineKeys(this.key, this.kind, this.bold, this.children);

  final String key;
  final FieldPolicyLineKind kind;
  final bool bold;
  final List<PolicyLineKeys> children;
}

class PolicySectionKeys {
  const PolicySectionKeys(this.heading, this.lines);

  final String heading;
  final List<PolicyLineKeys> lines;
}

/// The record as keys: title key and sections.
class PolicyDocKeys {
  const PolicyDocKeys(this.title, this.sections);

  final String title;
  final List<PolicySectionKeys> sections;

  Iterable<String> get allKeys sync* {
    yield title;
    Iterable<String> line(PolicyLineKeys l) sync* {
      yield l.key;
      for (final c in l.children) {
        yield* line(c);
      }
    }

    for (final s in sections) {
      yield s.heading;
      for (final l in s.lines) {
        yield* line(l);
      }
    }
  }
}

FieldPolicyLineKind _kind(Object? type) => switch ('$type'.trim().toLowerCase()) {
  'points' => FieldPolicyLineKind.bullet,
  'step' => FieldPolicyLineKind.step,
  _ => FieldPolicyLineKind.paragraph,
};

PolicyLineKeys? _lineOf(Object? raw) {
  if (raw is! Map) return null;
  final key = '${raw['text'] ?? ''}'.trim();
  if (key.isEmpty) return null;
  final subs = raw['subDescriptions'];
  return PolicyLineKeys(
    key,
    _kind(raw['type']),
    raw['isBold'] == true,
    [if (subs is List) ...subs.map(_lineOf).whereType<PolicyLineKeys>()],
  );
}

/// Reads one MDMS record's `data` (`header`, `contents[].header`,
/// `contents[].descriptions[]` with `text`, `type`, `isBold`,
/// `subDescriptions`). Null when it has no sections.
PolicyDocKeys? parsePolicyDoc(Map<String, dynamic> data) {
  final contents = data['contents'];
  if (contents is! List) return null;
  final sections = <PolicySectionKeys>[];
  for (final c in contents) {
    if (c is! Map) continue;
    final heading = '${c['header'] ?? ''}'.trim();
    final lines = c['descriptions'];
    sections.add(
      PolicySectionKeys(heading, [if (lines is List) ...lines.map(_lineOf).whereType<PolicyLineKeys>()]),
    );
  }
  if (sections.isEmpty) return null;
  return PolicyDocKeys('${data['header'] ?? ''}'.trim(), sections);
}

/// Turns keys into the field_ui sections. [tr] gives the text of a key in
/// the user's language, or null when it has none.
List<FieldPolicySection> policySections(PolicyDocKeys doc, String? Function(String key) tr) {
  String text(String key) => tr(key) ?? key;
  FieldPolicyLine line(PolicyLineKeys l) =>
      FieldPolicyLine(text(l.key), kind: l.kind, bold: l.bold, children: [for (final c in l.children) line(c)]);
  return [
    for (final s in doc.sections) FieldPolicySection(text(s.heading), [for (final l in s.lines) line(l)]),
  ];
}

/// Loads the record (server first, the phone's copy when offline) and the
/// English texts used when the chosen language has none.
class PolicyDocumentStore {
  PolicyDocumentStore({Dio? dio, Future<SharedPreferences> Function()? prefs})
    : _dio = dio ?? Dio(BaseOptions(connectTimeout: _timeout, receiveTimeout: _timeout, sendTimeout: _timeout)),
      _prefs = prefs ?? SharedPreferences.getInstance;

  static const _timeout = Duration(seconds: 20);
  static const fallbackLocale = 'en_IN';

  final Dio _dio;
  final Future<SharedPreferences> Function() _prefs;

  String get _base => envConfig.variables.baseUrl;
  String _docCacheKey(PolicyKind kind) => 'new_ui_policy_doc_${kind.name}';
  String _textCacheKey(PolicyKind kind) => 'new_ui_policy_en_${kind.name}';

  Map<String, dynamic> get _requestInfo => {
    'RequestInfo': {'apiId': 'Rainmaker', 'msgId': '${DateTime.now().millisecondsSinceEpoch}|$fallbackLocale'},
  };

  /// Null when there is no record on the server and none on the phone.
  Future<PolicyDocKeys?> load(PolicyKind kind) async {
    final prefs = await _prefs();
    Map<String, dynamic>? data;
    try {
      final resp = await _dio.post(
        '${_base}egov-mdms-service/v2/_search',
        data: {
          ..._requestInfo,
          'MdmsCriteria': {'tenantId': envConfig.variables.tenantId, 'schemaCode': policySchemaCode(kind), 'limit': 10},
        },
      );
      final list = (resp.data is Map ? resp.data['mdms'] : null) as List?;
      final record = list?.whereType<Map>().where((r) => r['isActive'] != false).firstOrNull;
      if (record != null && record['data'] is Map) {
        data = Map<String, dynamic>.from(record['data'] as Map);
        await prefs.setString(_docCacheKey(kind), jsonEncode(data));
      }
    } catch (_) {
      // Offline or server error: use the phone's copy below.
    }
    if (data == null) {
      final cached = prefs.getString(_docCacheKey(kind));
      if (cached != null) {
        try {
          data = Map<String, dynamic>.from(jsonDecode(cached) as Map);
        } catch (_) {}
      }
    }
    return data == null ? null : parsePolicyDoc(data);
  }

  /// English texts of [keys]: from the phone's English localisation when it
  /// is there, else fetched once (rainmaker-common, en_IN) and kept.
  Future<Map<String, String>> englishTexts(PolicyKind kind, Isar isar, Set<String> keys) async {
    final out = <String, String>{};
    final wrappers = await isar.localizationWrappers.filter().localeEqualTo(fallbackLocale).findAll();
    for (final w in wrappers) {
      for (final Localization m in w.localization ?? const []) {
        if (keys.contains(m.code) && m.message.trim().isNotEmpty) out[m.code] = m.message;
      }
    }
    if (out.length >= keys.length) return out;

    final prefs = await _prefs();
    final cached = prefs.getString(_textCacheKey(kind));
    if (cached != null) {
      try {
        (jsonDecode(cached) as Map).forEach((k, v) => out.putIfAbsent('$k', () => '$v'));
      } catch (_) {}
    }
    if (out.length >= keys.length) return out;

    try {
      final resp = await _dio.post(
        '${_base}localization/messages/v1/_search',
        queryParameters: {'locale': fallbackLocale, 'module': 'rainmaker-common', 'tenantId': envConfig.variables.tenantId},
        data: _requestInfo,
      );
      final messages = (resp.data is Map ? resp.data['messages'] : null) as List?;
      final fetched = <String, String>{
        for (final m in messages?.whereType<Map>() ?? const <Map>[])
          if (keys.contains(m['code']) && '${m['message'] ?? ''}'.trim().isNotEmpty) '${m['code']}': '${m['message']}',
      };
      if (fetched.isNotEmpty) {
        await prefs.setString(_textCacheKey(kind), jsonEncode(fetched));
        fetched.forEach((k, v) => out.putIfAbsent(k, () => v));
      }
    } catch (_) {}
    return out;
  }
}
