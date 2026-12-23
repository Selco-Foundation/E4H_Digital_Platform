import 'dart:async';

import 'package:dio/dio.dart';
import 'package:isar_community/isar.dart';

import '../data/nosql/cache_activity_facility_workflow.dart';
import '../data/nosql/cache_add_new_asset.dart';
import '../data/nosql/cache_completion_report.dart';
import '../data/nosql/cache_invoice.dart';
import '../data/nosql/cache_prefilled_activity_facility.dart';
import '../data/nosql/cache_unsubmitted_activity_facility.dart';
import '../data/remote_client.dart';
import '../data/secure_storage/secureStore.dart';
import '../model/activity_facility/activity_facility.dart';
import '../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../model/document/document.dart';
import '../utils/app_logger.dart';
import '../utils/envConfig.dart';
import '../utils/utils.dart';
import 'dynamic_form_repo.dart';

import 'report_bookmark_repo.dart';
import 'cache_fallback.dart';
import 'workflow_status_cache.dart';
import '../utils/error_localization.dart';

class PaginatedActivityFacilities {
  final List<ActivityFacilityWorkflow> items;
  final int totalCount;
  final bool fromCache;

  PaginatedActivityFacilities({
    required this.items,
    required this.totalCount,
    this.fromCache = false,
  });
}

/// One page of `activities/_search`, with the server's `totalCount` for the
/// whole search (null when the reply has none).
class ActivityFacilitySearchPage {
  final List<ActivityFacilityWorkflow> items;
  final int? totalCount;

  const ActivityFacilitySearchPage({required this.items, this.totalCount});
}

class ActivityFacilityRemoteRepository {
  final Dio dio;
  final SecureStore bookmarkStorage;
  final String? bookmarkTenantId;
  ActivityFacilityRemoteRepository(
      {Dio? dio, SecureStore? bookmarkStorage, this.bookmarkTenantId})
      : dio = dio ?? DioClient().dio,
        bookmarkStorage = bookmarkStorage ?? SecureStore();

  FutureOr<List<ActivityFacilityWorkflow>> searchByWorkflow(
          {required ActivityFacilitySearchModel body,
          required List<String> workflowStatuses,
          int limit = 10,
          offset = 0,
          sortDirection = DEFAULT_SORT_DIRECTION}) async =>
      (await searchByWorkflowPage(
              body: body,
              workflowStatuses: workflowStatuses,
              limit: limit,
              offset: offset,
              sortDirection: sortDirection))
          .items;

  /// The search and its total count in one request: every `_search` reply
  /// already carries `totalCount`, so no separate count call is needed.
  Future<ActivityFacilitySearchPage> searchByWorkflowPage(
      {required ActivityFacilitySearchModel body,
      required List<String> workflowStatuses,
      int limit = 10,
      offset = 0,
      sortDirection = DEFAULT_SORT_DIRECTION}) async {
    try {
      Response response;
      String searchPath = "activity/v1/activities/_search";

      response = await dio.post(
        searchPath,
        queryParameters: {
          'tenantId': envConfig.variables.tenantId,
          'limit': limit,
          'offset': offset,
          'includeDescendants': false,
          'includeAncestors': false,
        },
        data: {
          'ActivityFacility': {
            'sort_direction': sortDirection,
            'statuses': workflowStatuses,
            'tenantId': envConfig.variables.tenantId,
            ...body.toMap(),
          },
        },
      );

      final responseMap = response.data['facility'];

      List<ActivityFacilityWorkflow> activityFacilityList = [];
      for (final activityFacility in responseMap) {
        activityFacilityList
            .add(ActivityFacilityWorkflow.fromJson(activityFacility));
      }
      final total = response.data['totalCount'];
      return ActivityFacilitySearchPage(
        items: activityFacilityList,
        totalCount: total is num ? total.toInt() : int.tryParse('$total'),
      );
    } catch (err) {
      AppLogger.instance.error(
        title: "Activity Search",
        message: err.toString(),
      );
      rethrow;
    }
  }

  /// Choices of the Installations Filter sheet, limited to the caller's
  /// assigned installations (`activities/_filter-options`, scoped like
  /// `_search`). District and block names come in [locale].
  Future<InstallationFilterOptions> filterOptions({String? locale}) async {
    final response = await dio.post(
      'activity/v1/activities/_filter-options',
      queryParameters: {
        'tenantId': envConfig.variables.tenantId,
        if (locale != null && locale.isNotEmpty) 'locale': locale,
      },
      data: {
        'ActivityFacility': {'tenantId': envConfig.variables.tenantId},
      },
    );
    return InstallationFilterOptions.fromJson(response.data);
  }

  /// Whether the server still lists this activity facility for the current
  /// user. False once it was removed from the installation plan (the
  /// ingestion soft-deletes it) or is no longer assigned to this user: the
  /// search skips deleted rows and is scoped to the caller's assignments, the
  /// same search that builds their facility lists. Network errors propagate,
  /// so an offline device is never told a facility was removed.
  Future<bool> isStillAssigned(String activityFacilityId) async {
    try {
      final response = await dio.post(
        'activity/v1/activities/_search',
        queryParameters: {
          'tenantId': envConfig.variables.tenantId,
          'limit': 1,
          'offset': 0,
          'includeDeleted': false,
          'includeDescendants': false,
          'includeAncestors': false,
        },
        data: {
          'ActivityFacility': {
            'ids': [activityFacilityId],
            'tenantId': envConfig.variables.tenantId,
          },
        },
      );
      final facilities = response.data['facility'];
      return facilities is List && facilities.isNotEmpty;
    } catch (err) {
      AppLogger.instance.error(
        title: 'Activity facility check',
        message: err.toString(),
      );
      rethrow;
    }
  }

  FutureOr<int> searchByWorkflowCount({
    required ActivityFacilitySearchModel body,
    required List<String> workflowStatuses,
    int limit = 0,
    offset = 0,
  }) async {
    try {
      Response response;
      String searchPath = "activity/v1/activities/_search";

      response = await dio.post(
        searchPath,
        queryParameters: {
          'tenantId': envConfig.variables.tenantId,
          'limit': limit,
          'offset': offset,
          'includeDescendants': false,
          'includeAncestors': false
        },
        data: {
          'ActivityFacility': {
            'statuses': workflowStatuses,
            'tenantId': envConfig.variables.tenantId,
            ...body.toMap(),
          },
        },
      );

      final count = response.data['totalCount'];
      return count ?? 0;
    } catch (err) {
      rethrow;
    }
  }

  /// Returns the facility's new workflow status from the reply, or null.
  Future<String?> updateActivityFacilityWorkflow({
    required String activityFacilityId,
    required String action,
    List<Document>? documents,
    String? invoiceNumber,
  }) async {
    const url = 'activity/v1/activities/workflow/update';

    final body = <String, dynamic>{
      'activityFacilityId': activityFacilityId,
      // Manufacturer invoice number: top level of the request (backend saves
      // it on the activity facility's additionalDetails). Report submit only.
      if (invoiceNumber != null && invoiceNumber.isNotEmpty) 'invoiceNumber': invoiceNumber,
      'workflow': {
        'action': action,
        if (documents != null) ...{
          'documents': documents.map((d) => d.toJsonForWorkflow()).toList()
        },
      }
    };

    try {
      final resp = await dio.post(
        url,
        data: body,
        options: Options(
          contentType: Headers.jsonContentType,
          responseType: ResponseType.bytes,
        ),
      );
      if (resp.statusCode != 200 &&
          resp.statusCode != 201 &&
          resp.statusCode != 204) {
        throw Exception(ErrorKeys.workflowUpdate);
      }
      await invalidateSubmittedReportBookmark(
          id: activityFacilityId,
          action: action,
          storage: bookmarkStorage,
          tenantId: bookmarkTenantId);
      return workflowStatusFromResponse(resp.data);
    } on DioError catch (dioErr) {
      throw DioErrorParser.parse(dioErr);
    }
  }

  /// Returns the facility's new workflow status from the reply, or null.
  Future<String?> sendBackActivityFacilityWorkflow({
    required ActivityFacilityWorkflow activityFacilityWorkflow,
    required String userType,
    required Isar isar,
  }) async {
    try {
      final activityFacilityId = activityFacilityWorkflow.activityFacility.id;
      final workflowDocuments = activityFacilityWorkflow.workflow?.documents;

      final repo = ActivityFacilityRemoteRepository();
      final newStatus = await repo.updateActivityFacilityWorkflow(
        activityFacilityId: activityFacilityId,
        action: userType == USER_TYPES.SUPERVISOR.name
            ? WORKFLOW_ACTIONS.SUBMIT_REPORT_B.name
            : WORKFLOW_ACTIONS.SUBMIT_REPORT_A.name,
        documents: workflowDocuments,
      );
      // Before the unsubmitted entry goes, so lists never see the old status.
      await applyWorkflowStatusToCache(isar,
          activityFacilityId: activityFacilityId, status: newStatus);

      await UnsubmittedActivityFacilityRepository(isar)
          .delete(activityFacilityId, userType);
      await PrefilledActivityFacilityRepository(isar)
          .delete(activityFacilityId: activityFacilityId, userType: userType);
      await CompletionReportRepository(isar)
          .delete(projectId: activityFacilityId);
      await BomRepository()
          .delete(isar: isar, activityFacilityId: activityFacilityId);
      return newStatus;
    } on DioError catch (dioErr) {
      throw DioErrorParser.parse(dioErr);
    }
  }
}

class ActivityFacilityRepository {
  static const int defaultPageSize = 10;

  final Isar _isar;
  final ActivityFacilityRemoteRepository _remote;

  ActivityFacilityRepository(this._isar,
      {ActivityFacilityRemoteRepository? remote})
      : _remote = remote ?? ActivityFacilityRemoteRepository();

  Set<String> _resolveUserTypes(List<String> statuses) {
    final up = statuses.map((s) => s.toUpperCase()).toSet();
    final types = <String>{};
    if (up.contains('ASSIGNED_TO_FIELD_STAFF')) types.add('STAFF');
    if (up.contains('ASSIGNED_TO_FIELD_SUPERVISOR')) types.add('SUPERVISOR');
    return types;
  }

  Future<Set<String>> _excludedIdsFor(Set<String> userTypes) async {
    if (userTypes.isEmpty) return <String>{};

    final col = _isar.cacheUnsubmittedActivityFacilitys;
    final excluded = <String>{};
    for (final t in userTypes) {
      final matches = await col.where().userTypeEqualTo(t).findAll();

      excluded.addAll(matches.map((e) => e.activityFacilityId));
    }
    return excluded;
  }

  List<ActivityFacilityWorkflow> _applyExclusion(
    List<ActivityFacilityWorkflow> list,
    Set<String> excludedIds,
  ) {
    if (excludedIds.isEmpty) return list;
    return list
        .where((wf) => !excludedIds.contains(wf.activityFacility.id))
        .toList();
  }

  Future<List<ActivityFacilityWorkflow>> fetchByWorkflow(
      {required ActivityFacilitySearchModel body,
      required List<String> workflowStatuses,
      sortDirection = DEFAULT_SORT_DIRECTION}) async {
    final userTypes = _resolveUserTypes(workflowStatuses);
    try {
      final remoteList = await _remote.searchByWorkflow(
        body: body,
        workflowStatuses: workflowStatuses,
        sortDirection: sortDirection,
      );

      await _upsertCache(remoteList);
      final excludedIds = await _excludedIdsFor(userTypes);
      final filteredRemoteList = _applyExclusion(remoteList, excludedIds);
      return filteredRemoteList;
    } catch (e) {
      if (isAuthenticationFailure(e)) rethrow;
      AppLogger.instance.info("error in fetching remote project $e");
    }
    final cachedList = (await _readCacheSorted(
            statuses: workflowStatuses,
            sortDirection: sortDirection,
            sortBy: body.sortBy))
        .where((wf) => matchesFacilityName(
            wf.activityFacility.facility?.facilityName, body.facilityName))
        .toList();
    final excludedIds = await _excludedIdsFor(userTypes);
    return _applyExclusion(cachedList, excludedIds);
  }

  Future<PaginatedActivityFacilities> fetchByWorkflowPaginated({
    required ActivityFacilitySearchModel body,
    required List<String> workflowStatuses,
    int limit = defaultPageSize,
    int offset = 0,
    String sortDirection = DEFAULT_SORT_DIRECTION,
    // Read the saved copy without trying the server (rest of an offline list).
    bool cacheOnly = false,
  }) async {
    final userTypes = _resolveUserTypes(workflowStatuses);
    if (!cacheOnly) {
     try {
      final page = await _remote.searchByWorkflowPage(
        body: body,
        workflowStatuses: workflowStatuses,
        limit: limit,
        offset: offset,
        sortDirection: sortDirection,
      );
      final remoteList = page.items;

      await _upsertCache(remoteList);

      final excludedIds = await _excludedIdsFor(userTypes);
      final filteredRemoteList = _applyExclusion(remoteList, excludedIds);
      final pageSize = limit;

      // The total comes with the search reply; a second count request used to
      // double the wait on every first page.
      final remoteCount = page.totalCount;
      int totalCount;
      if (offset == 0 && remoteCount != null) {
        totalCount = (remoteCount - excludedIds.length).clamp(0, remoteCount);
      } else {
        totalCount = offset +
            filteredRemoteList.length +
            (remoteList.length == pageSize ? 1 : 0);
      }

      return PaginatedActivityFacilities(
        items: filteredRemoteList,
        totalCount: totalCount,
        fromCache: false,
      );
    } catch (e) {
      if (isAuthenticationFailure(e)) rethrow;
      AppLogger.instance.info("error in paginated fetch $e");
     }
    }

    final excludedIds = await _excludedIdsFor(userTypes);
    final cachedSorted = await _readCacheSorted(
      statuses: workflowStatuses,
      sortDirection: sortDirection,
      sortBy: body.sortBy,
    );
    final filteredCache = _applyExclusion(cachedSorted, excludedIds)
        .where((wf) => matchesFacilityName(
            wf.activityFacility.facility?.facilityName, body.facilityName))
        .toList();
    final paged = filteredCache.skip(offset).take(limit).toList();

    return PaginatedActivityFacilities(
      items: paged,
      totalCount: filteredCache.length,
      fromCache: true,
    );
  }

  /// Only the number [fetchByWorkflowPaginated] would report as its total,
  /// without loading any record (a `limit=0` search). Offline: counted from
  /// the cards saved on the phone.
  Future<int> countByWorkflow({
    required ActivityFacilitySearchModel body,
    required List<String> workflowStatuses,
  }) async {
    final excludedIds =
        await _excludedIdsFor(_resolveUserTypes(workflowStatuses));
    try {
      final remoteCount = await _remote.searchByWorkflowCount(
        body: body,
        workflowStatuses: workflowStatuses,
      );
      return (remoteCount - excludedIds.length).clamp(0, remoteCount);
    } catch (e) {
      if (isAuthenticationFailure(e)) rethrow;
    }
    final cached = await cachedByWorkflow(
      workflowStatuses: workflowStatuses,
      facilityName: body.facilityName,
    );
    return cached.length;
  }

  /// Cards of [workflowStatuses] saved on the phone, newest first, without
  /// asking the server.
  Future<List<ActivityFacilityWorkflow>> cachedByWorkflow({
    required List<String> workflowStatuses,
    String? facilityName,
  }) async {
    final excludedIds =
        await _excludedIdsFor(_resolveUserTypes(workflowStatuses));
    final cachedSorted = await _readCacheSorted(
      statuses: workflowStatuses,
      sortDirection: DEFAULT_SORT_DIRECTION,
    );
    return _applyExclusion(cachedSorted, excludedIds)
        .where((wf) => matchesFacilityName(
            wf.activityFacility.facility?.facilityName, facilityName))
        .toList();
  }

  Future<void> _upsertCache(
    List<ActivityFacilityWorkflow> items,
  ) async {
    if (items.isEmpty) return;
    final col = _isar.cacheActivityFacilityWorkflows;
    await _isar.writeTxn(() async {
      for (final wf in items) {
        if (wf.activityFacility.id.isEmpty) continue;
        final existing = await col
            .where()
            .activityFacilityIdEqualTo(wf.activityFacility.id)
            .findAll();
        for (final row in existing) {
          await col.delete(row.id);
        }
        await col.put(CacheActivityFacilityWorkflow(
          activityFacilityId: wf.activityFacility.id,
          status: wf.status ?? '',
          activityFacility: wf.activityFacility,
          transactions: wf.transactions,
          workflow: wf.workflow,
        ));
      }
    });
    await refreshReportBookmarkSnapshots(items,
        amc: false,
        storage: _remote.bookmarkStorage,
        tenantId: _remote.bookmarkTenantId);
  }

  Future<List<ActivityFacilityWorkflow>> readCache(
    List<String> statuses,
  ) async {
    final all = await _isar.cacheActivityFacilityWorkflows.where().findAll();
    final byId = <String, CacheActivityFacilityWorkflow>{};
    for (final row in all) {
      final previous = byId[row.activityFacilityId];
      if (previous == null || row.id > previous.id) {
        byId[row.activityFacilityId] = row;
      }
    }
    return byId.values
        .where((row) => statuses.contains(row.status))
        .map((c) => ActivityFacilityWorkflow(
              activityFacility: c.activityFacility,
              status: c.status,
              transactions: c.transactions,
              workflow: c.workflow,
            ))
        .toList();
  }

  /// The whole saved copy for [statuses], in the server's order for
  /// [sortBy] / [sortDirection], so paging it gives the same pages.
  Future<List<ActivityFacilityWorkflow>> _readCacheSorted({
    required List<String> statuses,
    required String sortDirection,
    String? sortBy,
  }) async {
    final list = await readCache(statuses);
    list.sort((a, b) => compareActivitiesForSort(a, b,
        sortBy: sortBy, sortDirection: sortDirection));
    return list;
  }

  Future<String?> getSolutionDesignTypeFromCache(
      Isar isar, String activityFacilityId) async {
    final row = await isar.cacheActivityFacilityWorkflows
        .where()
        .activityFacilityIdEqualTo(activityFacilityId)
        .findFirst();
    if (row == null) return null;

    try {
      final sys = row.activityFacility.facility?.facilityDetails
          ?.solar_solution_design_type
          ?.toString();
      if (sys != null && sys.isNotEmpty) return sys;
    } catch (_) {}
    return null;
  }
}

class PendingReportsPage {
  final List<ActivityFacilityWorkflow> items;
  final int nextOffset;
  final bool hasMore;
  final bool fromCache;

  const PendingReportsPage({
    required this.items,
    required this.nextOffset,
    required this.hasMore,
    required this.fromCache,
  });
}

class UnsubmittedActivityFacilityRepository {
  final Isar _isar;
  final ActivityFacilityRemoteRepository _remote;

  UnsubmittedActivityFacilityRepository(this._isar,
      {ActivityFacilityRemoteRepository? remote})
      : _remote = remote ?? ActivityFacilityRemoteRepository();

  // Compatibility entry point: returns only the first server page plus local drafts.
  Future<List<ActivityFacilityWorkflow>> fetchByWorkflowIncludeCache({
    required String userType,
    required List<String> workflowStatuses,
    required ActivityFacilitySearchModel body,
  }) async =>
      (await fetchPage(
        userType: userType,
        workflowStatuses: workflowStatuses,
        body: body,
      ))
          .items;

  Future<PendingReportsPage> fetchPage({
    required String userType,
    required List<String> workflowStatuses,
    required ActivityFacilitySearchModel body,
    int offset = 0,
    String sortDirection = DEFAULT_SORT_DIRECTION,
    bool? cacheOnly,
    int? limit,
  }) async {
    final pageSize = limit ?? ActivityFacilityRepository.defaultPageSize;
    final serverCache = ActivityFacilityRepository(_isar, remote: _remote);
    List<ActivityFacilityWorkflow> remoteList;
    var fromCache = cacheOnly == true;
    if (!fromCache) {
      try {
        remoteList = await _remote.searchByWorkflow(
          body: body,
          workflowStatuses: workflowStatuses,
          limit: pageSize,
          offset: offset,
          sortDirection: sortDirection,
        );
        await serverCache._upsertCache(remoteList);
      } catch (error) {
        if (isAuthenticationFailure(error) || offset > 0) rethrow;
        fromCache = true;
        remoteList = [];
      }
    } else {
      remoteList = [];
    }
    final localEntries = await _isar.cacheUnsubmittedActivityFacilitys
        .where()
        .userTypeEqualTo(userType)
        .findAll();
    // Unsynced submissions retain their previous workflow status until upload.
    // Their presence in this collection, scoped by role, makes them pending.
    final localWorkflows = localEntries
        .map((e) => ActivityFacilityWorkflow(
            activityFacility: e.activityFacility, status: e.status))
        .toList();
    bool hasMore;
    if (fromCache) {
      final localIds = localWorkflows.map((e) => e.activityFacility.id).toSet();
      final cached = (await serverCache._readCacheSorted(
        statuses: workflowStatuses,
        sortDirection: sortDirection,
        sortBy: body.sortBy,
      ))
          .where(
            (e) =>
                !localIds.contains(e.activityFacility.id) &&
                matchesFacilityName(
                  e.activityFacility.facility?.facilityName,
                  body.facilityName,
                ),
          )
          .toList();
      remoteList = cached.skip(offset).take(pageSize).toList();
      hasMore = offset + remoteList.length < cached.length;
    } else {
      hasMore = remoteList.length == pageSize;
    }
    final byId = <String, ActivityFacilityWorkflow>{
      for (final e in remoteList) e.activityFacility.id: e,
      for (final e in localWorkflows) e.activityFacility.id: e,
    };
    final localIds = localWorkflows.map((e) => e.activityFacility.id).toSet();
    return PendingReportsPage(
      items: [
        ...localIds.map((id) => byId[id]!),
        ...byId.entries
            .where((e) => !localIds.contains(e.key))
            .map((e) => e.value),
      ]
          .where((e) => matchesFacilityName(
              e.activityFacility.facility?.facilityName, body.facilityName))
          .toList(),
      nextOffset: offset + remoteList.length,
      hasMore: hasMore,
      fromCache: fromCache,
    );
  }

  Future<CacheUnsubmittedActivityFacility> addOrGet(
    ActivityFacilityWorkflow wf,
    String userType,
  ) async {
    final col = _isar.cacheUnsubmittedActivityFacilitys;
    final activityFacilityId = wf.activityFacility.id;
    final existing = await col
        .where()
        .activityFacilityIdEqualTo(activityFacilityId)
        .filter()
        .userTypeEqualTo(userType)
        .findFirst();
    if (existing != null) return existing;

    final entry = CacheUnsubmittedActivityFacility(
      activityFacilityId: activityFacilityId,
      status: wf.status ?? '',
      activityFacility: wf.activityFacility,
      userType: userType,
    );
    await _isar.writeTxn(() => col.put(entry));
    return entry;
  }

  Future<void> delete(String activityFacilityId, String userType) async {
    final col = _isar.cacheUnsubmittedActivityFacilitys;
    await _isar.writeTxn(() async {
      final toDelete = await col
          .where()
          .activityFacilityIdEqualTo(activityFacilityId)
          .findAll();
      for (final e in toDelete) {
        await col.delete(e.id);
      }
    });
  }

  Future<void> deleteAddNewAsset(String activityFacilityId) async {
    final col = _isar.cacheAddNewAssets;
    await _isar.writeTxn(() async {
      final toDelete = await col
          .where()
          .activityFacilityIdEqualTo(activityFacilityId)
          .findAll();
      for (final e in toDelete) {
        await col.delete(e.id);
      }
    });
  }
}

class PrefilledActivityFacilityRepository {
  final Isar _isar;
  PrefilledActivityFacilityRepository(this._isar);

  Future<CachePrefilledActivityFacility> addOrTouch({
    required String activityFacilityId,
    required String userType,
  }) async {
    final col = _isar.cachePrefilledActivityFacilitys;
    final existing = await col
        .where()
        .activityFacilityIdUserTypeEqualTo(activityFacilityId, userType)
        .findFirst();

    final now = DateTime.now();
    return _isar.writeTxn(() async {
      if (existing != null) {
        existing.updatedAt = now;
        await col.put(existing);
        return existing;
      } else {
        final row = CachePrefilledActivityFacility(
            activityFacilityId: activityFacilityId, userType: userType)
          ..createdAt = now
          ..updatedAt = now;
        await col.put(row);
        return row;
      }
    });
  }

  Future<bool> exists({
    required String activityFacilityId,
    required String userType,
  }) async {
    final col = _isar.cachePrefilledActivityFacilitys;
    final row = await col
        .where()
        .activityFacilityIdUserTypeEqualTo(activityFacilityId, userType)
        .findFirst();
    return row != null;
  }

  Future<void> delete({
    required String activityFacilityId,
    required String userType,
  }) async {
    final col = _isar.cachePrefilledActivityFacilitys;
    final row = await col
        .where()
        .activityFacilityIdEqualToAnyUserType(activityFacilityId)
        .findFirst();
    if (row != null) {
      await _isar.writeTxn(() async {
        await col.delete(row.id);
      });
    }
  }
}

class CompletionReportRepository {
  final Isar _isar;
  CompletionReportRepository(this._isar);

  Future<void> delete({required String projectId}) async {
    await _isar.writeTxn(() async {
      final col = _isar.cacheCompletionReports;
      final reports =
          await col.where().activityFacilityIdEqualTo(projectId).findAll();
      for (final report in reports) {
        await col.delete(report.id);
      }
      // The new UI's invoice goes with the other report files.
      await _isar.cacheInvoices.where().activityFacilityIdEqualTo(projectId).deleteAll();
    });
  }
}

/// Offline copy of the activities/_search order (`sort_by` +
/// `sort_direction`), used to sort the saved installations:
/// - `facilityName`: end user (facility) name, case ignored;
/// - `districtName`: district from the boundary code (as the server's
///   `split_part(boundaryCode, '_', 3)`), then name;
/// - anything else (`lastModifiedTime`): the workflow's last change, else
///   the start date.
int compareActivitiesForSort(
  ActivityFacilityWorkflow a,
  ActivityFacilityWorkflow b, {
  String? sortBy,
  required String sortDirection,
}) {
  String name(ActivityFacilityWorkflow w) =>
      (w.activityFacility.facility?.facilityName ?? '').trim().toLowerCase();
  String district(ActivityFacilityWorkflow w) {
    final parts = (w.activityFacility.facility?.boundaryCode ?? '').split('_');
    return parts.length > 2 ? parts[2].toLowerCase() : '';
  }

  DateTime changed(ActivityFacilityWorkflow w) =>
      w.workflow?.auditDetails?.lastModifiedTime ??
      w.activityFacility.scheduledAt ??
      DateTime(1970);

  final int order = switch (sortBy) {
    'facilityName' => name(a).compareTo(name(b)),
    'districtName' => () {
      final d = district(a).compareTo(district(b));
      return d != 0 ? d : name(a).compareTo(name(b));
    }(),
    _ => changed(a).compareTo(changed(b)),
  };
  return sortDirection == 'DESC' ? -order : order;
}

/// One choice of the Filter sheet: the value sent to the server and its name.
typedef FilterChoice = ({String code, String name});

/// Reply of `activities/_filter-options`.
class InstallationFilterOptions {
  const InstallationFilterOptions({this.projects = const [], this.districts = const [], this.blocks = const []});

  final List<FilterChoice> projects;
  final List<FilterChoice> districts;
  final List<FilterChoice> blocks;

  factory InstallationFilterOptions.fromJson(dynamic json) {
    List<FilterChoice> read(String key, String idKey) {
      final list = json is Map ? json[key] : null;
      if (list is! List) return const [];
      return [
        for (final e in list)
          if (e is Map && '${e[idKey] ?? ''}'.isNotEmpty)
            (code: '${e[idKey]}', name: '${e['name'] ?? ''}'.isEmpty ? '${e[idKey]}' : '${e['name']}'),
      ];
    }

    return InstallationFilterOptions(
      projects: read('projects', 'id'),
      districts: read('districts', 'code'),
      blocks: read('blocks', 'code'),
    );
  }
}

