import 'package:dio/dio.dart';
import 'package:digit_ui_components/theme/digit_extended_theme.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:isar_community/isar.dart';
import '../../lib/blocs/activity_facility/activity_facility.dart';
import '../../lib/blocs/app_init/app_init.dart';
import '../../lib/blocs/auth/authbloc.dart';
import '../../lib/blocs/cache_asset_count/cache_asset_count.dart';
import '../../lib/blocs/scheduled_visit/scheduled_visit.dart';
import '../../lib/blocs/user_type/user_type.dart';
import '../../lib/model/activity_facility/activity_facility.dart';
import '../../lib/data/nosql/cache_amc_doc.dart';
import '../../lib/model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../lib/model/response/responsemodel.dart';
import '../../lib/model/scheduled_visit/scheduled_visit.dart';
import '../../lib/pages/amc_select_facility.dart';
import '../../lib/pages/amc_inbox.dart';
import '../../lib/pages/assessment_select_facility.dart';
import '../../lib/blocs/assessment_queue/assessment_queue.dart';
import '../../lib/model/assessment/assessment_mode.dart';
import '../../lib/model/assessment/assessment_form_type.dart';
import '../../lib/model/assessment/assessment_queue.dart';
import '../../lib/repositories/assessment_bookmark_repo.dart';
import '../../lib/repositories/assessment_draft_repo.dart';
import '../../lib/repositories/assessment_queue_repo.dart';
import '../../lib/pages/amc_report_home.dart';
import '../../lib/pages/inbox.dart';
import '../../lib/pages/installation_report_home.dart';
import '../../lib/blocs/inbox_type/inbox_type.dart';
import '../../lib/blocs/report_type/report_type.dart';
import 'package:digit_ui_components/digit_components.dart';
import 'package:digit_ui_components/models/RadioButtonModel.dart';
import 'package:digit_ui_components/widgets/atoms/digit_tab.dart';
import '../../lib/pages/select_health_facility.dart';
import '../../lib/repositories/report_bookmark_repo.dart';
import '../../lib/repositories/dynamic_form_repo.dart';
import '../../lib/utils/utils.dart';
import '../../lib/utils/envConfig.dart';
import '../../lib/utils/debouncer.dart';
import '../../lib/router/app_router.dart';
import '../../lib/utils/i18_key_constants.dart' as i18;
import '../../lib/widgets/bookmarks/report_bookmarks.dart';
import '../../lib/data/network_manager.dart';
import '../../lib/widgets/cards/report_card.dart';

const user = UserRequest(
    id: 1,
    uuid: 'user',
    userName: 'user',
    name: null,
    mobileNumber: null,
    emailId: null,
    type: null,
    active: true,
    roles: [],
    tenantId: 'tenant');

class FakeAuth extends Bloc<AuthEvent, AuthState> implements AuthBloc {
  FakeAuth()
      : super(const AuthState.authenticated(
            accesstoken: '', refreshtoken: null, userRequest: user));
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw StateError('Unexpected auth access');
}

class UnusedIsar implements Isar {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw StateError('Unexpected database access');
}

// Exercise the real query-builder calls against an existing local AMC draft.
class DraftIsar implements Isar {
  @override
  IsarCollection<T> collection<T>() => DraftCollection<T>(T == CacheAmcDoc
      ? (CacheAmcDoc()
        ..scheduleVisitId = 'one'
        ..schemaKey = 'AssetForm.AMC_SCHEDULED_MAINTENANCE'
        ..dataJson = '{"answer":"saved"}') as T
      : null);
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw StateError('Unexpected database mutation');
}

class DraftCollection<T> extends IsarCollection<T> {
  final T? record;
  DraftCollection(this.record);
  @override
  Query<R> buildQuery<R>(
          {List<WhereClause> whereClauses = const [],
          bool whereDistinct = false,
          Sort whereSort = Sort.asc,
          FilterOperation? filter,
          List<SortProperty> sortBy = const [],
          List<DistinctProperty> distinctBy = const [],
          int? offset,
          int? limit,
          String? property}) =>
      DraftQuery<R>(record as R?);
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw StateError('Unexpected collection access');
}

class DraftQuery<T> implements Query<T> {
  final T? record;
  DraftQuery(this.record);
  @override
  Future<T?> findFirst() async => record;
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw StateError('Unexpected query');
}

class NoSearchActivity
    extends Bloc<ActivityFacilityEvent, ActivityFacilityState>
    implements ActivityFacilityBloc {
  NoSearchActivity() : super(const ActivityFacilityState.initial());
  @override
  Isar get isar => UnusedIsar();
  @override
  void add(ActivityFacilityEvent event) =>
      throw StateError('Bookmark list must not search remotely');
}

class NoSearchVisits extends Bloc<ScheduledVisitEvent, ScheduledVisitState>
    implements ScheduledVisitBloc {
  NoSearchVisits() : super(const ScheduledVisitState.initial());
  @override
  Isar get isar => DraftIsar();
  @override
  void add(ScheduledVisitEvent event) =>
      throw StateError('Bookmark list must not search remotely');
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw StateError('Unexpected visit access');
}

class RecordingActivity
    extends Bloc<ActivityFacilityEvent, ActivityFacilityState>
    implements ActivityFacilityBloc {
  final events = <ActivityFacilityEvent>[];
  RecordingActivity()
      : super(const ActivityFacilityState.paginatedLoaded(
            items: [], hasMore: false, totalCount: 0));
  void show(ActivityFacilityState state) => emit(state);

  @override
  Isar get isar => UnusedIsar();
  @override
  void add(ActivityFacilityEvent event) => events.add(event);
}

class EmptyAssessmentDrafts extends AssessmentDraftRepository {
  EmptyAssessmentDrafts() : super(UnusedIsar());
  @override
  Future<Set<String>> draftedPlanFacilityIds(
          {required String assessorId, required AssessmentPhase phase}) async =>
      {};
}

class RecordingVisits extends Bloc<ScheduledVisitEvent, ScheduledVisitState>
    implements ScheduledVisitBloc {
  final events = <ScheduledVisitEvent>[];
  RecordingVisits()
      : super(const ScheduledVisitState.loaded(
            items: [], hasMore: false, totalCount: 0));
  void show(ScheduledVisitState state) => emit(state);

  @override
  Isar get isar => DraftIsar();
  @override
  void add(ScheduledVisitEvent event) => events.add(event);
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw StateError('Unexpected visit access');
}

class FakeCounts extends Bloc<CacheAssetCountEvent, CacheAssetCountState>
    implements CacheAssetCountBloc {
  FakeCounts() : super(const CacheAssetCountState.initial());
  @override
  void add(CacheAssetCountEvent event) {} // local progress lookups only
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw StateError('Unexpected count access');
}

class FakeInit extends Bloc<InitEvent, InitState> implements AppInitialization {
  FakeInit() : super(const InitState.uninitialized());
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw StateError('Unexpected initialization');
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() async {
    FlutterSecureStorage.setMockInitialValues({});
    await envConfig.initialize();
  });
  InstallationBookmarkRepository installations() =>
      InstallationBookmarkRepository(
          tenantId: envConfig.variables.tenantId,
          userId: 'user',
          userType: 'FIELD_STAFF');
  AmcBookmarkRepository visits() => AmcBookmarkRepository(
      tenantId: envConfig.variables.tenantId, userId: 'user', userType: 'AMC');
  ActivityFacilityWorkflow facility(String id, String name) =>
      ActivityFacilityWorkflow(
          activityFacility: ActivityFacility(
              id: id, facility: Facility()..facilityName = name),
          status: 'ASSIGNED_TO_FIELD_STAFF');

  Widget app(Widget child,
      {ActivityFacilityBloc? activityBloc,
      bool supervisor = false,
      ScheduledVisitBloc? visitBloc}) {
    final router = AppRouter();
    addTearDown(router.dispose);
    final auth = FakeAuth();
    final type = UserTypeBloc();
    if (supervisor) type.add(const UserTypeEvent.typeSelected('supervisor'));
    final activity = activityBloc ?? NoSearchActivity();
    final visits = visitBloc ?? NoSearchVisits();
    final counts = FakeCounts();
    final init = FakeInit();
    final inboxType = InboxTypeBloc();
    final reportType = ReportTypeBloc();
    addTearDown(() async {
      await auth.close();
      await type.close();
      await activity.close();
      await visits.close();
      await counts.close();
      await init.close();
      await inboxType.close();
      await reportType.close();
    });
    return MultiBlocProvider(
        providers: [
          BlocProvider<InboxTypeBloc>.value(value: inboxType),
          BlocProvider<ReportTypeBloc>.value(value: reportType),
          BlocProvider<AuthBloc>.value(value: auth),
          BlocProvider<UserTypeBloc>.value(value: type),
          BlocProvider<ActivityFacilityBloc>.value(value: activity),
          BlocProvider<ScheduledVisitBloc>.value(value: visits),
          BlocProvider<CacheAssetCountBloc>.value(value: counts),
          BlocProvider<AppInitialization>.value(value: init),
        ],
        child: MaterialApp(
            theme: DigitTheme.instance.mobileTheme,
            home: StackRouterScope(
                controller: router,
                stateHash: 0,
                child: Scaffold(body: child))));
  }

  for (final labels in [
    (
      add: i18.installationBookmarks.add,
      remove: i18.installationBookmarks.remove
    ),
    (add: i18.amcBookmarks.add, remove: i18.amcBookmarks.remove),
  ]) {
    testWidgets('${labels.add} toggle is accessible and disabled while saving',
        (tester) async {
      var taps = 0;
      Widget button(bool selected, bool saving) => MaterialApp(
          theme: DigitTheme.instance.mobileTheme,
          home: Scaffold(
              body: ReportBookmarkButton(
                  selected: selected,
                  saving: saving,
                  onPressed: () => taps++,
                  addLabelKey: labels.add,
                  removeLabelKey: labels.remove)));
      await tester.pumpWidget(button(false, false));
      expect(find.byTooltip(labels.add), findsOneWidget);
      expect(find.byIcon(Icons.bookmark_border), findsOneWidget);
      final icon = tester.widget<IconButton>(find.byType(IconButton));
      expect(
          icon.color,
          Theme.of(tester.element(find.byType(IconButton)))
              .colorTheme
              .primary
              .primary1);
      expect(tester.getSize(find.byType(IconButton)).width,
          greaterThanOrEqualTo(48));
      await tester.tap(find.byType(IconButton));
      expect(taps, 1);
      await tester.pumpWidget(button(true, false));
      expect(find.byIcon(Icons.bookmark), findsOneWidget);
      expect(find.byTooltip(labels.remove), findsOneWidget);
      await tester.pumpWidget(button(true, true));
      expect(
          tester.widget<IconButton>(find.byType(IconButton)).onPressed, isNull);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });
  }

  testWidgets(
      'installation bookmarks list and search locally; unbookmark removes immediately',
      (tester) async {
    await installations().save(facility('one', 'Clinic One'));
    await installations().save(facility('two', 'Clinic Two'));
    await tester
        .pumpWidget(app(const SelectHealthFacilityPage(bookmarksOnly: true)));
    await tester.pumpAndSettle();
    expect(find.text('Clinic One'), findsOneWidget);
    expect(find.text('Clinic Two'), findsOneWidget);
    expect(find.byIcon(Icons.bookmark), findsNWidgets(2));
    await tester.enterText(find.byType(TextField), 'One');
    await tester.pump(searchDebounceDuration);
    await tester.pumpAndSettle();
    expect(find.text('Clinic One'), findsOneWidget);
    expect(find.text('Clinic Two'), findsNothing);
    tester.testTextInput.hide();
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.byIcon(Icons.bookmark));
    await tester.tap(find.byIcon(Icons.bookmark));
    await tester.pumpAndSettle();
    expect(find.text(i18.common.noMatchingFacilitiesFound), findsOneWidget);
    expect(await installations().ids(), {'two'});
    expect(tester.takeException(), isNull);
  });

  testWidgets('AMC empty bookmark list does not search remotely',
      (tester) async {
    await tester
        .pumpWidget(app(const AmcSelectFacilityPage(bookmarksOnly: true)));
    await tester.pumpAndSettle();
    expect(find.text(i18.amcBookmarks.empty), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'x');
    await tester.pump(searchDebounceDuration);
    await tester.pumpAndSettle();
    expect(find.text(i18.common.noMatchingFacilitiesFound), findsOneWidget);
    await tester.enterText(find.byType(TextField), '   ');
    await tester.pump(searchDebounceDuration);
    await tester.pumpAndSettle();
    expect(find.text(i18.amcBookmarks.empty), findsOneWidget);
    await tester.enterText(find.byType(TextField), '');
    await tester.pump(searchDebounceDuration);
    await tester.pumpAndSettle();
    expect(find.text(i18.amcBookmarks.empty), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets(
      'AMC bookmarked visit resumes its local draft and removes locally',
      (tester) async {
    await visits().save(ScheduledVisit(
        id: 'one',
        status: 'SCHEDULED',
        facility: Facility()..facilityName = 'AMC Clinic'));
    await tester
        .pumpWidget(app(const AmcSelectFacilityPage(bookmarksOnly: true)));
    await tester.pumpAndSettle();
    expect(find.text('AMC Clinic'), findsOneWidget);
    expect(
        await AmcDynamicFormRepository().resolveFormActionLabel(
            isar: DraftIsar(),
            scheduledVisitId: 'one',
            schemaKey: 'AssetForm.AMC_SCHEDULED_MAINTENANCE',
            origin: FormOrigin.overallSummary),
        'Resume');
    expect(
        tester
            .widget<AMCInstallationReportCard>(
                find.byType(AMCInstallationReportCard))
            .label,
        'Resume');
    await tester.ensureVisible(find.byIcon(Icons.bookmark));
    await tester.tap(find.byIcon(Icons.bookmark));
    await tester.pumpAndSettle();
    expect(find.text(i18.amcBookmarks.empty), findsOneWidget);
    expect(await visits().count(), 0);
    expect(tester.takeException(), isNull);
  });

  for (final amc in [false, true]) {
    testWidgets(
        '${amc ? 'AMC' : 'installation'} bookmark load failure has a working retry',
        (tester) async {
      final key =
          'reportBookmarks:["${amc ? 'amc' : 'installation'}","${envConfig.variables.tenantId}","user","${amc ? 'AMC' : 'FIELD_STAFF'}"]';
      FlutterSecureStorage.setMockInitialValues({key: 'invalid json'});
      await tester.pumpWidget(app(amc
          ? const AmcSelectFacilityPage(bookmarksOnly: true)
          : const SelectHealthFacilityPage(bookmarksOnly: true)));
      await tester.pumpAndSettle();
      expect(
          find.text(amc
              ? i18.amcBookmarks.saveFailed
              : i18.installationBookmarks.saveFailed),
          findsOneWidget);
      FlutterSecureStorage.setMockInitialValues({});
      await tester.tap(find.text(i18.common.retry));
      await tester.pumpAndSettle();
      expect(
          find.text(
              amc ? i18.amcBookmarks.empty : i18.installationBookmarks.empty),
          findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }

  for (final amc in [false, true]) {
    testWidgets(
        '${amc ? 'AMC' : 'installation'} home count refreshes after returning',
        (tester) async {
      if (amc) {
        await visits().save(const ScheduledVisit(id: 'one'));
      } else {
        await installations().save(facility('one', 'Clinic'));
      }
      await tester.pumpWidget(app(SingleChildScrollView(
          child: ReportBookmarksHomeCard<dynamic>(
              amc: amc,
              onOpen: () async {
                if (amc) {
                  await visits().remove('one');
                } else {
                  await installations().remove('one');
                }
              }))));
      await tester.pumpAndSettle();
      expect(tester.widget<ReportCard>(find.byType(ReportCard)).badgeCount, 1);
      tester.widget<ReportCard>(find.byType(ReportCard)).onPress();
      await tester.pumpAndSettle();
      expect(tester.widget<ReportCard>(find.byType(ReportCard)).badgeCount, 0);
      expect(tester.takeException(), isNull);
    });
  }
  for (final amc in [false, true]) {
    testWidgets(
        '${amc ? 'AMC' : 'installation'} home refresh token reloads the count',
        (tester) async {
      Widget home(int token) => ReportBookmarksHomeCard<dynamic>(
          key: const ValueKey('bookmarks'),
          amc: amc,
          refreshToken: token,
          onOpen: () async {});
      await tester.pumpWidget(app(SingleChildScrollView(child: home(0))));
      await tester.pumpAndSettle();
      expect(tester.widget<ReportCard>(find.byType(ReportCard)).badgeCount, 0);
      if (amc) {
        await visits().save(const ScheduledVisit(id: 'one'));
      } else {
        await installations().save(facility('one', 'Clinic'));
      }
      await tester.pumpWidget(app(SingleChildScrollView(child: home(1))));
      await tester.pumpAndSettle();
      expect(tester.widget<ReportCard>(find.byType(ReportCard)).badgeCount, 1);
      expect(tester.takeException(), isNull);
    });
  }
  Future<void> filter(WidgetTester tester, String code,
      {bool apply = true}) async {
    await tester.ensureVisible(find.byIcon(Icons.import_export));
    await tester.tap(find.byIcon(Icons.import_export));
    await tester.pumpAndSettle();
    final radio = tester.widget<RadioList>(find.byType(RadioList));
    expect(radio.radioDigitButtons.map((option) => option.code),
        ['DESC', 'ASC', 'BOOKMARKED']);
    radio.onChanged(RadioButtonModel(code: code, name: code));
    await tester.pump();
    if (apply) {
      tester
          .widgetList<DigitButton>(find.byType(DigitButton))
          .singleWhere((button) => button.label == i18.common.sort)
          .onPressed();
    } else {
      Navigator.of(tester.element(find.byType(RadioList))).pop();
    }
    await tester.pumpAndSettle();
  }

  for (final mode in AssessmentMode.values) {
    testWidgets('$mode only checks internet when adding a bookmark',
        (tester) async {
      final bookmarks = AssessmentBookmarkRepository(
          tenantId: envConfig.variables.tenantId,
          assessorId: 'user',
          phase: mode == AssessmentMode.remote
              ? AssessmentPhase.PHONE
              : AssessmentPhase.FIELD);
      const item = AssessmentQueueFacility(
          planFacilityId: 'online-check', facilityName: 'Online Clinic');
      await bookmarks.save(item);
      final dio = Dio();
      dio.interceptors.add(InterceptorsWrapper(onRequest: (options, handler) {
        handler
            .resolve(Response(requestOptions: options, statusCode: 200, data: {
          'queue': [item.toJson()],
          'count': 1
        }));
      }));
      final bloc = AssessmentQueueBloc(
          repository: AssessmentQueueRepository(dio: dio),
          draftRepository: EmptyAssessmentDrafts(),
          assessmentMode: mode,
          assessorId: 'user',
          bookmarkRepository: bookmarks)
        ..add(const AssessmentQueueLoadInitial(sortOrder: 'BOOKMARKED'));
      addTearDown(bloc.close);
      var checks = 0;
      var offline = true;
      await tester.pumpWidget(app(BlocProvider.value(
          value: bloc,
          child: AssessmentSelectFacilityView(
              assessmentMode: mode,
              bookmarksOnly: true,
              ensureOnline: () async {
                checks++;
                if (offline) throw const NetworkException('No internet access');
              }))));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.byIcon(Icons.bookmark));
      await tester.tap(find.byIcon(Icons.bookmark));
      await tester.pumpAndSettle();
      expect(await bookmarks.ids(), isEmpty);
      expect(checks, 0);
      await filter(tester, 'ASC');
      await tester.ensureVisible(find.byIcon(Icons.bookmark_border));
      await tester.tap(find.byIcon(Icons.bookmark_border));
      await tester.pumpAndSettle();
      expect(await bookmarks.ids(), isEmpty);
      expect(find.text(i18.assessmentBookmarks.onlineRequired), findsOneWidget);
      offline = false;
      await tester.tap(find.byIcon(Icons.bookmark_border));
      await tester.pumpAndSettle();
      expect(await bookmarks.ids(), {'online-check'});
      expect(checks, 2);
    });
  }

  for (final mode in AssessmentMode.values) {
    testWidgets(
        '$mode assessment filter searches locally, removes bookmarks and restores normal loading',
        (tester) async {
      final phase = mode == AssessmentMode.remote
          ? AssessmentPhase.PHONE
          : AssessmentPhase.FIELD;
      final bookmarks = AssessmentBookmarkRepository(
          tenantId: envConfig.variables.tenantId,
          assessorId: 'user',
          phase: phase);
      await bookmarks.save(const AssessmentQueueFacility(
          planFacilityId: 'one', facilityName: 'Assessment Clinic'));
      var requests = 0;
      final dio = Dio();
      dio.interceptors.add(InterceptorsWrapper(onRequest: (options, handler) {
        requests++;
        handler.resolve(Response(
            requestOptions: options,
            statusCode: 200,
            data: {'queue': [], 'count': 0}));
      }));
      final bloc = AssessmentQueueBloc(
          repository: AssessmentQueueRepository(
              dio: dio,
              tenantId: envConfig.variables.tenantId,
              assessorId: 'user'),
          draftRepository: EmptyAssessmentDrafts(),
          assessmentMode: mode,
          assessorId: 'user',
          bookmarkRepository: bookmarks)
        ..add(const AssessmentQueueLoadInitial());
      addTearDown(bloc.close);
      await tester.pumpWidget(app(BlocProvider.value(
          value: bloc,
          child: AssessmentSelectFacilityView(assessmentMode: mode))));
      await tester.pumpAndSettle();
      final initialRequests = requests;
      await filter(tester, 'BOOKMARKED', apply: false);
      expect(find.text('Assessment Clinic'), findsNothing);
      await filter(tester, 'BOOKMARKED');
      expect(find.text('Assessment Clinic'), findsOneWidget);
      await tester.enterText(find.byType(TextField), 'A');
      await tester.pumpAndSettle(const Duration(milliseconds: 350));
      expect(find.text('Assessment Clinic'), findsOneWidget);
      expect(requests, initialRequests);
      await tester.ensureVisible(find.byIcon(Icons.bookmark));
      await tester.tap(find.byIcon(Icons.bookmark));
      await tester.pumpAndSettle();
      expect(find.text(i18.common.noMatchingFacilitiesFound), findsOneWidget);
      expect(requests, initialRequests);
      await filter(tester, 'ASC');
      expect(requests, greaterThan(initialRequests));
      await filter(tester, 'BOOKMARKED');
      final beforeClear = requests;
      await tester.tap(find.byIcon(Icons.import_export));
      await tester.pumpAndSettle();
      tester
          .widgetList<DigitButton>(find.byType(DigitButton))
          .singleWhere((button) => button.label == i18.common.clear)
          .onPressed();
      await tester.pumpAndSettle();
      expect(requests, greaterThan(beforeClear));
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets(
      'AMC New Report filter applies locally and restores normal loading',
      (tester) async {
    await visits().save(ScheduledVisit(
        id: 'one',
        status: 'SCHEDULED',
        facility: Facility()..facilityName = 'AMC Clinic'));
    await visits().save(ScheduledVisit(
        id: 'other',
        status: 'APPROVED',
        facility: Facility()..facilityName = 'Approved Clinic'));
    final bloc = RecordingVisits();
    await tester
        .pumpWidget(app(const AmcSelectFacilityPage(), visitBloc: bloc));
    await tester.pumpAndSettle();
    final requests = bloc.events.length;
    await filter(tester, 'BOOKMARKED', apply: false);
    expect(find.text('AMC Clinic'), findsNothing);
    await filter(tester, 'BOOKMARKED');
    expect(find.text('AMC Clinic'), findsOneWidget);
    expect(find.text('Approved Clinic'), findsNothing);
    await tester.enterText(find.byType(TextField), 'A');
    await tester.pump(searchDebounceDuration);
    await tester.pumpAndSettle();
    expect(find.text('AMC Clinic'), findsOneWidget);
    expect(bloc.events.length, requests);
    await filter(tester, 'ASC');
    expect(bloc.events.length, greaterThan(requests));
    await filter(tester, 'BOOKMARKED');
    await tester.tap(find.byIcon(Icons.import_export));
    await tester.pumpAndSettle();
    final beforeClear = bloc.events.length;
    tester
        .widgetList<DigitButton>(find.byType(DigitButton))
        .singleWhere((button) => button.label == i18.common.clear)
        .onPressed();
    await tester.pumpAndSettle();
    expect(bloc.events.length, greaterThan(beforeClear));
    expect(tester.takeException(), isNull);
  });

  testWidgets(
      'AMC Inbox bookmarks keep local search across status tabs and remove immediately',
      (tester) async {
    await visits().save(ScheduledVisit(
        id: 'rejected',
        status: 'REJECTED',
        facility: Facility()..facilityName = 'Rejected Clinic'));
    await visits().save(ScheduledVisit(
        id: 'approved',
        status: 'APPROVED',
        facility: Facility()..facilityName = 'Approved Clinic'));
    final bloc = RecordingVisits();
    await tester.pumpWidget(app(const AmcInboxPage(), visitBloc: bloc));
    await tester.pumpAndSettle();
    final requests = bloc.events.length;
    await filter(tester, 'BOOKMARKED');
    expect(find.text('Rejected Clinic'), findsOneWidget);
    expect(find.text('Approved Clinic'), findsNothing);
    await tester.enterText(find.byType(TextField), 'C');
    await tester.pump(searchDebounceDuration);
    await tester.pumpAndSettle();
    tester.widget<DigitTabBar>(find.byType(DigitTabBar)).onTabSelected(1);
    await tester.pumpAndSettle();
    expect(find.text('Approved Clinic'), findsOneWidget);
    expect(find.byTooltip(i18.amcBookmarks.remove), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'Clinic');
    await tester.pump(searchDebounceDuration);
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.byIcon(Icons.bookmark));
    await tester.tap(find.byIcon(Icons.bookmark));
    await tester.pumpAndSettle();
    expect(find.text(i18.common.noMatchingFacilitiesFound), findsOneWidget);
    expect(bloc.events.length, requests);
    await filter(tester, 'DESC');
    expect(bloc.events.length, greaterThan(requests));
    expect(tester.takeException(), isNull);
  });

  for (final inbox in [false, true]) {
    testWidgets(
        '${inbox ? 'Inbox' : 'New installation'} shows loading, Retry, and genuine empty results',
        (tester) async {
      final activity = RecordingActivity();
      await tester.pumpWidget(app(
          inbox ? const InboxPage() : const SelectHealthFacilityPage(),
          activityBloc: activity));
      // Even when the shared bloc holds another screen's result on first entry.
      expect(find.byType(CircularProgressIndicator), findsWidgets);
      activity.show(const ActivityFacilityState.searchLoading());
      await tester.pump();
      activity.show(const ActivityFacilityState.loading());
      await tester.pump();
      activity.show(const ActivityFacilityState.reportCountsLoaded(
          newReportCount: 0, inboxCount: 0, submittedCount: 0));
      await tester.pump();
      expect(find.byType(CircularProgressIndicator), findsWidgets);
      activity.show(const ActivityFacilityState.listFailure());
      await tester.pumpAndSettle();
      expect(find.text(i18.home.somethingWentWrong), findsOneWidget);
      expect(find.text(i18.common.retry), findsOneWidget);
      final beforeRetry = activity.events.length;
      await tester.tap(find.text(i18.common.retry));
      expect(activity.events.length, beforeRetry + 1);
      activity.show(const ActivityFacilityState.paginatedLoaded(
          items: [], hasMore: false, totalCount: 0));
      await tester.pumpAndSettle();
      expect(find.text(i18.common.retry), findsNothing);
      expect(find.byType(CircularProgressIndicator), findsNothing);
      final emptyMessage = inbox
          ? i18.inbox.noProjectsToDisplay
          : i18.selectHealthFacility.noProjectsFound;
      expect(find.text(emptyMessage), findsOneWidget);
      activity.show(const ActivityFacilityState.loading());
      await tester.pump();
      activity.show(const ActivityFacilityState.inCache(false));
      await tester.pumpAndSettle();
      expect(find.byType(CircularProgressIndicator), findsNothing);
      expect(find.text(i18.common.retry), findsNothing);
      expect(find.text(emptyMessage), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
        '${inbox ? 'Inbox' : 'New installation'} Retry preserves search and sort',
        (tester) async {
      final activity = RecordingActivity();
      await tester.pumpWidget(app(
          inbox ? const InboxPage() : const SelectHealthFacilityPage(),
          activityBloc: activity));
      await tester.pumpAndSettle();
      if (inbox) {
        tester.widget<DigitTabBar>(find.byType(DigitTabBar)).onTabSelected(1);
        await tester.pumpAndSettle();
      }
      await tester.enterText(find.byType(TextField), 'Clinic');
      await tester.pump(searchDebounceDuration);
      await tester.pumpAndSettle();
      final search = activity.events.last;
      activity.show(const ActivityFacilityState.listFailure());
      await tester.pumpAndSettle();
      await tester.tap(find.text(i18.common.retry));
      expect(activity.events.last, search);
      await tester.enterText(find.byType(TextField), '');
      await tester.pump(searchDebounceDuration);
      await tester.pumpAndSettle();
      await filter(tester, 'ASC');
      final sorted = activity.events.last;
      activity.show(const ActivityFacilityState.searchLoading());
      await tester.pump();
      activity.show(const ActivityFacilityState.listFailure());
      await tester.pumpAndSettle();
      await tester.tap(find.text(i18.common.retry));
      expect(activity.events.last, sorted);
    });
  }

  for (final page in <String, Widget>{
    'New installation': const SelectHealthFacilityPage(),
    'Installation Inbox': const InboxPage(),
    'AMC New Report': const AmcSelectFacilityPage(),
    'AMC Inbox': const AmcInboxPage(),
  }.entries) {
    final amc = page.key.startsWith('AMC');
    for (final size in [0, 1, 6]) {
      testWidgets(
          '${page.key} pull refreshes $size rows and finishes on success/failure',
          (tester) async {
        final activity = RecordingActivity();
        final visitBloc = RecordingVisits();
        final facilities =
            List.generate(size, (i) => facility('$i', 'Clinic $i'));
        final scheduled = List.generate(
            size,
            (i) => ScheduledVisit(
                id: '$i',
                status: 'SCHEDULED',
                facility: Facility()..facilityName = 'Clinic $i'));
        void ready() {
          if (amc) {
            visitBloc.show(ScheduledVisitState.loaded(
                items: scheduled, hasMore: false, totalCount: size));
          } else {
            activity.show(ActivityFacilityState.paginatedLoaded(
                items: facilities, hasMore: false, totalCount: size));
          }
        }

        List<Object> requests() => amc
            ? visitBloc.events
                .where((event) => event.maybeWhen(
                    loadInitial: (_, __, ___) => true, orElse: () => false))
                .toList()
            : activity.events
                .where((event) =>
                    event is FetchActivityFacilityByWorkflowEvent ||
                    event is FetchActivityFacilitySortedEvent ||
                    event is FetchActivityFacilityBySearchEvent)
                .toList();
        ready();
        await tester.pumpWidget(
            app(page.value, activityBloc: activity, visitBloc: visitBloc));
        await tester.pumpAndSettle();
        for (final fail in [false, true]) {
          final before = requests().length;
          await tester.drag(
              find.byType(CustomScrollView).first, const Offset(0, 450));
          await tester.pump();
          await tester.pump(const Duration(seconds: 1));
          expect(requests().length, before + 1);
          var completed = false;
          tester
              .state<RefreshIndicatorState>(find.byType(RefreshIndicator))
              .show()
              .then((_) => completed = true);
          await tester.pump();
          expect(completed, isFalse);
          if (amc) {
            visitBloc.show(const ScheduledVisitState.loading());
          } else {
            activity.show(const ActivityFacilityState.searchLoading());
          }
          await tester.pump();
          if (fail) {
            if (amc) {
              visitBloc.show(const ScheduledVisitState.failure('Offline'));
            } else {
              activity.show(const ActivityFacilityState.listFailure());
            }
          } else {
            ready();
          }
          await tester.pumpAndSettle();
          expect(completed, isTrue);
          expect(tester.takeException(), isNull);
        }
      });
    }

    testWidgets(
        '${page.key} refresh preserves criteria and reloads bookmarks locally',
        (tester) async {
      final activity = RecordingActivity();
      final visitBloc = RecordingVisits();
      List<Object> requests() => amc
          ? visitBloc.events
              .where((event) => event.maybeWhen(
                  loadInitial: (_, __, ___) => true, orElse: () => false))
              .toList()
          : activity.events
              .where((event) =>
                  event is FetchActivityFacilityByWorkflowEvent ||
                  event is FetchActivityFacilitySortedEvent ||
                  event is FetchActivityFacilityBySearchEvent)
              .toList();
      void finish() {
        if (amc) {
          visitBloc.show(const ScheduledVisitState.loading());
        } else {
          activity.show(const ActivityFacilityState.searchLoading());
        }
      }

      Future<void> refreshAndCompare() async {
        final expected = requests().last;
        final before = requests().length;
        await tester.drag(
            find.byType(CustomScrollView).first, const Offset(0, 450));
        await tester.pump();
        await tester.pump(const Duration(seconds: 1));
        expect(requests().length, before + 1);
        expect(requests().last, expected);
        finish();
        await tester.pump();
        if (amc) {
          visitBloc.show(const ScheduledVisitState.loaded(
              items: [], hasMore: false, totalCount: 0));
        } else {
          activity.show(const ActivityFacilityState.paginatedLoaded(
              items: [], hasMore: false, totalCount: 0));
        }
        await tester.pumpAndSettle();
      }

      await tester.pumpWidget(
          app(page.value, activityBloc: activity, visitBloc: visitBloc));
      await tester.pumpAndSettle();
      if (page.key.contains('Inbox')) {
        tester.widget<DigitTabBar>(find.byType(DigitTabBar)).onTabSelected(1);
        await tester.pumpAndSettle();
      }
      await tester.enterText(find.byType(TextField), 'Clinic');
      await tester.pump(searchDebounceDuration);
      await tester.pumpAndSettle();
      await refreshAndCompare();
      await tester.enterText(find.byType(TextField), '');
      await tester.pump(searchDebounceDuration);
      await tester.pumpAndSettle();
      await filter(tester, 'ASC');
      await refreshAndCompare();
      await filter(tester, 'BOOKMARKED');
      final before = requests().length;
      await tester.drag(
          find.byType(CustomScrollView).first, const Offset(0, 450));
      await tester.pumpAndSettle();
      expect(requests().length, before);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('AMC home keeps its three normal cards', (tester) async {
    await tester.pumpWidget(app(const AmcReportHomePage()));
    await tester.pumpAndSettle();
    expect(find.byType(ReportCard), findsNWidgets(3));
    expect(find.byIcon(Icons.bookmark), findsNothing);
  });

  testWidgets(
      'New Report filter switches locally, keeps search, and restores normal loading',
      (tester) async {
    await installations().save(facility('one', 'Clinic One'));
    final activity = RecordingActivity();
    await tester.pumpWidget(
        app(const SelectHealthFacilityPage(), activityBloc: activity));
    await tester.pumpAndSettle();
    final initialRequests = activity.events.length;
    await filter(tester, 'BOOKMARKED', apply: false);
    expect(find.text('Clinic One'), findsNothing);
    expect(activity.events.length, initialRequests);
    await filter(tester, 'BOOKMARKED');
    expect(find.text('Clinic One'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'C');
    await tester.pump(searchDebounceDuration);
    await tester.pumpAndSettle();
    expect(find.text('Clinic One'), findsOneWidget);
    expect(activity.events.length, initialRequests);
    await filter(tester, 'DESC');
    expect(activity.events.length, greaterThan(initialRequests));
    expect(find.text('Clinic One'), findsNothing);
    await filter(tester, 'BOOKMARKED');
    final beforeClear = activity.events.length;
    await tester.tap(find.byIcon(Icons.import_export));
    await tester.pumpAndSettle();
    tester
        .widgetList<DigitButton>(find.byType(DigitButton))
        .singleWhere((button) => button.label == i18.common.clear)
        .onPressed();
    await tester.pumpAndSettle();
    expect(activity.events.length, greaterThan(beforeClear));
    expect(find.text('Clinic One'), findsNothing);
  });

  testWidgets(
      'Inbox bookmark filter respects tabs and unbookmarking without remote searches',
      (tester) async {
    await installations().save(facility('rejected', 'Rejected Clinic')
        .copyWith(status: 'REJECTED_BY_FIELD_SUPERVISOR'));
    await installations().save(facility('approved', 'Approved Clinic')
        .copyWith(status: 'APPROVED_BY_SUPERVISOR'));
    await installations().save(facility('assigned', 'Assigned Clinic'));
    final activity = RecordingActivity();
    await tester.pumpWidget(app(const InboxPage(), activityBloc: activity));
    await tester.pumpAndSettle();
    final initialRequests = activity.events.length;
    await filter(tester, 'BOOKMARKED');
    expect(find.text('Rejected Clinic'), findsOneWidget);
    expect(find.text('Approved Clinic'), findsNothing);
    expect(find.text('Assigned Clinic'), findsNothing);
    tester.widget<DigitTabBar>(find.byType(DigitTabBar)).onTabSelected(1);
    await tester.pumpAndSettle();
    expect(find.text('Approved Clinic'), findsOneWidget);
    expect(find.text('Rejected Clinic'), findsNothing);
    await tester.enterText(find.byType(TextField), 'Approved');
    await tester.pump(searchDebounceDuration);
    tester.testTextInput.hide();
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.byIcon(Icons.bookmark));
    await tester.tap(find.byIcon(Icons.bookmark));
    await tester.pumpAndSettle();
    expect(find.text('Approved Clinic'), findsNothing);
    expect(find.text(i18.common.noMatchingFacilitiesFound), findsOneWidget);
    expect(activity.events.length, initialRequests);
    await filter(tester, 'ASC');
    expect(activity.events.length, greaterThan(initialRequests));
  });
  testWidgets(
      'supervisor Inbox bookmarks follow review, rejected and approved tabs',
      (tester) async {
    final repo = InstallationBookmarkRepository(
        tenantId: envConfig.variables.tenantId,
        userId: 'user',
        userType: 'SUPERVISOR');
    for (final entry in [
      ('review', 'SUBMITTED_BY_FIELD_STAFF'),
      ('rejected', 'REJECTED_BY_QC_SPOC'),
      ('approved', 'APPROVED_BY_QC_SPOC'),
    ]) {
      await repo.save(facility(entry.$1, entry.$1).copyWith(status: entry.$2));
    }
    final activity = RecordingActivity();
    await tester.pumpWidget(
        app(const InboxPage(), activityBloc: activity, supervisor: true));
    await tester.pumpAndSettle();
    final requests = activity.events.length;
    await filter(tester, 'BOOKMARKED');
    expect(find.text('review'), findsOneWidget);
    expect(find.text('rejected'), findsNothing);
    tester.widget<DigitTabBar>(find.byType(DigitTabBar)).onTabSelected(1);
    await tester.pumpAndSettle();
    expect(find.text('rejected'), findsOneWidget);
    expect(find.text('review'), findsNothing);
    tester.widget<DigitTabBar>(find.byType(DigitTabBar)).onTabSelected(2);
    await tester.pumpAndSettle();
    expect(find.text('approved'), findsOneWidget);
    expect(find.text('rejected'), findsNothing);
    expect(activity.events.length, requests);
  });

  testWidgets('installation home keeps its three existing sections',
      (tester) async {
    await tester.pumpWidget(
        app(const InstallationReportPage(), activityBloc: RecordingActivity()));
    await tester.pumpAndSettle();
    expect(find.byType(ReportCard), findsNWidgets(3));
    expect(find.text(i18.installationBookmarks.title), findsNothing);
    expect(find.byType(ReportBookmarksHomeCard<ActivityFacilityWorkflow>),
        findsNothing);
  });
}
