import 'dart:convert';

import 'package:isar_community/isar.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../data/nosql/cache_activity_facility_workflow.dart';
import '../../data/nosql/cache_unsubmitted_activity_facility.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';

/// The report last left halfway, for Home's "Continue where you left".
class ResumeEntry {
  const ResumeEntry({required this.activityFacilityId, required this.name, required this.done, required this.total});

  factory ResumeEntry.fromJson(Map<String, dynamic> j) => ResumeEntry(
    activityFacilityId: j['id']?.toString() ?? '',
    name: j['name']?.toString() ?? '',
    done: (j['done'] as num?)?.toInt() ?? 0,
    total: (j['total'] as num?)?.toInt() ?? 0,
  );

  final String activityFacilityId;

  /// End user / facility name shown on the card.
  final String name;

  /// Hub steps done and in all, as the hub shows them.
  final int done;
  final int total;

  Map<String, dynamic> toJson() => {'id': activityFacilityId, 'name': name, 'done': done, 'total': total};
}

/// Kept per user type on the phone (shared preferences).
class ResumeStore {
  ResumeStore([SharedPreferences? prefs]) : _prefs = prefs;

  SharedPreferences? _prefs;

  Future<SharedPreferences> get _p async => _prefs ??= await SharedPreferences.getInstance();

  String _key(String userType) => 'new_ui_resume:$userType';

  /// Called by the hub on each load: remembers a report with steps left and
  /// forgets it once every step is done.
  Future<void> update(String userType, ResumeEntry e) async {
    if (e.activityFacilityId.isEmpty || e.total == 0) return;
    if (e.done >= e.total) return clear(userType, e.activityFacilityId);
    await (await _p).setString(_key(userType), jsonEncode(e.toJson()));
  }

  Future<ResumeEntry?> load(String userType) async {
    final raw = (await _p).getString(_key(userType));
    if (raw == null) return null;
    try {
      return ResumeEntry.fromJson(Map<String, dynamic>.from(jsonDecode(raw) as Map));
    } catch (_) {
      return null;
    }
  }

  String _progressKey(String userType) => 'new_ui_hub_progress:$userType';

  /// Hub steps done / in all for every report the hub has opened, so list
  /// cards show the same "Filled" as the hub.
  Future<void> saveProgress(String userType, String activityFacilityId, int done, int total) async {
    if (activityFacilityId.isEmpty || total == 0) return;
    final all = await loadProgress(userType);
    all[activityFacilityId] = done / total;
    await (await _p).setString(_progressKey(userType), jsonEncode(all));
  }

  /// Report id → share of hub steps done (0..1).
  Future<Map<String, double>> loadProgress(String userType) async {
    final raw = (await _p).getString(_progressKey(userType));
    if (raw == null) return {};
    try {
      return {
        for (final e in Map<String, dynamic>.from(jsonDecode(raw) as Map).entries)
          if (e.value is num) e.key: (e.value as num).toDouble().clamp(0.0, 1.0),
      };
    } catch (_) {
      return {};
    }
  }

  Future<void> clearProgress(String userType, String activityFacilityId) async {
    final all = await loadProgress(userType);
    if (all.remove(activityFacilityId) == null) return;
    await (await _p).setString(_progressKey(userType), jsonEncode(all));
  }

  /// After sending (or when [activityFacilityId] is given, only if it is the
  /// remembered report).
  Future<void> clear(String userType, [String? activityFacilityId]) async {
    final p = await _p;
    if (activityFacilityId != null) {
      final e = await load(userType);
      if (e != null && e.activityFacilityId != activityFacilityId) return;
    }
    await p.remove(_key(userType));
  }
}

/// The remembered report as last cached on the phone, if it can still be
/// continued: still assigned ([assignedStatuses]) and not waiting to sync.
Future<ActivityFacilityWorkflow?> resumableWorkflow(
  Isar isar,
  ResumeEntry e,
  String userType,
  List<String> assignedStatuses,
) async {
  final rows =
      await isar.cacheActivityFacilityWorkflows.where().activityFacilityIdEqualTo(e.activityFacilityId).findAll();
  if (rows.isEmpty) return null;
  rows.sort((a, b) => b.id.compareTo(a.id));
  final row = rows.first;
  if (!assignedStatuses.contains(row.status)) return null;
  final unsent = await isar.cacheUnsubmittedActivityFacilitys
      .where()
      .userTypeEqualTo(userType)
      .filter()
      .activityFacilityIdEqualTo(e.activityFacilityId)
      .count();
  if (unsent > 0) return null;
  return ActivityFacilityWorkflow(
    activityFacility: row.activityFacility,
    status: row.status,
    transactions: row.transactions,
    workflow: row.workflow,
  );
}
