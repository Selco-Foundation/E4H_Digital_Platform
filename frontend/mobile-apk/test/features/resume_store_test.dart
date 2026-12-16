import 'package:flutter_test/flutter_test.dart';
import 'package:selco/features/home/resume_store.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  test('remembers the last report with steps left, per user type', () async {
    final s = ResumeStore(await SharedPreferences.getInstance());
    await s.update('FIELD_STAFF', const ResumeEntry(activityFacilityId: 'a', name: 'Prakash Rao', done: 2, total: 7));
    await s.update('FIELD_STAFF', const ResumeEntry(activityFacilityId: 'b', name: 'Asha', done: 1, total: 7));
    final e = await s.load('FIELD_STAFF');
    expect(e?.activityFacilityId, 'b');
    expect(e?.name, 'Asha');
    expect((e?.done, e?.total), (1, 7));
    expect(await s.load('SUPERVISOR'), isNull);
  });

  test('all steps done forgets it; clearing another report keeps it', () async {
    final s = ResumeStore(await SharedPreferences.getInstance());
    await s.update('FIELD_STAFF', const ResumeEntry(activityFacilityId: 'a', name: 'X', done: 3, total: 7));
    await s.clear('FIELD_STAFF', 'other');
    expect(await s.load('FIELD_STAFF'), isNotNull);
    await s.update('FIELD_STAFF', const ResumeEntry(activityFacilityId: 'a', name: 'X', done: 7, total: 7));
    expect(await s.load('FIELD_STAFF'), isNull);
  });
}
