import 'package:flutter/material.dart';

import '../components/layout.dart';
import '../components/progress.dart';
import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/typography.dart';

/// A list page with a title, search + tool buttons, tabs and one swipeable
/// pane per tab (Installations, AMC visits).
class FieldTabbedListScreen<T> extends StatefulWidget {
  const FieldTabbedListScreen({
    super.key,
    required this.header,
    required this.title,
    required this.tabs,
    required this.value,
    required this.onTabChanged,
    required this.paneBuilder,
    this.onBack,
    this.backLabel = 'Back',
    this.search,
    this.tools = const [],
    this.bottomNav,
  });

  final Widget header;
  final String title;
  final VoidCallback? onBack;
  final String backLabel;

  /// Usually a [FieldSearchBar]; [tools] sit to its right (sort, filter).
  final Widget? search;
  final List<Widget> tools;
  final List<FieldTabItem<T>> tabs;
  final T value;
  final ValueChanged<T> onTabChanged;

  /// Content of one tab, usually a [FieldListPane].
  final Widget Function(BuildContext context, T tab) paneBuilder;
  final Widget? bottomNav;

  @override
  State<FieldTabbedListScreen<T>> createState() =>
      _FieldTabbedListScreenState<T>();
}

class _FieldTabbedListScreenState<T> extends State<FieldTabbedListScreen<T>> {
  late final PageController _pages = PageController(
    initialPage: _index(widget.value),
  );

  int _index(T v) => widget.tabs
      .indexWhere((t) => t.value == v)
      .clamp(0, widget.tabs.length - 1);

  @override
  void didUpdateWidget(covariant FieldTabbedListScreen<T> old) {
    super.didUpdateWidget(old);
    final i = _index(widget.value);
    if (_pages.hasClients && (_pages.page?.round() ?? i) != i) {
      _pages.animateToPage(
        i,
        duration: const Duration(milliseconds: 250),
        curve: Curves.easeOutCubic,
      );
    }
  }

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: FieldColors.bgPage,
      bottomNavigationBar: widget.bottomNav,
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          widget.header,
          Padding(
            padding: const EdgeInsets.fromLTRB(
              FieldSpace.s6,
              FieldSpace.s4,
              0,
              0,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.only(right: FieldSpace.s6),
                  child: FieldPageTitle(
                    widget.title,
                    onBack: widget.onBack,
                    backLabel: widget.backLabel,
                  ),
                ),
                if (widget.search != null || widget.tools.isNotEmpty) ...[
                  const SizedBox(height: FieldSpace.s3),
                  Padding(
                    padding: const EdgeInsets.only(right: FieldSpace.s6),
                    child: Row(
                      children: [
                        if (widget.search != null)
                          Expanded(child: widget.search!),
                        for (final t in widget.tools) ...[
                          const SizedBox(width: FieldSpace.s2),
                          t,
                        ],
                      ],
                    ),
                  ),
                ],
                const SizedBox(height: FieldSpace.s3),
                FieldTabs<T>(
                  items: widget.tabs,
                  value: widget.value,
                  onChanged: (v) {
                    widget.onTabChanged(v);
                    _pages.animateToPage(
                      _index(v),
                      duration: const Duration(milliseconds: 250),
                      curve: Curves.easeOutCubic,
                    );
                  },
                ),
              ],
            ),
          ),
          Expanded(
            child: PageView(
              controller: _pages,
              onPageChanged: (i) {
                if (widget.tabs[i].value != widget.value) {
                  widget.onTabChanged(widget.tabs[i].value);
                }
              },
              children: [
                for (final t in widget.tabs)
                  _KeepAlive(child: widget.paneBuilder(context, t.value)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _KeepAlive extends StatefulWidget {
  const _KeepAlive({required this.child});

  final Widget child;

  @override
  State<_KeepAlive> createState() => _KeepAliveState();
}

class _KeepAliveState extends State<_KeepAlive>
    with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => true;

  @override
  Widget build(BuildContext context) {
    super.build(context);
    return widget.child;
  }
}

/// One tab's list: "n installations" row, cards, pull to refresh, load more
/// at the end, and [empty] when there is nothing.
class FieldListPane extends StatefulWidget {
  const FieldListPane({
    super.key,
    required this.items,
    required this.empty,
    this.countText,
    this.trailing,
    this.loading = false,
    this.loadingMore = false,
    this.hasMore = false,
    this.onLoadMore,
    this.onRefresh,
    this.notice,
  });

  /// Cards, already built.
  final List<Widget> items;

  /// Shown when [items] is empty and not [loading].
  final Widget empty;
  final String? countText;

  /// Right of the count (e.g. "Download").
  final Widget? trailing;

  /// First load: shows a spinner instead of the list.
  final bool loading;
  final bool loadingMore;
  final bool hasMore;
  final VoidCallback? onLoadMore;
  final Future<void> Function()? onRefresh;

  /// Line under the count (e.g. "Showing saved data: offline").
  final Widget? notice;

  @override
  State<FieldListPane> createState() => _FieldListPaneState();
}

class _FieldListPaneState extends State<FieldListPane> {
  bool _onScroll(ScrollNotification n) {
    if (widget.hasMore && !widget.loadingMore && n.metrics.extentAfter < 300) {
      widget.onLoadMore?.call();
    }
    return false;
  }

  @override
  Widget build(BuildContext context) {
    final head = <Widget>[
      if (widget.countText != null || widget.trailing != null)
        Padding(
          padding: const EdgeInsets.only(top: 19, bottom: FieldSpace.s2),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 22),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    widget.countText ?? '',
                    style: FieldText.body7.copyWith(
                      fontSize: 15,
                      height: 22 / 15,
                    ),
                  ),
                ),
                if (widget.trailing != null) widget.trailing!,
              ],
            ),
          ),
        ),
      if (widget.notice != null)
        Padding(
          padding: const EdgeInsets.only(bottom: FieldSpace.s2),
          child: widget.notice!,
        ),
    ];

    final Widget list;
    if (widget.loading) {
      list = ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: _pad,
        children: [
          ...head,
          const Padding(
            padding: EdgeInsets.all(FieldSpace.s10),
            child: Center(child: FieldSpinner(size: 32)),
          ),
        ],
      );
    } else if (widget.items.isEmpty) {
      list = ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: _pad,
        children: [...head, widget.empty],
      );
    } else {
      final extra = widget.hasMore || widget.loadingMore ? 1 : 0;
      list = NotificationListener<ScrollNotification>(
        onNotification: _onScroll,
        child: ListView.builder(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: _pad,
          itemCount: head.length + widget.items.length + extra,
          itemBuilder: (context, i) {
            if (i < head.length) return head[i];
            final j = i - head.length;
            if (j == widget.items.length) {
              return const Padding(
                padding: EdgeInsets.all(FieldSpace.s4),
                child: Center(child: FieldSpinner()),
              );
            }
            return Padding(
              padding: EdgeInsets.only(
                top: j == 0 ? FieldSpace.s2 : FieldSpace.s4,
              ),
              child: widget.items[j],
            );
          },
        ),
      );
    }
    if (widget.onRefresh == null) return list;
    return RefreshIndicator(
      color: FieldColors.primary600,
      onRefresh: widget.onRefresh!,
      child: list,
    );
  }

  static const _pad = EdgeInsets.fromLTRB(
    FieldSpace.s6,
    0,
    FieldSpace.s6,
    FieldSpace.s6,
  );
}
