import 'package:digit_ui_components/enum/app_enums.dart';
import 'package:digit_ui_components/models/RadioButtonModel.dart';
import 'package:digit_ui_components/theme/TextTheme/digit_text_theme.dart';
import 'package:digit_ui_components/theme/digit_extended_theme.dart';
import 'package:digit_ui_components/theme/spacers.dart';
import 'package:digit_ui_components/widgets/atoms/digit_button.dart';
import 'package:digit_ui_components/widgets/atoms/digit_divider.dart';
import 'package:digit_ui_components/widgets/atoms/digit_radio_list.dart';
import 'package:digit_ui_components/widgets/atoms/digit_search_form_input.dart';
import 'package:digit_ui_components/widgets/atoms/pop_up_card.dart';
import 'package:digit_ui_components/widgets/molecules/digit_card.dart';
import 'package:digit_ui_components/widgets/molecules/show_pop_up.dart';
import 'package:digit_ui_components/widgets/scrollable_content.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';

import '../blocs/scheduled_visit/scheduled_visit.dart';
import '../blocs/selected_amc_origin/selected_amc_origin.dart';
import '../blocs/selected_scheduled_visit/selected_scheduled_visit.dart';
import '../repositories/dynamic_form_repo.dart';
import '../repositories/scheduled_visit_repo.dart';
import '../router/app_router.dart';
import '../utils/debouncer.dart';
import '../utils/extensions.dart';
import '../utils/report_date_label.dart';
import '../utils/i18_key_constants.dart' as i18;
import '../utils/utils.dart';
import '../widgets/facility_list_controls.dart';
import '../widgets/header/back_navigation_help_header.dart';
import '../widgets/cards/report_detail_row.dart';
import '../widgets/bookmarks/report_bookmarks.dart';
import '../model/scheduled_visit/scheduled_visit.dart';

@RoutePage()
class AmcSelectFacilityPage extends StatefulWidget {
  final bool bookmarksOnly;
  const AmcSelectFacilityPage({super.key, this.bookmarksOnly = false});

  @override
  State<AmcSelectFacilityPage> createState() => _AmcSelectFacilityPageState();
}

class _AmcSelectFacilityPageState extends State<AmcSelectFacilityPage>
    with ReportBookmarksState<AmcSelectFacilityPage, ScheduledVisit> {
  String? _sortDirection;
  bool get _bookmarksOnly => _sortDirection == 'BOOKMARKED';
  String _searchQuery = '';
  final _searchDebouncer = Debouncer();

  List<String> _statuses() {
    return [WORKFLOW_STATUS_AMC_FIELD_STAFF.SCHEDULED.name];
  }

  @override
  void initState() {
    super.initState();
    if (widget.bookmarksOnly) _sortDirection = 'BOOKMARKED';
    bookmarks = reportBookmarksFor<ScheduledVisit>(context, amc: true);
    bookmarkSaveFailedKey = i18.amcBookmarks.saveFailed;
    _reloadBookmarks();
    if (!_bookmarksOnly) _fetchVisits();
  }

  @override
  void dispose() {
    _searchDebouncer.cancel();
    super.dispose();
  }

  Future<void> _refreshVisits() async {
    if (_bookmarksOnly) return _reloadBookmarks();
    final bloc = context.read<ScheduledVisitBloc>();
    final completed = bloc.stream.firstWhere((state) => state.maybeWhen(
        loaded: (_, __, ___, ____, _____) => true,
        failure: (_) => true,
        orElse: () => false));
    _fetchVisits();
    await completed;
  }

  Future<void> _reloadBookmarks() => loadBookmarks(
      only: _bookmarksOnly, query: _searchQuery, sortOrder: 'DESC');

  void _fetchVisits() {
    _searchDebouncer.cancel();
    if (_bookmarksOnly) {
      _reloadBookmarks();
      return;
    }
    final statuses = _statuses();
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
      context.read<ScheduledVisitBloc>().add(
            ScheduledVisitEvent.loadInitial(statuses: statuses),
          );
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final textTheme = theme.digitTextTheme(context);

    final isar = context.read<ScheduledVisitBloc>().isar;
    const schemaKey = 'AssetForm.AMC_SCHEDULED_MAINTENANCE';

    return BlocBuilder<ScheduledVisitBloc, ScheduledVisitState>(
      builder: (context, state) {
        if (_bookmarksOnly) {
          state = bookmarksLoading
              ? const ScheduledVisitState.loading()
              : bookmarksFailed
                  ? const ScheduledVisitState.failure('bookmark')
                  : ScheduledVisitState.loaded(
                      items: bookmarkedItems
                          .where((visit) => _statuses().contains(visit.status))
                          .toList(),
                      hasMore: false,
                      totalCount: bookmarkedItems.length,
                      fromCache: true);
        }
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
                          statuses: _statuses(),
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
                children: [
                  const BackNavigationHelpHeaderWidget(
                    showBackNavigation: true,
                    showHelp: false,
                  ),
                  Column(
                    children: [
                      Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: spacer4,
                          vertical: spacer2,
                        ),
                        child: _buildSearchAndSortControls(textTheme, theme),
                      ),
                      const SizedBox(height: spacer2),
                      if (!_bookmarksOnly && bookmarksFailed)
                        bookmarkLoadError(_reloadBookmarks),
                      state.maybeWhen(
                        loading: () => const Center(
                          child: Padding(
                            padding: EdgeInsets.only(top: spacer8),
                            child: CircularProgressIndicator(),
                          ),
                        ),
                        failure: (msg) => _bookmarksOnly
                            ? bookmarkLoadError(_reloadBookmarks)
                            : Padding(
                                padding: const EdgeInsets.all(spacer2),
                                child: Text(
                                  context.translate(
                                      i18.amcSelectFacility.failedToLoadVisits),
                                  style: textTheme.bodyS.copyWith(
                                      color: theme.colorTheme.alert.error),
                                ),
                              ),
                        loaded: (items, hasMore, totalCount, fromCache,
                            isLoadingMore) {
                          if (items.isEmpty) {
                            return Padding(
                              padding: const EdgeInsets.all(spacer4),
                              child: Text(
                                context.translate(_searchQuery.trim().isNotEmpty
                                    ? i18.common.noMatchingFacilitiesFound
                                    : _bookmarksOnly
                                        ? i18.amcBookmarks.empty
                                        : i18.amcSelectFacility.noVisitsFound),
                                style: textTheme.bodyS.copyWith(
                                  color: theme.colorTheme.text.secondary,
                                ),
                              ),
                            );
                          }

                          return Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: spacer4,
                              vertical: spacer2,
                            ),
                            child: Column(
                              children: [
                                for (int index = 0;
                                    index < items.length;
                                    index++) ...[
                                  FutureBuilder(
                                      future: AmcDynamicFormRepository()
                                          .resolveFormActionLabel(
                                        isar: isar,
                                        scheduledVisitId: items[index].id ?? '',
                                        schemaKey: schemaKey,
                                        origin: FormOrigin.overallSummary,
                                      ),
                                      builder: (context, snapshot) {
                                        final label = snapshot.data ?? 'Start';
                                        final locality =
                                            parseBoundaryCodeLocality(
                                          items[index].facility?.boundaryCode,
                                        );
                                        return AMCInstallationReportCard(
                                            isBookmarked: bookmarkIds.contains(
                                                items[index].id?.trim()),
                                            isSavingBookmark: !bookmarksLoaded ||
                                                savingBookmarks.contains(
                                                    items[index].id?.trim()),
                                            onToggleBookmark: items[index]
                                                        .id
                                                        ?.trim()
                                                        .isNotEmpty !=
                                                    true
                                                ? null
                                                : () => toggleBookmark(
                                                    items[index],
                                                    reload: _reloadBookmarks),
                                            scheduledVisitId: items[index].id,
                                            visitNumber:
                                                items[index].visitNumber,
                                            durationMonths: items[index]
                                                .amcConfiguration
                                                ?.durationMonths,
                                            visitFrequencyMonths: items[index]
                                                .amcConfiguration
                                                ?.visitFrequencyMonths,
                                            label: label,
                                            title: items[index]
                                                    .facility
                                                    ?.facilityName ??
                                                '',
                                            status: items[index].status,
                                            state: locality.state,
                                            district: locality.district,
                                            block: locality.block,
                                            dateAssigned:
                                                items[index].displayDate,
                                            onSubmit: () async {
                                              context
                                                  .read<
                                                      SelectedScheduledVisitBloc>()
                                                  .add(
                                                      SelectedScheduledVisitEvent
                                                          .select(
                                                              items[index]));
                                              context
                                                  .read<SelectedAmcOriginBloc>()
                                                  .add(
                                                      const SelectedAmcOriginEvent
                                                          .select(FormOrigin
                                                              .overallSummary));
                                              await context.router
                                                  .push(const AmcOtpRoute());
                                              if (mounted) {
                                                await _reloadBookmarks();
                                              }
                                            },
                                            onPress: () async {
                                              final scheduledVisit =
                                                  items[index];

                                              context
                                                  .read<
                                                      SelectedScheduledVisitBloc>()
                                                  .add(
                                                      SelectedScheduledVisitEvent
                                                          .select(
                                                              scheduledVisit));

                                              context
                                                  .read<SelectedAmcOriginBloc>()
                                                  .add(
                                                      const SelectedAmcOriginEvent
                                                          .select(FormOrigin
                                                              .overallSummary));

                                              await context.router.push(
                                                AmcDynamicFormRoute(
                                                  pageName: 'AMC_Report',
                                                  uniqueIdentifier:
                                                      'AssetForm.AMC_SCHEDULED_MAINTENANCE',
                                                  schemaName: schemaKey,
                                                  scheduledVisit: items[index],
                                                  origin:
                                                      FormOrigin.overallSummary,
                                                ),
                                              );
                                              if (mounted) {
                                                await _reloadBookmarks();
                                              }
                                            });
                                      }),
                                  const SizedBox(height: spacer2),
                                  if (index != items.length - 1)
                                    const DigitDivider(
                                      dividerType: DividerType.small,
                                    ),
                                ],
                                if (isLoadingMore)
                                  const Padding(
                                    padding:
                                        EdgeInsets.symmetric(vertical: spacer2),
                                    child: Center(
                                      child: CircularProgressIndicator(),
                                    ),
                                  ),
                              ],
                            ),
                          );
                        },
                        orElse: () => const SizedBox.shrink(),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildSearchAndSortControls(
      DigitTextTheme textTheme, ThemeData theme) {
    return DigitCard(
      children: [
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              context.translate(i18.amcSelectFacility.title),
              style: textTheme.bodyL
                  .copyWith(color: theme.colorTheme.text.primary),
            ),
            const SizedBox(height: spacer1),
            Row(
              children: [
                Expanded(
                  child: DigitSearchFormInput(
                    suffixIcon: Icons.search,
                    onChange: (text) {
                      setState(() {
                        _searchQuery = text;
                        if (!_bookmarksOnly) _sortDirection = null;
                      });
                      if (_bookmarksOnly || text.isEmpty) {
                        _fetchVisits();
                      } else if (text.length >= minFacilitySearchQueryLength) {
                        _searchDebouncer.run(() {
                          if (mounted) _fetchVisits();
                        });
                      } else {
                        _searchDebouncer.cancel();
                      }
                    },
                  ),
                ),
                const SizedBox(width: spacer2),
                GestureDetector(
                  onTap: () => _showSortPopup(textTheme, theme),
                  child: Icon(
                    Icons.import_export,
                    color: theme.colorTheme.primary.primary1,
                    size: spacer8,
                  ),
                ),
              ],
            ),
          ],
        ),
      ],
    );
  }

  void _showSortPopup(DigitTextTheme textTheme, ThemeData theme) {
    var selectedFilter = _sortDirection;
    showCustomPopup(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, popupSetState) => Popup(
          onCrossTap: () => Navigator.of(ctx).pop(),
          title: context.translate(i18.common.sortBy),
          type: PopUpType.simple,
          actionAlignment: MainAxisAlignment.center,
          additionalWidgets: [
            RadioList(
              groupValue: selectedFilter ?? '',
              containerPadding:
                  const EdgeInsets.symmetric(horizontal: 0, vertical: spacer2),
              onChanged: (value) =>
                  popupSetState(() => selectedFilter = value.code),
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
            ),
            Row(
              children: [
                Expanded(
                  child: DigitButton(
                    label: context.translate(i18.common.clear),
                    onPressed: () {
                      setState(() {
                        _sortDirection = null;
                      });
                      Navigator.of(ctx).pop();
                      _fetchVisits();
                    },
                    type: DigitButtonType.secondary,
                    size: DigitButtonSize.large,
                    mainAxisSize: MainAxisSize.min,
                  ),
                ),
                const SizedBox(width: spacer5),
                Expanded(
                  child: DigitButton(
                    label: context.translate(i18.common.sort),
                    isDisabled: selectedFilter == null,
                    onPressed: () {
                      setState(() => _sortDirection = selectedFilter);
                      Navigator.of(ctx).pop();
                      _fetchVisits();
                    },
                    type: DigitButtonType.primary,
                    size: DigitButtonSize.large,
                    mainAxisSize: MainAxisSize.min,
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

class AMCInstallationReportCard extends StatefulWidget {
  final bool isBookmarked;
  final bool isSavingBookmark;
  final VoidCallback? onToggleBookmark;
  final String? scheduledVisitId;
  final String? title;
  final String? status;
  final String? label;
  final String? state;
  final String? district;
  final String? block;
  final DateTime? dateAssigned;
  final String? dateLabelKey;
  final String? systemDesignCode;
  final int? visitNumber;
  final int? durationMonths;
  final int? visitFrequencyMonths;
  final Function() onPress;
  final VoidCallback? onSubmit;

  const AMCInstallationReportCard({
    super.key,
    this.isBookmarked = false,
    this.isSavingBookmark = false,
    this.onToggleBookmark,
    this.scheduledVisitId,
    this.title,
    this.status,
    this.label,
    this.state,
    this.district,
    this.block,
    required this.dateAssigned,
    this.dateLabelKey,
    this.systemDesignCode,
    this.visitNumber,
    this.durationMonths,
    this.visitFrequencyMonths,
    required this.onPress,
    this.onSubmit,
  });

  @override
  State<AMCInstallationReportCard> createState() =>
      _AMCInstallationReportCardState();
}

class _AMCInstallationReportCardState extends State<AMCInstallationReportCard> {
  late Future<bool> _isFailedFuture;

  void _loadIsFailedFuture() {
    _isFailedFuture = ScheduledVisitRepository(
      context.read<ScheduledVisitBloc>().isar,
    ).isFailedScheduledVisitInCache(
      scheduledVisitId: widget.scheduledVisitId ?? '',
    );
  }

  @override
  void initState() {
    super.initState();
    _loadIsFailedFuture();
  }

  @override
  void didUpdateWidget(covariant AMCInstallationReportCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.scheduledVisitId != widget.scheduledVisitId) {
      _loadIsFailedFuture();
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final textTheme = theme.digitTextTheme(context);
    final effectiveLabel = widget.label ?? '';
    final date = widget.dateAssigned;
    final formattedDate =
        date == null ? '—' : DateFormat('dd/MM/yy').format(date);

    return DigitCard(
      children: [
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(
                  child: Text(widget.title ?? '',
                      style: textTheme.headingL
                          .copyWith(color: theme.colorTheme.text.primary))),
              if (widget.onToggleBookmark != null)
                ReportBookmarkButton(
                    selected: widget.isBookmarked,
                    saving: widget.isSavingBookmark,
                    onPressed: widget.onToggleBookmark,
                    addLabelKey: i18.amcBookmarks.add,
                    removeLabelKey: i18.amcBookmarks.remove),
            ]),
            const SizedBox(height: spacer4),
            const DigitDivider(dividerType: DividerType.small),
            ReportDetailRow(
              label: context.translate(i18.common.status),
              value: _detailText(
                context.translate(widget.status ?? ''),
                textTheme,
                theme,
              ),
            ),
            ReportDetailRow(
              label: reportDateLabel(
                  widget.dateLabelKey ?? i18.amcSelectFacility.amcDate,
                  context.translate),
              value: _detailText(formattedDate, textTheme, theme),
            ),
            ReportDetailRow(
              label: context.translate(i18.common.state),
              value: _detailText(_displayValue(widget.state), textTheme, theme),
            ),
            ReportDetailRow(
              label: context.translate(i18.common.district),
              value:
                  _detailText(_displayValue(widget.district), textTheme, theme),
            ),
            ReportDetailRow(
              label: context.translate(i18.common.block),
              value: _detailText(_displayValue(widget.block), textTheme, theme),
            ),
            ReportDetailRow(
              label: context.translate(i18.amcSelectFacility.amcNumber),
              value: _detailText(
                formatAmcNumber(
                  widget.visitNumber,
                  widget.durationMonths,
                  widget.visitFrequencyMonths,
                ),
                textTheme,
                theme,
              ),
            ),
            const SizedBox(height: spacer4),
            DigitButton(
              mainAxisSize: MainAxisSize.max,
              label: effectiveLabel.isEmpty
                  ? context.translate(i18.amcSelectFacility.report)
                  : '$effectiveLabel ${context.translate(i18.amcSelectFacility.report)}',
              onPressed: widget.onPress,
              type: DigitButtonType.primary,
              size: DigitButtonSize.large,
            ),
            const SizedBox(height: spacer4),
            FutureBuilder<bool>(
              future: _isFailedFuture,
              builder: (context, snapshot) {
                final existsInFailedCache = snapshot.data == true;
                final canResume = effectiveLabel.contains("Resume");

                return DigitButton(
                  mainAxisSize: MainAxisSize.max,
                  label: context
                      .translate(i18.amcSelectFacility.submitForApproval),
                  onPressed: widget.onSubmit ??
                      () {
                        context.router.push(const AmcOtpRoute());
                      },
                  isDisabled: existsInFailedCache || !canResume,
                  type: DigitButtonType.secondary,
                  size: DigitButtonSize.large,
                );
              },
            ),
          ],
        )
      ],
    );
  }

  String _displayValue(String? value) {
    final normalized = value?.trim() ?? '';
    return normalized.isEmpty ? '---' : normalized;
  }

  Widget _detailText(String value, dynamic textTheme, ThemeData theme) {
    return Text(
      value,
      style: textTheme.bodyL.copyWith(color: theme.colorTheme.text.primary),
      softWrap: true,
      overflow: TextOverflow.visible,
    );
  }
}
