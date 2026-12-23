import 'package:shared_preferences/shared_preferences.dart';

import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../model/comment/comment.dart';
import '../../utils/utils.dart';

/// Hub steps a reviewer comment can flag. Comments carry no field, only a
/// section (`Comment.assetType`), so a whole step is marked Needs fix.
/// What the reviewer can send back, as the web reviewer's sections:
/// [report] = "Installation Completion Report" (completion certificate and
/// asset handover document), [warranty] = "Warranty Card".
enum FixStep { battery, inverter, panel, photos, report, warranty, other }

/// One reviewer comment, shown as "Reviewer: <reason> – <comment>".
class ReviewerNote {
  const ReviewerNote({required this.text, this.label, this.photoCode});

  final String text;

  /// The web's section name for comments outside the standard sections.
  final String? label;

  /// Photo group code for `INSTALLATION_IMAGE_<code>` comments.
  final String? photoCode;
}

/// What the reviewer sent back: when, the overall reason and the notes per
/// step. Built from the workflow as the old rejected page read it.
class ReportRejection {
  const ReportRejection({required this.date, required this.reason, required this.notes, required this.tag});

  final DateTime? date;
  final String reason;
  final Map<FixStep, List<ReviewerNote>> notes;

  /// Identifies this rejection, so fixes of an older one are not reused.
  final String tag;

  Set<FixStep> get flagged => notes.keys.toSet();

  List<ReviewerNote> of(FixStep step) => notes[step] ?? const [];

  /// Notes for one photo group.
  List<ReviewerNote> photo(String code) =>
      [for (final n in of(FixStep.photos)) if (n.photoCode == code.trim().toUpperCase()) n];

  static FixStep? unitStep(String code) => switch (code.toUpperCase()) {
    'BATTERY' => FixStep.battery,
    'INVERTER' => FixStep.inverter,
    'PANEL' => FixStep.panel,
    _ => null,
  };
}

/// Statuses the user can fix and resubmit. A field staff report the QC sent
/// back is fixed by the supervisor, so it stays view-only (old rule).
bool canFixRejection(String? status, String userType) {
  if (userType == USER_TYPES.SUPERVISOR.name) {
    return status == WORKFLOW_STATUS_FIELD_SUPERVISOR.REJECTED_BY_QC_SPOC.name;
  }
  return status == WORKFLOW_STATUS_FIELD_STAFF.REJECTED_BY_FIELD_SUPERVISOR.name;
}

bool isRejectedStatus(String? status) =>
    status == WORKFLOW_STATUS_FIELD_STAFF.REJECTED_BY_FIELD_SUPERVISOR.name ||
    status == WORKFLOW_STATUS_FIELD_STAFF.REJECTED_BY_QC_SPOC.name;

String _noteText(Comment c) {
  final reason = c.reason?.trim() ?? '';
  final comment = c.displayComment.trim();
  if (reason.isEmpty) return comment;
  if (comment.isEmpty || comment == reason) return reason;
  return '$reason – $comment';
}

/// The web tags completion-report comments `INSTALLATION_COMPLETION_REPORT`
/// with section label "Installation Completion Report".
bool _isCompletionReport(String type, String? label) {
  if (type.contains('COMPLETION_REPORT')) return true;
  final l = (label ?? '').toLowerCase();
  return l.contains('completion report');
}

/// Null when the report is not rejected. Comments come from the latest
/// transaction that has any, as on the old page.
ReportRejection? readRejection(ActivityFacilityWorkflow wf) {
  if (!isRejectedStatus(wf.status)) return null;
  final tx = latestTransactionWithComments(wf);
  final notes = <FixStep, List<ReviewerNote>>{};
  final reasons = <String>[];
  for (final c in tx?.comments ?? const <Comment>[]) {
    final text = _noteText(c);
    if (text.isEmpty) continue;
    final r = c.reason?.trim();
    if (r != null && r.isNotEmpty && !reasons.contains(r)) reasons.add(r);
    final type = (c.assetType ?? '').trim().toUpperCase();
    const imagePrefix = 'INSTALLATION_IMAGE_';
    final FixStep step;
    String? photoCode;
    if (ReportRejection.unitStep(type) case final s?) {
      step = s;
    } else if (_isCompletionReport(type, c.sectionLabel)) {
      // The web's "Installation Completion Report" section shows the
      // completion certificate and the asset handover document
      // (INSTALLATION_COMPLETION_CERTIFICATE, ASSET_HANDOVER_DOCUMENT).
      step = FixStep.report;
    } else if (type == 'WARRANTY_CARD' || (c.sectionLabel ?? '').toLowerCase().contains('warranty')) {
      step = FixStep.warranty;
    } else if (type.startsWith(imagePrefix) && type.length > imagePrefix.length) {
      step = FixStep.photos;
      photoCode = type.substring(imagePrefix.length);
    } else {
      step = FixStep.other;
    }
    final label = c.sectionLabel?.trim();
    notes.putIfAbsent(step, () => []).add(
      ReviewerNote(text: text, label: label == null || label.isEmpty ? null : label, photoCode: photoCode),
    );
  }
  final overall = wf.workflow?.comment?.trim() ?? '';
  final date = wf.workflow?.auditDetails?.lastModifiedTime;
  return ReportRejection(
    date: date,
    reason: overall.isNotEmpty ? overall : reasons.join(', '),
    notes: notes,
    tag: tx?.transactionId ?? date?.millisecondsSinceEpoch.toString() ?? 'none',
  );
}

/// Remembers which flagged steps were saved again since the rejection, so the
/// hub keeps them Done after the app restarts.
class FixTracker {
  FixTracker([SharedPreferences? prefs]) : _prefs = prefs;

  SharedPreferences? _prefs;
  static const _prefix = 'new_ui_fixed';

  Future<SharedPreferences> get _p async => _prefs ??= await SharedPreferences.getInstance();

  String _key(String activityFacilityId, String tag) => '$_prefix:$activityFacilityId:$tag';

  Future<Set<FixStep>> fixed(String activityFacilityId, String tag) async {
    final names = (await _p).getStringList(_key(activityFacilityId, tag)) ?? const [];
    return {for (final s in FixStep.values) if (names.contains(s.name)) s};
  }

  Future<void> markFixed(String activityFacilityId, String tag, FixStep step) =>
      markSaved(activityFacilityId, tag, step.name);

  /// Everything saved again since the rejection: [FixStep] names and
  /// document keys such as [docKey].
  Future<Set<String>> saved(String activityFacilityId, String tag) async =>
      {...?(await _p).getStringList(_key(activityFacilityId, tag))};

  Future<void> markSaved(String activityFacilityId, String tag, String name) async {
    final p = await _p;
    final key = _key(activityFacilityId, tag);
    final names = {...?p.getStringList(key), name};
    await p.setStringList(key, names.toList());
  }

  /// Key of one document of the "Installation Completion Report" section
  /// (`certificate`, `handover`, `other`).
  static String docKey(String doc) => 'doc:$doc';

  /// After resubmitting: drop every rejection's fixes for this report.
  Future<void> clear(String activityFacilityId) async {
    final p = await _p;
    for (final k in p.getKeys().where((k) => k.startsWith('$_prefix:$activityFacilityId:')).toList()) {
      await p.remove(k);
    }
  }
}
