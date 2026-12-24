import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:field_ui/field_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../data/secure_storage/secureStore.dart';
import '../../utils/envConfig.dart';

/// Privacy Policy and Terms of Use: the same MDMS masters the web portal
/// shows (`commonUiConfig.PrivacyPolicy`, `commonUiConfig.TermsOfUse`).
/// MDMS holds the structure as localisation keys; the texts are in the
/// `rainmaker-common` module the app already loads.
enum PolicyKind { privacy, terms }

String policySchemaCode(PolicyKind kind) => 'commonUiConfig.${policyMaster(kind)}';

String policyMaster(PolicyKind kind) => kind == PolicyKind.privacy ? 'PrivacyPolicy' : 'TermsOfUse';

/// The record the web portal shows (`usePolicyDocument.js`): the one for
/// module E4H, else the active one, else the first.
Map<String, dynamic>? pickPolicyRecord(List<Object?> records) {
  final maps = records.whereType<Map>().map((m) => Map<String, dynamic>.from(m)).toList();
  return maps.where((m) => m['module'] == 'E4H').firstOrNull ??
      maps.where((m) => m['active'] == true).firstOrNull ??
      maps.firstOrNull;
}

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
  PolicyDocumentStore({Dio? dio, Future<SharedPreferences> Function()? prefs, Future<String?> Function()? token})
    : _dio = dio ?? Dio(BaseOptions(connectTimeout: _timeout, receiveTimeout: _timeout, sendTimeout: _timeout)),
      _prefs = prefs ?? SharedPreferences.getInstance,
      _token = token ?? _savedToken;

  static const _timeout = Duration(seconds: 20);
  static const fallbackLocale = 'en_IN';

  final Dio _dio;
  final Future<SharedPreferences> Function() _prefs;
  final Future<String?> Function() _token;

  static Future<String?> _savedToken() async {
    try {
      return await SecureStore().getAccessToken();
    } catch (_) {
      return null;
    }
  }

  String get _base => envConfig.variables.baseUrl;
  String _docCacheKey(PolicyKind kind) => 'new_ui_policy_doc_${kind.name}';

  /// Sends the login token when there is one. The v1 search answers without
  /// one too, so the login screen's links work on a phone that never logged
  /// in.
  Map<String, dynamic> _requestInfo(String? authToken) => {
    'RequestInfo': {
      'apiId': 'Rainmaker',
      'msgId': '${DateTime.now().millisecondsSinceEpoch}|$fallbackLocale',
      if (authToken != null && authToken.isNotEmpty) 'authToken': authToken,
    },
  };

  /// Null when there is no record on the server and none on the phone.
  Future<PolicyDocKeys?> load(PolicyKind kind) async {
    final prefs = await _prefs();
    Map<String, dynamic>? data;
    try {
      // The v1 search, as the web portal's page uses: UAT refuses the v2
      // search without a login ("You are not authorized"), but answers v1.
      final tenantId = envConfig.variables.tenantId;
      final resp = await _dio.post(
        '${_base}egov-mdms-service/v1/_search',
        queryParameters: {'tenantId': tenantId},
        data: {
          ..._requestInfo(await _token()),
          'MdmsCriteria': {
            'tenantId': tenantId,
            'moduleDetails': [
              {
                'moduleName': 'commonUiConfig',
                'masterDetails': [
                  {'name': policyMaster(kind)},
                ],
              },
            ],
          },
        },
      );
      final res = resp.data is Map ? resp.data['MdmsRes'] : null;
      final module = res is Map ? res['commonUiConfig'] : null;
      final list = module is Map ? module[policyMaster(kind)] : null;
      final record = list is List ? pickPolicyRecord(list) : null;
      if (record != null) {
        data = record;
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
}
