import 'dart:convert';

import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../utils/utils.dart';

/// One reason the reviewer gave for sending the AMC report back.
class AmcRejectionReason {
  const AmcRejectionReason(this.reason, this.comment);

  final String reason;
  final String? comment;
}

bool isAmcRejected(ScheduledVisit v) => v.status == WORKFLOW_STATUS_AMC_FIELD_STAFF.REJECTED.name;

/// The reviewer's reasons, read as the old AMC rejection page read them:
/// the latest workflow's `comment`, a JSON list of `{reason, comment}`.
List<AmcRejectionReason> amcRejectionReasons(ScheduledVisit visit) {
  if (visit.processInstances.isEmpty) return const [];
  final raw = visit.processInstances.first.rawJson;
  if (raw == null || raw.trim().isEmpty) return const [];
  try {
    final decoded = jsonDecode(raw);
    if (decoded is! Map) return const [];
    final field = decoded['comment'];
    final list = field is String ? jsonDecode(field) : field;
    if (list is! List) return const [];
    return [
      for (final m in list.whereType<Map>())
        if ((m['reason']?.toString().trim() ?? '').isNotEmpty)
          AmcRejectionReason(
            m['reason'].toString().trim(),
            (m['comment']?.toString().trim().isEmpty ?? true) ? null : m['comment'].toString().trim(),
          ),
    ];
  } catch (_) {
    return const [];
  }
}
