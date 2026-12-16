import 'package:digit_ui_components/enum/app_enums.dart';
import 'package:digit_ui_components/models/RadioButtonModel.dart';
import 'package:digit_ui_components/theme/ComponentTheme/digit_tab_bar_theme.dart';
import 'package:digit_ui_components/theme/TextTheme/digit_text_theme.dart';
import 'package:digit_ui_components/theme/colors.dart';
import 'package:digit_ui_components/theme/digit_extended_theme.dart';
import 'package:digit_ui_components/theme/spacers.dart';
import 'package:digit_ui_components/widgets/atoms/digit_button.dart';
import 'package:digit_ui_components/widgets/atoms/digit_radio_list.dart';
import 'package:digit_ui_components/widgets/atoms/digit_search_form_input.dart';
import 'package:digit_ui_components/widgets/atoms/digit_tab.dart';
import 'package:digit_ui_components/widgets/atoms/pop_up_card.dart';
import 'package:digit_ui_components/widgets/molecules/digit_card.dart';
import 'package:digit_ui_components/widgets/molecules/show_pop_up.dart';
import 'package:digit_ui_components/widgets/scrollable_content.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../blocs/inbox_type/inbox_type.dart';
import '../blocs/report_type/report_type.dart';
import '../blocs/scheduled_visit/scheduled_visit.dart';
import '../blocs/selected_amc_origin/selected_amc_origin.dart';
import '../blocs/selected_scheduled_visit/selected_scheduled_visit.dart';
import '../blocs/user_type/user_type.dart';
import '../model/scheduled_visit/scheduled_visit.dart';
import '../router/app_router.dart';
import '../utils/debouncer.dart';
import '../utils/extensions.dart';
import '../utils/i18_key_constants.dart' as i18;
import '../utils/utils.dart';
import '../widgets/facility_list_controls.dart';
import '../widgets/cards/inbox_report_card.dart';
import '../widgets/bookmarks/report_bookmarks.dart';
import '../widgets/header/back_navigation_help_header.dart';
import '../widgets/progress_indicator/loading_indicator.dart';
import 'amc_select_facility.dart';

@RoutePage()
class AmcInboxPage extends StatefulWidget {
  const AmcInboxPage({super.key});

  @override
  State<AmcInboxPage> createState() => _AmcInboxPageState();
}

class _AmcInboxPageState extends State<AmcInboxPage>
    with ReportBookmarksState<AmcInboxPage, ScheduledVisit> {
  int _selectedTabIndex = 0;
  String _searchQuery = '';
  final _searchDebouncer = Debouncer();
  String? _sortDirection;
  bool get _bookmarksOnly => _sortDirection == 'BOOKMARKED';

  Future<void> _refreshVisits() async {
    if (_bookmarksOnly) return _reloadBookmarks();
    final bloc = context.read<ScheduledVisitBloc>();
    final completed = bloc.stream.firstWhere((state) => state.maybeWhen(
        loaded: (_, __, ___, ____, _____) => true,
        failure: (_) => true,
        orElse: () => false));
    _fetchProjects(_selectedTabIndex);
    await completed;
  }

  Future<void> _reloadBookmarks() =>
      loadBookmarks(only: _bookmarksOnly, query: _searchQuery);

  @override
  void dispose() {
    _searchDebouncer.cancel();
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      bookmarks = reportBookmarksFor<ScheduledVisit>(context, amc: true);
      bookmarkSaveFailedKey = i18.amcBookmarks.saveFailed;
      _reloadBookmarks();
      context.read<InboxTypeBloc>().add(const InboxTypeEvent.typeSelected(1));
      _fetchProjects(_selectedTabIndex);
    });
  }

  List<String> _statusesForTab(int tabIndex) {
    if (tabIndex == 0) {
      return [WORKFLOW_STATUS_AMC_FIELD_STAFF.REJECTED.name];
    } else {
      return [WORKFLOW_STATUS_AMC_FIELD_STAFF.APPROVED.name];
    }
  }

  void _fetchProjects(int tabIndex) {
    _searchDebouncer.cancel();
    context
        .read<ReportTypeBloc>()
        .add(const ReportTypeEvent.typeSelected("inbox"));

    if (_bookmarksOnly) {
      _reloadBookmarks();
      return;
    }
    final statuses = _statusesForTab(tabIndex);
    if (_searchQuery.isNotEmpty) {
      context.read<ScheduledVisitBloc>().add(
            ScheduledVisitEvent.loadInitial(
              statuses: statuses,
              query: _searchQuery,
            ),
          );
    } else if (_sortDirection != null) {
      context.read<ScheduledVisitBloc>().add(
            ScheduledVisitEvent.loadInitial(
              statuses: statuses,
              sortDirection: _sortDirection,
            ),
          );
    } else {
      context
          .read<ScheduledVisitBloc>()
          .add(ScheduledVisitEvent.loadInitial(statuses: statuses));
    }
  }

  void _onTabChanged(int index, UserTypeState userState) {
    setState(() {
      _selectedTabIndex = index;
      _searchQuery = '';
      if (!_bookmarksOnly) _sortDirection = null;
    });

    context.read<InboxTypeBloc>().add(InboxTypeEvent.typeSelected(index + 1));
    _fetchProjects(index);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final textTheme = theme.digitTextTheme(context);

    return BlocBuilder<UserTypeBloc, UserTypeState>(
      builder: (context, userState) {
        final tabs = [
          context.translate(i18.inbox.rejected),
          context.translate(i18.inbox.approved),
        ];

        return NotificationListener<ScrollNotification>(
          onNotification: (notification) {
            if (!_bookmarksOnly && notification is ScrollUpdateNotification) {
              final max = notification.metrics.maxScrollExtent;
              final current = notification.metrics.pixels;

              if (current > max - 200) {
                final bloc = context.read<ScheduledVisitBloc>();
                bloc.state.maybeWhen(
                  loaded:
                      (items, hasMore, totalCount, fromCache, isLoadingMore) {
                    if (hasMore && !isLoadingMore) {
                      bloc.add(
                        ScheduledVisitEvent.loadMore(
                          statuses: _statusesForTab(_selectedTabIndex),
                          query: _searchQuery.isNotEmpty ? _searchQuery : null,
                          sortDirection: _sortDirection,
                        ),
                      );
                    }
                  },
                  orElse: () {},
                );
              }
            }
            return false;
          },
          child: Scaffold(
            body: RefreshableFacilityList(
              onRefresh: _refreshVisits,
              child: ScrollableContent(
                backgroundColor: theme.colorTheme.generic.background,
                header: const BackNavigationHelpHeaderWidget(
                  showBackNavigation: true,
                  showHelp: false,
                ),
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(
                        vertical: spacer2, horizontal: spacer4),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text(
                              context.translate(i18.inbox.title),
                              style: textTheme.headingXl.copyWith(
                                  color: theme.colorTheme.primary.primary2),
                            ),
                          ],
                        ),
                        const SizedBox(height: spacer4),
                        SizedBox(
                          height: spacer12 + spacer1,
                          child: LayoutBuilder(
                            builder: (context, constraints) {
                              return DigitTabBar(
                                tabs: tabs,
                                initialIndex: _selectedTabIndex,
                                onTabSelected: (index) =>
                                    _onTabChanged(index, userState),
                                tabBarThemeData:
                                    DigitTabBarThemeData.defaultTheme(context)
                                        .copyWith(
                                            tabWidth: constraints.maxWidth /
                                                tabs.length,
                                            padding: EdgeInsets.zero),
                              );
                            },
                          ),
                        ),
                        const SizedBox(height: spacer4),
                        DigitCard(
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: DigitSearchFormInput(
                                    innerLabel: context.translate(
                                        i18.inbox.searchHealthFacility),
                                    suffixIcon: Icons.search,
                                    onChange: (text) {
                                      setState(() {
                                        _searchQuery = text;
                                        if (!_bookmarksOnly) {
                                          _sortDirection = null;
                                        }
                                      });
                                      if (_bookmarksOnly || text.isEmpty) {
                                        _fetchProjects(_selectedTabIndex);
                                      } else if (text.length >=
                                          minFacilitySearchQueryLength) {
                                        _searchDebouncer.run(() {
                                          if (mounted) {
                                            _fetchProjects(_selectedTabIndex);
                                          }
                                        });
                                      } else {
                                        _searchDebouncer.cancel();
                                      }
                                    },
                                    iconColor: const Light().primary2,
                                    enableBorder: OutlineInputBorder(
                                      borderRadius:
                                          BorderRadius.circular(spacer1),
                                      borderSide: BorderSide(
                                          color:
                                              theme.colorTheme.text.secondary),
                                    ),
                                    focusBorder: OutlineInputBorder(
                                      borderRadius:
                                          BorderRadius.circular(spacer1),
                                      borderSide: BorderSide(
                                          color:
                                              theme.colorTheme.text.secondary),
                                    ),
                                  ),
                                ),
                                GestureDetector(
                                  onTap: () => _showSortPopup(
                                      textTheme, theme, userState),
                                  child: Row(
                                    children: [
                                      Icon(
                                        Icons.import_export,
                                        color:
                                            theme.colorTheme.primary.primary1,
                                        size: spacer8,
                                      ),
                                      Text(context.translate(i18.common.sort),
                                          style: textTheme.headingS.copyWith(
                                              color: theme
                                                  .colorTheme.primary.primary1))
                                    ],
                                  ),
                                ),
                              ],
                            )
                          ],
                        ),
                        const SizedBox(height: spacer4),
                        if (!_bookmarksOnly && bookmarksFailed)
                          bookmarkLoadError(_reloadBookmarks),
                        BlocBuilder<ScheduledVisitBloc, ScheduledVisitState>(
                          builder: (context, visitState) {
                            if (_bookmarksOnly) {
                              if (bookmarksLoading) return loadingIndicator();
                              if (bookmarksFailed) {
                                return bookmarkLoadError(_reloadBookmarks);
                              }
                              return _buildVisitList(bookmarkedItems
                                  .where((visit) =>
                                      _statusesForTab(_selectedTabIndex)
                                          .contains(visit.status))
                                  .toList());
                            }
                            return visitState.maybeWhen(
                              initial: () => loadingIndicator(),
                              loading: () => loadingIndicator(),
                              failure: (message) => Center(
                                child: Padding(
                                  padding: const EdgeInsets.only(top: spacer4),
                                  child: Text(context.localizeError(message)),
                                ),
                              ),
                              loaded: (items, hasMore, totalCount, fromCache,
                                  isLoadingMore) {
                                return _buildVisitList(
                                  items,
                                  isLoadingMore: isLoadingMore,
                                );
                              },
                              orElse: () => const SizedBox.shrink(),
                            );
                          },
                        ),
                        const SizedBox(height: spacer5),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildVisitList(
    List<ScheduledVisit> items, {
    bool isLoadingMore = false,
  }) {
    if (items.isEmpty) {
      return Center(
        child: Text(context.translate(_searchQuery.trim().isNotEmpty
            ? i18.common.noMatchingFacilitiesFound
            : _bookmarksOnly
                ? i18.amcBookmarks.empty
                : i18.amcInbox.noVisitsToDisplay)),
      );
    }

    return Column(
      children: [
        for (final visit in items)
          Column(
            children: [
              Builder(builder: (context) {
                final locality =
                    parseBoundaryCodeLocality(visit.facility?.boundaryCode);
                if (_selectedTabIndex == 0) {
                  return AMCInstallationReportCard(
                    dateLabelKey: i18.common.rejectedDate,
                    isBookmarked: bookmarkIds.contains(visit.id?.trim()),
                    isSavingBookmark: !bookmarksLoaded ||
                        savingBookmarks.contains(visit.id?.trim()),
                    onToggleBookmark: visit.id?.trim().isNotEmpty == true
                        ? () => toggleBookmark(visit, reload: _reloadBookmarks)
                        : null,
                    label: context.translate(i18.submitForApproval.view),
                    visitNumber: visit.visitNumber,
                    durationMonths: visit.amcConfiguration?.durationMonths,
                    visitFrequencyMonths:
                        visit.amcConfiguration?.visitFrequencyMonths,
                    title: visit.facility?.facilityName ?? '',
                    status: visit.status ?? '---',
                    dateAssigned: visit.displayDate,
                    state: locality.state,
                    district: locality.district,
                    block: locality.block,
                    onPress: () async {
                      context
                          .read<SelectedScheduledVisitBloc>()
                          .add(SelectedScheduledVisitEvent.select(visit));
                      await context.router
                          .push(const AmcRejctionReasonsRoute());
                      if (mounted) await _reloadBookmarks();
                    },
                  );
                }

                return InboxReportCard(
                  dateLabelKey: i18.common.approvedDate,
                  isBookmarked: bookmarkIds.contains(visit.id?.trim()),
                  isSavingBookmark: !bookmarksLoaded ||
                      savingBookmarks.contains(visit.id?.trim()),
                  onToggleBookmark: visit.id?.trim().isNotEmpty == true
                      ? () => toggleBookmark(visit, reload: _reloadBookmarks)
                      : null,
                  onPress: () async {
                    context
                        .read<SelectedScheduledVisitBloc>()
                        .add(SelectedScheduledVisitEvent.select(visit));
                    context.read<SelectedAmcOriginBloc>().add(
                        const SelectedAmcOriginEvent.select(
                            FormOrigin.submitted));
                    await context.router.push(
                      AmcDynamicFormRoute(
                        pageName: "AMC_Report",
                        uniqueIdentifier: "AssetForm.AMC_SCHEDULED_MAINTENANCE",
                        schemaName: "AssetForm.AMC_SCHEDULED_MAINTENANCE",
                        scheduledVisit: visit,
                        origin: FormOrigin.submitted,
                      ),
                    );
                    if (mounted) await _reloadBookmarks();
                  },
                  title: visit.facility?.facilityName ?? '',
                  visitNumber: visit.visitNumber,
                  durationMonths: visit.amcConfiguration?.durationMonths,
                  visitFrequencyMonths:
                      visit.amcConfiguration?.visitFrequencyMonths,
                  dateAssigned: visit.displayDate,
                  status: visit.status ?? '---',
                  state: locality.state,
                  district: locality.district,
                  block: locality.block,
                  isAmc: true,
                );
              }),
              const SizedBox(height: spacer5),
            ],
          ),
        if (isLoadingMore)
          const Padding(
            padding: EdgeInsets.only(bottom: spacer4),
            child: Center(
              child: CircularProgressIndicator(),
            ),
          ),
      ],
    );
  }

  void _showSortPopup(
      DigitTextTheme textTheme, ThemeData theme, UserTypeState userState) {
    var selectedFilter = _sortDirection;
    showCustomPopup(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, popupSetState) => Popup(
          onCrossTap: () => Navigator.of(ctx).pop(),
          title: context.translate(i18.common.sortBy),
          type: PopUpType.simple,
          additionalWidgets: [
            RadioList(
              groupValue: selectedFilter ?? '',
              containerPadding: const EdgeInsets.symmetric(vertical: spacer2),
              radioDigitButtons: [
                RadioButtonModel(
                    code: 'DESC',
                    name: context.translate(i18.common.newestFirst)),
                RadioButtonModel(
                    code: 'ASC',
                    name: context.translate(i18.common.oldestFirst)),
                RadioButtonModel(
                    code: 'BOOKMARKED',
                    name: context.translate(i18.amcBookmarks.filter)),
              ],
              onChanged: (val) =>
                  popupSetState(() => selectedFilter = val.code),
            ),
            Row(
              children: [
                Expanded(
                  child: DigitButton(
                    label: context.translate(i18.common.clear),
                    type: DigitButtonType.secondary,
                    size: DigitButtonSize.large,
                    onPressed: () {
                      setState(() {
                        _sortDirection = null;
                        _searchQuery = '';
                      });
                      Navigator.of(ctx).pop();
                      _fetchProjects(_selectedTabIndex);
                    },
                  ),
                ),
                const SizedBox(width: spacer5),
                Expanded(
                  child: DigitButton(
                    type: DigitButtonType.primary,
                    size: DigitButtonSize.large,
                    label: context.translate(i18.common.sort),
                    isDisabled: selectedFilter == null,
                    onPressed: () {
                      setState(() => _sortDirection = selectedFilter);
                      Navigator.of(ctx).pop();
                      _fetchProjects(_selectedTabIndex);
                    },
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
