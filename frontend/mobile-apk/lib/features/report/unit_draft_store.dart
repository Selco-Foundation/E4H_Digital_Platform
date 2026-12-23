import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import 'unit_store.dart';

/// What the user typed on a unit page that is not saved yet. The unit tables
/// feed sync and need complete units, so a half-filled page is kept here
/// instead: written on every change, read back when the page opens, removed
/// on Save. Keeps the hub's "Saved on this phone as you type" true.
class UnitPageDraft {
  const UnitPageDraft({
    required this.count,
    required this.units,
    this.warranty,
    this.brand,
    this.brandName,
    this.batteryType,
    this.sharedCapacity,
    this.photos = const [],
    this.videos = const [],
  });

  final int count;
  final List<UnitDraft> units;
  final String? warranty;
  final String? brand;
  final String? brandName;
  final String? batteryType;
  final String? sharedCapacity;
  final List<GroupPhoto> photos;
  final List<GroupPhoto> videos;

  static Map<String, Object?> _unit(UnitDraft u) => {
    'assetId': u.assetId,
    'documentId': u.documentId,
    'serial': u.serial,
    'capacity': u.capacity,
    'photoPath': u.photoPath,
    'latitude': u.latitude,
    'longitude': u.longitude,
    'batteryVoltage': u.batteryVoltage,
    'currentUnit': u.currentUnit,
  };

  static Map<String, Object?> _photo(GroupPhoto p) => {
    'path': p.path,
    'name': p.name,
    'latitude': p.latitude,
    'longitude': p.longitude,
  };

  Map<String, Object?> toJson() => {
    'count': count,
    'units': [for (final u in units) _unit(u)],
    'warranty': warranty,
    'brand': brand,
    'brandName': brandName,
    'batteryType': batteryType,
    'sharedCapacity': sharedCapacity,
    'photos': [for (final p in photos) _photo(p)],
    'videos': [for (final p in videos) _photo(p)],
  };

  static String? _s(Object? v) => v is String ? v : null;

  static List<GroupPhoto> _photos(Object? v) => [
    if (v is List)
      for (final p in v.whereType<Map>())
        GroupPhoto(
          path: _s(p['path']) ?? '',
          name: _s(p['name']) ?? '',
          latitude: _s(p['latitude']) ?? '',
          longitude: _s(p['longitude']) ?? '',
        ),
  ];

  factory UnitPageDraft.fromJson(Map<String, Object?> j) => UnitPageDraft(
    count: (j['count'] as num?)?.toInt() ?? 0,
    units: [
      if (j['units'] case final List list)
        for (final u in list.whereType<Map>())
          UnitDraft(
            assetId: _s(u['assetId']),
            documentId: _s(u['documentId']),
            serial: _s(u['serial']) ?? '',
            capacity: _s(u['capacity']) ?? '',
            photoPath: _s(u['photoPath']),
            latitude: _s(u['latitude']),
            longitude: _s(u['longitude']),
            batteryVoltage: _s(u['batteryVoltage']),
            currentUnit: _s(u['currentUnit']),
          ),
    ],
    warranty: _s(j['warranty']),
    brand: _s(j['brand']),
    brandName: _s(j['brandName']),
    batteryType: _s(j['batteryType']),
    sharedCapacity: _s(j['sharedCapacity']),
    photos: _photos(j['photos']),
    videos: _photos(j['videos']),
  );
}

class UnitDraftStore {
  UnitDraftStore([SharedPreferences? prefs]) : _prefs = prefs;

  SharedPreferences? _prefs;
  static const _prefix = 'new_ui_unit_draft';

  Future<SharedPreferences> get _p async =>
      _prefs ??= await SharedPreferences.getInstance();

  static String _key(String facilityId, String code) =>
      '$_prefix:$facilityId:${code.toUpperCase()}';

  Future<UnitPageDraft?> load(String facilityId, String code) async {
    final raw = (await _p).getString(_key(facilityId, code));
    if (raw == null) return null;
    try {
      final j = jsonDecode(raw);
      return j is Map<String, Object?> ? UnitPageDraft.fromJson(j) : null;
    } catch (_) {
      return null;
    }
  }

  Future<void> save(
    String facilityId,
    String code,
    UnitPageDraft draft,
  ) async =>
      (await _p).setString(_key(facilityId, code), jsonEncode(draft.toJson()));

  Future<void> clear(String facilityId, String code) async =>
      (await _p).remove(_key(facilityId, code));

  /// Unit codes with an unsaved draft, for the hub's In progress state.
  Future<Set<String>> codesWithDraft(String facilityId) async {
    final p = await _p;
    final start = '$_prefix:$facilityId:';
    return {
      for (final k in p.getKeys())
        if (k.startsWith(start)) k.substring(start.length),
    };
  }
}
