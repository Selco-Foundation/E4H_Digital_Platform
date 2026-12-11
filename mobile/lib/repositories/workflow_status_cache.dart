import 'dart:convert';

import 'package:isar_community/isar.dart';

import '../data/nosql/cache_activity_facility_workflow.dart';

/// The facility's new workflow status from an `activities/workflow/update`
/// reply (`facility[0].status`), or null when the reply has none.
String? workflowStatusFromResponse(Object? data) {
  try {
    final body =
        data is List<int>
            ? jsonDecode(utf8.decode(data))
            : data is String
            ? jsonDecode(data)
            : data;
    if (body is! Map) return null;
    final facilities = body['facility'];
    if (facilities is! List || facilities.isEmpty) return null;
    final first = facilities.first;
    if (first is! Map) return null;
    final status = first['status'];
    if (status is! String || status.trim().isEmpty) return null;
    return status.trim();
  } catch (_) {
    return null;
  }
}

/// Records a server-accepted submit, reject or resubmit on the facility's
/// cached card, so offline lists stop showing it under its old status (a
/// submitted report must not reappear in New Report). When [status] is
/// unknown the cached card is removed; the next online load restores it.
Future<void> applyWorkflowStatusToCache(
  Isar isar, {
  required String activityFacilityId,
  String? status,
}) async {
  final newStatus = status?.trim() ?? '';
  final col = isar.cacheActivityFacilityWorkflows;
  await isar.writeTxn(() async {
    final rows =
        await col
            .where()
            .activityFacilityIdEqualTo(activityFacilityId)
            .findAll();
    if (rows.isEmpty) return;
    if (newStatus.isEmpty) {
      await col.deleteAll(rows.map((row) => row.id).toList());
      return;
    }
    final now = DateTime.now();
    for (final row in rows) {
      row
        ..status = newStatus
        ..updatedAt = now;
    }
    await col.putAll(rows);
  });
}
