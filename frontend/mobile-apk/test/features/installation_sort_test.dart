import 'package:flutter_test/flutter_test.dart';
import 'package:selco/features/installations/installations_data.dart';
import 'package:selco/data/nosql/workflow_audit_details.dart';
import 'package:selco/model/activity_facility/activity_facility.dart';
import 'package:selco/model/activity_facility_workflow/activity_facility_workflow.dart';
import 'package:selco/model/workflow/workflow.dart';
import 'package:selco/repositories/activity_facility_repo.dart';

void main() {
  test('each sort maps to the server sort_by and direction', () {
    const cases = {
      InstallationSort.newest: ('lastModifiedTime', 'DESC'),
      InstallationSort.oldest: ('lastModifiedTime', 'ASC'),
      InstallationSort.name: ('facilityName', 'ASC'),
      InstallationSort.place: ('districtName', 'ASC'),
    };
    cases.forEach((sort, expected) {
      final q = InstallationQuery(sort: sort);
      expect((q.serverSortBy, q.serverDirection), expected, reason: '$sort');
    });
  });

  test('search body sends sort_by, and leaves it out when unset', () {
    expect(ActivityFacilitySearchModel(tenantId: 'in', sortBy: 'facilityName').toMap()['sort_by'], 'facilityName');
    expect(ActivityFacilitySearchModel(tenantId: 'in').toMap().containsKey('sort_by'), isFalse);
  });

  group('offline order matches the server sort_by', () {
    ActivityFacilityWorkflow wf(String name, String district, DateTime changed) => ActivityFacilityWorkflow(
      activityFacility: ActivityFacility(
        id: name,
        tenantId: 'in',
        rowVersion: 1,
        scheduledAt: DateTime(2020),
        facility: Facility()
          ..facilityName = name
          ..boundaryCode = 'India_Karnataka_${district}_Block_$name',
      ),
      workflow: Workflow(auditDetails: WorkflowAuditDetails(lastModifiedTime: changed)),
    );

    final list = [
      wf('beta', 'Tumkur', DateTime(2026, 3)),
      wf('Alpha', 'Koppal', DateTime(2026, 1)),
      wf('gamma', 'Bidar', DateTime(2026, 2)),
      wf('delta', 'Koppal', DateTime(2026, 4)),
    ];
    List<String> order(String sortBy, String dir) =>
        ([...list]..sort((a, b) => compareActivitiesForSort(a, b, sortBy: sortBy, sortDirection: dir)))
            .map((e) => e.activityFacility.facility!.facilityName!)
            .toList();

    test('name A to Z, case ignored', () {
      expect(order('facilityName', 'ASC'), ['Alpha', 'beta', 'delta', 'gamma']);
    });
    test('place: district, then name', () {
      expect(order('districtName', 'ASC'), ['gamma', 'Alpha', 'delta', 'beta']);
    });
    test('newest and oldest by last change', () {
      expect(order('lastModifiedTime', 'DESC'), ['delta', 'beta', 'gamma', 'Alpha']);
      expect(order('lastModifiedTime', 'ASC'), ['Alpha', 'gamma', 'beta', 'delta']);
    });
  });
}
