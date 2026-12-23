import 'package:flutter/foundation.dart';

import '../../data/network_manager.dart';
import '../../model/scheduled_visit/scheduled_visit.dart';
import '../../repositories/report_bookmark_repo.dart';
import '../../utils/envConfig.dart';
import '../../utils/utils.dart';
import '../installations/installation_bookmarks.dart';

/// AMC visit bookmarks (same phone store as the old AMC lists). Adding one
/// needs network so the visit can be saved whole.
class AmcBookmarks extends ChangeNotifier {
  AmcBookmarks({required String userId})
    : repo = AmcBookmarkRepository(
        tenantId: envConfig.variables.tenantId,
        userId: userId,
        userType: USER_TYPES.AMC.name,
      );

  final AmcBookmarkRepository repo;
  Set<String> ids = {};
  final Set<String> busy = {};
  bool _disposed = false;

  Future<void> load() async {
    try {
      ids = await repo.ids();
    } catch (_) {}
    _notify();
  }

  Future<BookmarkResult> toggle(ScheduledVisit v) async {
    final id = (v.id ?? '').trim();
    if (id.isEmpty || busy.contains(id)) return BookmarkResult.ignored;
    busy.add(id);
    _notify();
    final removing = ids.contains(id);
    try {
      if (removing) {
        await repo.remove(id);
      } else {
        await NetworkService().ensureOnlineOrThrow();
        await repo.save(v);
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
