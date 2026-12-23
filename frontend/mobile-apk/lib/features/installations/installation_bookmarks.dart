import 'package:flutter/foundation.dart';

import '../../data/network_manager.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../repositories/report_bookmark_repo.dart';
import '../../utils/envConfig.dart';
import '../../utils/utils.dart';

/// What a bookmark tap did. [ignored]: a tap while the last one is still
/// saving, or a record without an id.
enum BookmarkResult {
  added,
  removed,
  ignored,
  offline,
  failed;

  bool get changed => this == added || this == removed;
}

/// Installation bookmarks (saved on the phone, same store as the old app).
/// Adding one needs network so the record can be saved whole.
class InstallationBookmarks extends ChangeNotifier {
  InstallationBookmarks({required String userId, required USER_TYPES type})
    : repo = InstallationBookmarkRepository(
        tenantId: envConfig.variables.tenantId,
        userId: userId,
        userType: type.name,
      );

  final InstallationBookmarkRepository repo;
  Set<String> ids = {};
  final Set<String> busy = {};
  bool loaded = false;
  bool _disposed = false;

  Future<void> load() async {
    try {
      ids = await repo.ids();
      loaded = true;
    } catch (_) {}
    _notify();
  }

  Future<List<ActivityFacilityWorkflow>> list({String query = ''}) => repo.list(query: query);

  Future<BookmarkResult> toggle(ActivityFacilityWorkflow wf) async {
    final id = wf.activityFacility.id.trim();
    if (id.isEmpty || busy.contains(id)) return BookmarkResult.ignored;
    busy.add(id);
    _notify();
    final removing = ids.contains(id);
    try {
      if (removing) {
        await repo.remove(id);
      } else {
        await NetworkService().ensureOnlineOrThrow();
        await repo.save(wf);
      }
      ids = await repo.ids();
      return removing ? BookmarkResult.removed : BookmarkResult.added;
    } on NetworkException {
      return BookmarkResult.offline;
    } catch (_) {
      return BookmarkResult.failed;
    } finally {
      busy.remove(id);
      _notify();
    }
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}
