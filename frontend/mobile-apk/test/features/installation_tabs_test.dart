import 'package:flutter_test/flutter_test.dart';
import 'package:selco/features/installations/installation_item.dart';
import 'package:selco/utils/utils.dart';

// Each tab must list the same workflow statuses as the old app:
// New Report = select_health_facility.dart, Inbox tabs = inbox.dart,
// Pending Approval = draft.dart.
void main() {
  const assigned = ['ASSIGNED_TO_FIELD_SUPERVISOR', 'ASSIGNED_TO_FIELD_STAFF'];

  test('field staff tabs follow the old app', () {
    const t = USER_TYPES.FIELD_STAFF;
    expect(tabsFor(t), isNot(contains(InstallationTab.review)));
    expect(statusesFor(InstallationTab.assigned, t), assigned);
    expect(statusesFor(InstallationTab.pending, t), ['SUBMITTED_BY_FIELD_STAFF']);
    expect(statusesFor(InstallationTab.approved, t), [
      'APPROVED_BY_SUPERVISOR',
      'APPROVED_BY_QC_SPOC',
      'SUBMITTED_BY_SUPERVISOR',
      'PENDING_APPROVAL_FLAGGED_FOR_QC',
    ]);
    expect(statusesFor(InstallationTab.rejected, t), ['REJECTED_BY_FIELD_SUPERVISOR', 'REJECTED_BY_QC_SPOC']);
  });

  test('supervisor tabs follow the old app', () {
    const t = USER_TYPES.SUPERVISOR;
    expect(statusesFor(InstallationTab.assigned, t), assigned);
    expect(statusesFor(InstallationTab.review, t), ['SUBMITTED_BY_FIELD_STAFF']);
    expect(statusesFor(InstallationTab.pending, t), ['SUBMITTED_BY_SUPERVISOR', 'PENDING_APPROVAL_FLAGGED_FOR_QC']);
    expect(statusesFor(InstallationTab.approved, t), ['APPROVED_BY_QC_SPOC']);
    expect(statusesFor(InstallationTab.rejected, t), ['REJECTED_BY_QC_SPOC']);
  });

  test('no status sits in two tabs', () {
    for (final t in [USER_TYPES.FIELD_STAFF, USER_TYPES.SUPERVISOR]) {
      final all = [for (final tab in tabsFor(t)) ...statusesFor(tab, t)];
      expect(all.toSet().length, all.length, reason: t.name);
    }
  });
}
