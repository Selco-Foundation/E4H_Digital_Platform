import 'package:flutter_test/flutter_test.dart';
import 'package:selco/features/installations/installations_data.dart';
import 'package:selco/model/activity_facility/activity_facility.dart';
import 'package:selco/model/activity_facility_workflow/activity_facility_workflow.dart';
import 'package:selco/repositories/activity_facility_repo.dart';

const _d1 = 'India_Karnataka_Tumkur';
const _d2 = 'India_Karnataka_Mysore';
const _b1 = 'India_Karnataka_Tumkur_Kunigal';
const _b2 = 'India_Karnataka_Mysore_Hunsur';

InstallationQuery _q(Map<String, Set<String>> f) =>
    InstallationQuery(filters: f);

void main() {
  group('server filters', () {
    test('no filter sends nothing', () {
      final q = _q(const {});
      expect(q.serverBoundaryCodes, isNull);
      expect(q.serverProjectIds, isNull);
    });

    test('districts alone, blocks alone', () {
      expect(
        _q({
          InstallationFilter.district: {_d2, _d1},
        }).serverBoundaryCodes,
        [_d2, _d1]..sort(),
      );
      expect(
        _q({
          InstallationFilter.block: {_b1},
        }).serverBoundaryCodes,
        [_b1],
      );
    });

    test('districts and blocks: only blocks inside a picked district', () {
      final q = _q({
        InstallationFilter.district: {_d1},
        InstallationFilter.block: {_b1, _b2},
      });
      expect(q.serverBoundaryCodes, [_b1]);
    });

    test('blocks all outside the picked districts match nothing', () {
      final q = _q({
        InstallationFilter.district: {_d1},
        InstallationFilter.block: {_b2},
      });
      expect(q.serverBoundaryCodes, [InstallationFilter.noMatch]);
    });

    test('projects go as projectIds', () {
      expect(
        _q({
          InstallationFilter.project: {'p-2', 'p-1'},
        }).serverProjectIds,
        ['p-1', 'p-2'],
      );
    });

    test('every filter change changes the reload key', () {
      final a = _q({
        InstallationFilter.district: {_d1},
      });
      final b = _q({
        InstallationFilter.district: {_d2},
      });
      final c = _q({
        InstallationFilter.district: {_d1},
        InstallationFilter.date: {'7'},
      });
      expect(a.serverFilterKey == b.serverFilterKey, isFalse);
      expect(a.serverFilterKey == c.serverFilterKey, isFalse);
    });

    test('Date goes as assignedFrom (widest pick), on every tab', () {
      final now = DateTime(2026, 12, 21, 10);
      final q = _q({
        InstallationFilter.date: {'7', '30'},
      });
      expect(q.dateDays, 30);
      expect(q.assignedFrom(now), now.subtract(const Duration(days: 30)).millisecondsSinceEpoch);
      expect(_q(const {}).assignedFrom(now), isNull);
    });

    test(
      'search body carries boundaryCodes, projectIds and assignedFrom, left out when unset',
      () {
        final m =
            ActivityFacilitySearchModel(
              tenantId: 'in',
              boundaryCodes: [_d1],
              projectIds: ['p-1'],
              assignedFrom: 5,
            ).toMap();
        expect(m['boundaryCodes'], [_d1]);
        expect(m['projectIds'], ['p-1']);
        expect(m['assignedFrom'], 5);
        final empty = ActivityFacilitySearchModel(tenantId: 'in').toMap();
        expect(empty.containsKey('boundaryCodes'), isFalse);
        expect(empty.containsKey('projectIds'), isFalse);
        expect(empty.containsKey('assignedFrom'), isFalse);
      },
    );
  });

  test('filter-options reply', () {
    final o = InstallationFilterOptions.fromJson({
      'projects': [
        {'id': 'p-1', 'name': 'Project One'},
        {'id': 'p-2'},
      ],
      'systemTypes': ['DC'],
      'districts': [
        {'code': _d1, 'name': 'Tumkur'},
      ],
      'blocks': [
        {'code': _b1, 'name': 'Kunigal', 'districtCode': _d1},
        {'name': 'no code'},
      ],
    });
    expect(o.projects, [
      (code: 'p-1', name: 'Project One'),
      (code: 'p-2', name: 'p-2'),
    ]);
    expect(o.districts, [(code: _d1, name: 'Tumkur')]);
    expect(o.blocks, [(code: _b1, name: 'Kunigal')]);
    expect(InstallationFilterOptions.fromJson(null).districts, isEmpty);
  });

  test('assignment date read from auditDetails.createdTime and kept on save', () {
    final wf = ActivityFacilityWorkflow.fromJson({
      'activityFacility': {
        'id': 'af-1',
        'auditDetails': {'createdTime': 1760441838756},
      },
    });
    expect(wf.activityFacility.assignedAt, DateTime.fromMillisecondsSinceEpoch(1760441838756));
    final again = ActivityFacilityWorkflow.fromJson(wf.toJson());
    expect(again.activityFacility.assignedAt, wf.activityFacility.assignedAt);
    final none = ActivityFacilityWorkflow.fromJson({
      'activityFacility': {'id': 'af-2', 'auditDetails': {'createdTime': 0}},
    });
    expect(none.activityFacility.assignedAt, isNull);
  });
}
