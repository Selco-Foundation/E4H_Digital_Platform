import 'dart:async';

import 'package:digit_ui_components/enum/app_enums.dart';
import 'package:digit_ui_components/theme/spacers.dart';
import 'package:digit_ui_components/widgets/atoms/digit_button.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/activity_facility/activity_facility.dart';
import '../../blocs/user_type/user_type.dart';
import '../../repositories/dynamic_form_repo.dart';
import '../../router/app_router.dart';
import '../../utils/bom_applicability.dart';
import '../../utils/extensions.dart';
import '../../utils/i18_key_constants.dart' as i18;
import '../../utils/utils.dart';
import '../summary/summary.dart';

class BomButtonsSection extends StatefulWidget {
  const BomButtonsSection({
    super.key,
    required this.solutionDesignBom,
    required this.systemCode,
    required this.projectId,
    required this.origin,
  });

  final List<dynamic> solutionDesignBom;
  final String systemCode;
  final String projectId;
  final FormOrigin origin;

  @override
  State<BomButtonsSection> createState() => _BomButtonsSectionState();
}

class _BomButtonsSectionState extends State<BomButtonsSection>
    with
        AutomaticKeepAliveClientMixin,
        AutoRouteAwareStateMixin<BomButtonsSection> {
  @override
  bool get wantKeepAlive => true;

  List<dynamic> _entries = const [];
  List<_BtnModel> _models = const [];
  bool _loading = false;
  String _lastSig = '';

  StreamSubscription<void>? _bomWatchSub;
  StreamSubscription<void>? _bomKvWatchSub;
  String? _bomKvWatchProjectId;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_models.isEmpty && !_loading) {
      _refreshModels();
    }
    _ensureBomKvWatcher();
  }

  @override
  void didUpdateWidget(covariant BomButtonsSection oldWidget) {
    super.didUpdateWidget(oldWidget);
    final sig = '${widget.projectId}|${widget.origin}|${widget.systemCode}';
    if (sig != _lastSig && !_loading) {
      _refreshModels();
    }
    if (oldWidget.projectId != widget.projectId) {
      _restartBomWatcherForSchemas(const []);
      _ensureBomKvWatcher();
    }
  }

  @override
  void didPopNext() {
    _refreshModels();
  }

  @override
  void dispose() {
    _bomWatchSub?.cancel();
    _bomKvWatchSub?.cancel();
    super.dispose();
  }

  /// BOM values may arrive from the backend sync after the buttons were
  /// built; the section applicability keys live there, so refresh on change.
  void _ensureBomKvWatcher() {
    if (_bomKvWatchProjectId == widget.projectId) return;
    _bomKvWatchSub?.cancel();
    _bomKvWatchProjectId = widget.projectId;
    _bomKvWatchSub = BomRepository()
        .watchProjectBomKV(
      isar: context.read<ActivityFacilityBloc>().isar,
      activityFacilityId: widget.projectId,
      userType: _resolveUserType(),
    )
        .listen((_) {
      if (!mounted || _loading) return;
      _refreshModels();
    });
  }

  void _restartBomWatcherForSchemas(List<String> schemaKeys) {
    _bomWatchSub?.cancel();
    if (schemaKeys.isEmpty) {
      _bomWatchSub = null;
      return;
    }
    final isar = context.read<ActivityFacilityBloc>().isar;
    _bomWatchSub = BomRepository()
        .watchBomForSchemas(
      isar: isar,
      projectId: widget.projectId,
      schemaKeys: schemaKeys,
    )
        .listen((_) {
      if (!mounted) return;
      _refreshModels();
    });
  }

  Future<void> _refreshModels() async {
    _loading = true;
    _lastSig = '${widget.projectId}|${widget.origin}|${widget.systemCode}';

    final matches = widget.solutionDesignBom.where(
      (e) => e.data.systemCode == widget.systemCode,
    );
    final matching = matches.isNotEmpty ? matches.first : null;
    final newEntries = matching?.data.bomForms ?? const [];

    if (!mounted) return;
    setState(() {
      _entries = newEntries;
    });

    if (_entries.isEmpty) {
      _loading = false;
      if (mounted) setState(() {});
      _restartBomWatcherForSchemas(const []);
      return;
    }

    final isar = context.read<ActivityFacilityBloc>().isar;
    final userType = _resolveUserType();
    try {
      final bomValues = await BomRepository().getInitialFormValues(
        isar: isar,
        activityFacilityId: widget.projectId,
        userType: userType,
      );
      final results = <_BtnModel>[];
      for (final entry in _entries) {
        final r = await bomRouteAndLabel(entry.name);
        if (!isApplicable(bomValues, r.applicabilityKey)) continue;
        final action = await BomRepository().resolveBomActionLabel(
          isar: isar,
          projectId: widget.projectId,
          schemaKey: r.schemaName,
          origin: widget.origin,
          isSystemParameters: r.isSystemParameters,
        );
        results.add(_BtnModel(
          actionWord: action,
          label: r.label,
          schemaName: r.schemaName,
          pageName: r.pageName,
        ));
      }
      if (!mounted) return;
      final schemaKeys = results.map((e) => e.schemaName).toList();
      _restartBomWatcherForSchemas(schemaKeys);
      setState(() => _models = results);
    } finally {
      _loading = false;
      if (mounted) setState(() {});
    }
  }

  String _resolveUserType() {
    return context.read<UserTypeBloc>().state.maybeWhen(
          supervisor: () => USER_TYPES.SUPERVISOR.name,
          orElse: () => USER_TYPES.FIELD_STAFF.name,
        );
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);

    if (_entries.isEmpty && _models.isEmpty) {
      return const SizedBox.shrink();
    }

    final visible = _models;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final m in visible) ...[
          DigitButton(
            capitalizeLetters: false,
            mainAxisSize: MainAxisSize.max,
            label: '${m.actionWord} ${m.label}',
            onPressed: () async {
              final userType = _resolveUserType();
              await context.router.push(
                DynamicFormsRoute(
                  pageName: m.pageName,
                  schemaName: m.schemaName,
                  activityFacilityId: widget.projectId,
                  origin: widget.origin,
                  userType: userType,
                ),
              );
              if (!mounted) return;
              _refreshModels();
            },
            type: DigitButtonType.secondary,
            size: DigitButtonSize.large,
          ),
          const SizedBox(height: spacer4),
        ],
        if (visible.isNotEmpty)
          DigitButton(
            label: context
                .translate(i18.bomButtons.installationCompletionCertificate),
            onPressed: () => context.router.push(
              InstallationCompletionCertificateRoute(
                origin: widget.origin,
                activityFacilityId: widget.projectId,
              ),
            ),
            capitalizeLetters: false,
            mainAxisSize: MainAxisSize.max,
            type: DigitButtonType.secondary,
            size: DigitButtonSize.large,
          ),
        const SizedBox(height: spacer4),
        if (visible.isNotEmpty)
          DigitButton(
            label: context.translate(i18.bomButtons.assetHandoverDocument),
            onPressed: () => context.router.push(
              AssetHandoverDocumentRoute(
                origin: widget.origin,
                activityFacilityId: widget.projectId,
              ),
            ),
            capitalizeLetters: false,
            mainAxisSize: MainAxisSize.max,
            type: DigitButtonType.secondary,
            size: DigitButtonSize.large,
          ),
        const SizedBox(height: spacer4),
        if (visible.isNotEmpty)
          DigitButton(
            label: context.translate(i18.bomButtons.warrantyCard),
            onPressed: () => context.router.push(
              WarrantyCardRoute(
                origin: widget.origin,
                activityFacilityId: widget.projectId,
              ),
            ),
            capitalizeLetters: false,
            mainAxisSize: MainAxisSize.max,
            type: DigitButtonType.secondary,
            size: DigitButtonSize.large,
          ),
        const SizedBox(height: spacer4),
        if (visible.isNotEmpty)
          DigitButton(
            label: "Installation Images",
            onPressed: () => context.router.push(
              InstallationImagesRoute(
                origin: widget.origin,
                activityFacilityId: widget.projectId,
              ),
            ),
            capitalizeLetters: false,
            mainAxisSize: MainAxisSize.max,
            type: DigitButtonType.secondary,
            size: DigitButtonSize.large,
          ),
        const SizedBox(height: spacer4),
        if (_loading && visible.isNotEmpty) const SizedBox.shrink(),
      ],
    );
  }
}

class _BtnModel {
  final String actionWord;
  final String label;
  final String schemaName;
  final String pageName;
  _BtnModel({
    required this.actionWord,
    required this.label,
    required this.schemaName,
    required this.pageName,
  });
}
