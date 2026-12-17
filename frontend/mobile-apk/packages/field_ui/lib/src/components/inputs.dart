import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';
import 'buttons.dart';
import 'pressable.dart';

/// Label above a field, with a red `*` when required. Shared by inputs,
/// dropdowns and pickers.
class FieldLabel extends StatelessWidget {
  const FieldLabel(this.text, {super.key, this.required = false, this.disabled = false});

  final String text;
  final bool required;
  final bool disabled;

  @override
  Widget build(BuildContext context) {
    final style = FieldText.body10.copyWith(
      color: disabled ? FieldColors.textDisabled : FieldColors.textPrimary,
    );
    return Text.rich(
      TextSpan(text: text, style: style, children: [
        if (required) TextSpan(text: ' *', style: style.copyWith(color: FieldColors.error)),
      ]),
    );
  }
}

/// Helper or error line under a field.
class FieldHelperText extends StatelessWidget {
  const FieldHelperText({super.key, this.helper, this.error});

  final String? helper;
  final String? error;

  @override
  Widget build(BuildContext context) {
    final text = error ?? helper;
    if (text == null) return const SizedBox.shrink();
    return Semantics(
      liveRegion: error != null,
      child: Text(
        text,
        style: FieldText.caption.copyWith(
          color: error != null ? FieldColors.error : FieldColors.textTertiary,
        ),
      ),
    );
  }
}

/// The 36px secondary button beside an input (scan, add photo).
class FieldInputAction {
  const FieldInputAction({required this.icon, required this.label, required this.onPressed});

  final String icon;
  final String label;
  final VoidCallback? onPressed;
}

/// Labelled text field: Default, Selected, Filled, Disabled, Error, Pre-filled.
class FieldInput extends StatefulWidget {
  const FieldInput({
    super.key,
    this.label,
    this.controller,
    this.initialValue,
    this.onChanged,
    this.onSubmitted,
    this.placeholder,
    this.required = false,
    this.helper,
    this.error,
    this.suffix,
    this.enabled = true,
    this.prefilled,
    this.endIcon,
    this.onEndIcon,
    this.endIconLabel,
    this.action,
    this.keyboardType,
    this.textInputAction,
    this.inputFormatters,
    this.obscureText = false,
    this.readOnly = false,
    this.onTap,
    this.focusNode,
    this.maxLines = 1,
    this.maxLength,
    this.autofillHints,
  });

  final String? label;
  final TextEditingController? controller;

  /// Used only when [controller] is null.
  final String? initialValue;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;
  final String? placeholder;
  final bool required;
  final String? helper;
  final String? error;

  /// Unit text such as "kWp" or "V".
  final String? suffix;
  final bool enabled;

  /// When set, the field is read-only, greyed and shows this note on the
  /// right (e.g. "Filled for you").
  final String? prefilled;
  final String? endIcon;
  final VoidCallback? onEndIcon;
  final String? endIconLabel;
  final FieldInputAction? action;
  final TextInputType? keyboardType;
  final TextInputAction? textInputAction;
  final List<TextInputFormatter>? inputFormatters;
  final bool obscureText;
  final bool readOnly;

  /// For picker fields (date, time): tapping opens the picker.
  final VoidCallback? onTap;
  final FocusNode? focusNode;
  final int maxLines;
  final int? maxLength;
  final Iterable<String>? autofillHints;

  @override
  State<FieldInput> createState() => _FieldInputState();
}

class _FieldInputState extends State<FieldInput> {
  FocusNode? _ownFocus;
  TextEditingController? _ownController;

  FocusNode get _focus => widget.focusNode ?? (_ownFocus ??= FocusNode());
  TextEditingController get _controller =>
      widget.controller ?? (_ownController ??= TextEditingController(text: widget.initialValue));

  @override
  void initState() {
    super.initState();
    _focus.addListener(_onFocus);
  }

  @override
  void didUpdateWidget(covariant FieldInput old) {
    super.didUpdateWidget(old);
    if (old.focusNode != widget.focusNode) {
      (old.focusNode ?? _ownFocus)?.removeListener(_onFocus);
      _focus.addListener(_onFocus);
    }
  }

  void _onFocus() => setState(() {});

  @override
  void dispose() {
    _focus.removeListener(_onFocus);
    _ownFocus?.dispose();
    _ownController?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final prefilled = widget.prefilled != null;
    final enabled = widget.enabled && !prefilled;
    final hasError = widget.error != null;
    final multiline = widget.maxLines > 1;
    final greyed = !widget.enabled || prefilled;

    final border = hasError
        ? Border.all(color: FieldColors.error, width: 1.5)
        : Border.all(color: _focus.hasFocus ? FieldColors.borderFocus : FieldColors.borderInput);

    Widget box = Container(
      height: multiline ? null : FieldSize.inputHeight,
      padding: EdgeInsets.symmetric(
        horizontal: FieldSpace.s3,
        vertical: multiline ? FieldSpace.s2 : 0,
      ),
      decoration: BoxDecoration(
        color: FieldColors.surface,
        border: border,
        borderRadius: BorderRadius.circular(FieldRadius.xs),
      ),
      child: Row(
        crossAxisAlignment: multiline ? CrossAxisAlignment.start : CrossAxisAlignment.center,
        children: [
          Expanded(
            child: TextField(
              controller: _controller,
              focusNode: _focus,
              enabled: enabled,
              readOnly: widget.readOnly || widget.onTap != null,
              onTap: widget.onTap,
              onChanged: widget.onChanged,
              onSubmitted: widget.onSubmitted,
              keyboardType: widget.keyboardType,
              textInputAction: widget.textInputAction,
              inputFormatters: widget.inputFormatters,
              obscureText: widget.obscureText,
              maxLines: widget.maxLines,
              minLines: multiline ? widget.maxLines : null,
              maxLength: widget.maxLength,
              autofillHints: widget.autofillHints,
              cursorColor: FieldColors.primary500,
              style: FieldText.body9.copyWith(
                color: greyed ? FieldColors.textDisabled : FieldColors.textPrimary,
              ),
              decoration: _bareDecoration(
                hintText: widget.placeholder,
                hintStyle: FieldText.body9.copyWith(color: FieldColors.textPlaceholder),
              ),
            ),
          ),
          if (prefilled)
            Padding(
              padding: const EdgeInsetsDirectional.only(start: FieldSpace.s2),
              child: Text(widget.prefilled!, style: FieldText.body9.copyWith(color: FieldColors.textTertiary)),
            ),
          if (widget.suffix != null)
            Padding(
              padding: const EdgeInsetsDirectional.only(start: FieldSpace.s2),
              child: Text(widget.suffix!, style: FieldText.body9.copyWith(color: FieldColors.textTertiary)),
            ),
          if (widget.endIcon != null)
            Padding(
              padding: const EdgeInsetsDirectional.only(start: FieldSpace.s2),
              child: widget.onEndIcon == null
                  ? FieldIcon(widget.endIcon!, color: FieldColors.neutral400)
                  : FieldPressable(
                      onTap: widget.onEndIcon,
                      semanticLabel: widget.endIconLabel,
                      builder: (_, __) => FieldIcon(widget.endIcon!, color: FieldColors.neutral400),
                    ),
            ),
        ],
      ),
    );

    if (widget.action != null) {
      box = Row(
        children: [
          Expanded(child: box),
          const SizedBox(width: FieldSpace.s2),
          FieldIconButton(
            icon: widget.action!.icon,
            label: widget.action!.label,
            onPressed: widget.enabled ? widget.action!.onPressed : null,
            variant: FieldIconButtonVariant.secondary,
            compactHitArea: true,
          ),
        ],
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        if (widget.label != null) ...[
          FieldLabel(widget.label!, required: widget.required, disabled: greyed),
          const SizedBox(height: FieldSpace.s1),
        ],
        box,
        // An empty error only paints the box red (shared message elsewhere).
        if ((widget.error?.isNotEmpty ?? false) || widget.helper != null) ...[
          const SizedBox(height: FieldSpace.s1),
          FieldHelperText(helper: widget.helper, error: (widget.error?.isEmpty ?? true) ? null : widget.error),
        ],
      ],
    );
  }
}

/// 32px search field with a leading magnifier.
class FieldSearchBar extends StatefulWidget {
  const FieldSearchBar({
    super.key,
    this.controller,
    this.onChanged,
    this.onSubmitted,
    this.placeholder,
    this.semanticLabel,
    this.enabled = true,
    this.clearLabel,
  });

  final TextEditingController? controller;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;
  final String? placeholder;

  /// Screen-reader name, e.g. "Search".
  final String? semanticLabel;
  final bool enabled;

  /// When set, a clear (x) button appears while there is text.
  final String? clearLabel;

  @override
  State<FieldSearchBar> createState() => _FieldSearchBarState();
}

class _FieldSearchBarState extends State<FieldSearchBar> {
  final _focus = FocusNode();
  TextEditingController? _own;
  TextEditingController get _c => widget.controller ?? (_own ??= TextEditingController());

  @override
  void initState() {
    super.initState();
    _focus.addListener(() => setState(() {}));
    _c.addListener(_onText);
  }

  void _onText() => setState(() {});

  @override
  void dispose() {
    _c.removeListener(_onText);
    _focus.dispose();
    _own?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final disabled = !widget.enabled;
    final fg = disabled ? FieldColors.textOnPrimary : FieldColors.textPrimary;
    return Semantics(
      textField: true,
      label: widget.semanticLabel,
      child: Container(
        height: FieldSize.controlSm,
        padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s3),
        decoration: BoxDecoration(
          color: disabled ? FieldColors.actionDisabled : FieldColors.surface,
          borderRadius: BorderRadius.circular(FieldRadius.xs),
          border: Border.all(
            color: disabled
                ? FieldColors.actionDisabled
                : _focus.hasFocus
                    ? FieldColors.borderFocus
                    : FieldColors.borderInput,
          ),
        ),
        child: Row(
          children: [
            FieldIcon(FieldIcons.search,
                size: FieldSize.iconSm, color: disabled ? FieldColors.textOnPrimary : FieldColors.iconMuted),
            const SizedBox(width: FieldSpace.s1),
            Expanded(
              child: TextField(
                controller: _c,
                focusNode: _focus,
                enabled: widget.enabled,
                onChanged: widget.onChanged,
                onSubmitted: widget.onSubmitted,
                textInputAction: TextInputAction.search,
                cursorColor: FieldColors.primary500,
                style: FieldText.body9.copyWith(color: fg),
                decoration: _bareDecoration(
                  hintText: widget.placeholder,
                  hintStyle: FieldText.body9.copyWith(
                    color: disabled ? FieldColors.textOnPrimary : FieldColors.textPlaceholder,
                  ),
                ),
              ),
            ),
            if (widget.clearLabel != null && _c.text.isNotEmpty && widget.enabled)
              FieldPressable(
                semanticLabel: widget.clearLabel,
                onTap: () {
                  _c.clear();
                  widget.onChanged?.call('');
                },
                builder: (_, __) => const FieldIcon(FieldIcons.x, size: FieldSize.iconSm, color: FieldColors.iconMuted),
              ),
          ],
        ),
      ),
    );
  }
}

/// One choice in a [FieldDropdown].
class FieldOption<T> {
  const FieldOption(this.value, this.label);

  final T value;
  final String label;
}

/// Labelled field that opens a list under it. Shows a search row when
/// [searchPlaceholder] is given (use it for lists longer than ~8).
class FieldDropdown<T> extends StatefulWidget {
  const FieldDropdown({
    super.key,
    required this.options,
    required this.value,
    required this.onChanged,
    required this.placeholder,
    this.label,
    this.required = false,
    this.helper,
    this.error,
    this.searchPlaceholder,
    this.noMatchText,
  });

  final List<FieldOption<T>> options;
  final T? value;

  /// Null disables the field.
  final ValueChanged<T>? onChanged;

  /// Already translated, e.g. "Select".
  final String placeholder;
  final String? label;
  final bool required;
  final String? helper;
  final String? error;
  final String? searchPlaceholder;
  final String? noMatchText;

  @override
  State<FieldDropdown<T>> createState() => _FieldDropdownState<T>();
}

class _FieldDropdownState<T> extends State<FieldDropdown<T>> {
  final _portal = OverlayPortalController();
  final _link = LayerLink();
  final _query = TextEditingController();
  final _group = Object();
  double _width = 0;

  bool get _open => _portal.isShowing;

  void _toggle() {
    setState(() {
      if (_open) {
        _portal.hide();
      } else {
        _query.clear();
        _portal.show();
      }
    });
  }

  void _close() {
    if (_open) setState(_portal.hide);
  }

  @override
  void dispose() {
    _query.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final disabled = widget.onChanged == null;
    final selected = widget.options.where((o) => o.value == widget.value).firstOrNull;
    final active = _open || selected != null;
    final hasError = widget.error != null;

    final trigger = LayoutBuilder(builder: (context, c) {
      _width = c.maxWidth;
      return FieldPressable(
        onTap: disabled ? null : _toggle,
        semanticLabel: widget.label,
        builder: (context, _) => Container(
          height: FieldSize.inputHeight,
          padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s3),
          decoration: BoxDecoration(
            color: FieldColors.surface,
            borderRadius: BorderRadius.circular(FieldRadius.xs),
            border: hasError
                ? Border.all(color: FieldColors.error, width: 1.5)
                : Border.all(color: active && !disabled ? FieldColors.primary600 : FieldColors.borderInput),
          ),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  selected?.label ?? widget.placeholder,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: FieldText.body9.copyWith(
                    color: disabled
                        ? FieldColors.textDisabled
                        : selected == null
                            ? FieldColors.textPlaceholder
                            : FieldColors.textPrimary,
                  ),
                ),
              ),
              FieldIcon(
                _open ? FieldIcons.chevronUp : FieldIcons.chevronDown,
                color: active && !disabled ? FieldColors.primary600 : FieldColors.iconDisabled,
              ),
            ],
          ),
        ),
      );
    });

    return TapRegion(
      groupId: _group,
      onTapOutside: (_) => _close(),
      child: CompositedTransformTarget(
        link: _link,
        child: OverlayPortal(
          controller: _portal,
          overlayChildBuilder: (context) => CompositedTransformFollower(
            link: _link,
            targetAnchor: Alignment.bottomLeft,
            followerAnchor: Alignment.topLeft,
            offset: Offset.zero,
            child: Align(
              alignment: AlignmentDirectional.topStart,
              child: TapRegion(
                groupId: _group,
                child: SizedBox(width: _width, child: _menu()),
              ),
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              if (widget.label != null) ...[
                FieldLabel(widget.label!, required: widget.required, disabled: disabled),
                const SizedBox(height: FieldSpace.s1),
              ],
              trigger,
              if (widget.error != null || widget.helper != null) ...[
                const SizedBox(height: FieldSpace.s1),
                FieldHelperText(helper: widget.helper, error: widget.error),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _menu() {
    return StatefulBuilder(builder: (context, setMenu) {
      final q = _query.text.trim().toLowerCase();
      final items = q.isEmpty
          ? widget.options
          : widget.options.where((o) => o.label.toLowerCase().contains(q)).toList();
      return Container(
        margin: const EdgeInsets.only(top: FieldSpace.s3),
        decoration: BoxDecoration(
          color: FieldColors.neutral100,
          border: Border.all(color: FieldColors.neutral100),
          borderRadius: BorderRadius.circular(FieldRadius.md),
          boxShadow: FieldShadows.floating,
        ),
        clipBehavior: Clip.antiAlias,
        child: Material(
          type: MaterialType.transparency,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (widget.searchPlaceholder != null)
                Container(
                  height: 37,
                  padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s3),
                  decoration: BoxDecoration(
                    color: FieldColors.surface,
                    borderRadius: BorderRadius.circular(FieldRadius.xs),
                  ),
                  child: Row(children: [
                    const FieldIcon(FieldIcons.search, size: FieldSize.iconSm, color: FieldColors.iconDisabled),
                    const SizedBox(width: FieldSpace.s2),
                    Expanded(
                      child: TextField(
                        controller: _query,
                        autofocus: true,
                        onChanged: (_) => setMenu(() {}),
                        style: FieldText.body9,
                        cursorColor: FieldColors.primary500,
                        decoration: _bareDecoration(
                          hintText: widget.searchPlaceholder,
                          hintStyle: FieldText.body9.copyWith(color: FieldColors.textPlaceholder),
                        ),
                      ),
                    ),
                  ]),
                ),
              Container(
                constraints: const BoxConstraints(maxHeight: 200),
                margin: EdgeInsets.only(top: widget.searchPlaceholder != null ? 1 : 0),
                color: FieldColors.surface,
                child: items.isEmpty
                    ? Padding(
                        padding: const EdgeInsets.all(FieldSpace.s4),
                        child: Text(widget.noMatchText ?? '',
                            style: FieldText.body9.copyWith(color: FieldColors.textTertiary)),
                      )
                    : ListView.builder(
                        shrinkWrap: true,
                        padding: EdgeInsets.zero,
                        itemCount: items.length,
                        itemBuilder: (context, i) {
                          final o = items[i];
                          final isSel = o.value == widget.value;
                          return FieldPressable(
                            selected: isSel,
                            semanticLabel: o.label,
                            onTap: () {
                              _close();
                              widget.onChanged?.call(o.value);
                            },
                            builder: (context, pressed) => Container(
                              height: FieldSize.controlMd,
                              alignment: AlignmentDirectional.centerStart,
                              padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s4),
                              color: pressed ? FieldColors.surfaceAccent : null,
                              child: Text(
                                o.label,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: FieldText.body9.copyWith(
                                  color: isSel ? FieldColors.primary600 : FieldColors.textPrimary,
                                  fontWeight: isSel ? FontWeight.w500 : null,
                                ),
                              ),
                            ),
                          );
                        },
                      ),
              ),
            ],
          ),
        ),
      );
    });
  }
}

/// 4 code boxes (completion code, OTP). One hidden field takes the digits,
/// so paste and SMS autofill work; empty boxes show a grey "0".
class FieldCodeInput extends StatefulWidget {
  const FieldCodeInput({
    super.key,
    required this.onChanged,
    this.length = 4,
    this.label,
    this.error,
    this.onCompleted,
    this.autofocus = false,
    this.controller,
    this.expand = false,
  });

  final int length;
  final ValueChanged<String> onChanged;

  /// Boxes share the full width (design `.code`: 4 equal columns, 16px gap)
  /// instead of 64px each, e.g. inside a card.
  final bool expand;
  final ValueChanged<String>? onCompleted;

  /// Read by screen readers, e.g. "Enter OTP".
  final String? label;
  final String? error;
  final bool autofocus;
  final TextEditingController? controller;

  @override
  State<FieldCodeInput> createState() => _FieldCodeInputState();
}

class _FieldCodeInputState extends State<FieldCodeInput> {
  late final TextEditingController _c = widget.controller ?? TextEditingController();
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    _focus.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    if (widget.controller == null) _c.dispose();
    _focus.dispose();
    super.dispose();
  }

  Widget _fit(Widget box) => widget.expand ? Expanded(child: box) : box;

  @override
  Widget build(BuildContext context) {
    final text = _c.text;
    final bad = widget.error != null;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Stack(children: [
        Row(children: [
          for (var i = 0; i < widget.length; i++) ...[
            if (i > 0) const SizedBox(width: FieldSpace.s4),
            _fit(Container(
              width: widget.expand ? null : 64,
              height: 64,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: FieldColors.surface,
                borderRadius: BorderRadius.circular(FieldRadius.md),
                border: Border.all(
                  color: bad
                      ? FieldColors.error
                      : _focus.hasFocus && i == text.length.clamp(0, widget.length - 1)
                          ? FieldColors.primary600
                          : FieldColors.borderInput,
                ),
                boxShadow: FieldShadows.defaultShadow,
              ),
              child: Text(
                i < text.length ? text[i] : '0',
                style: FieldText.h6.copyWith(
                  fontWeight: FontWeight.w500,
                  color: i < text.length ? FieldColors.textPrimary : FieldColors.textPlaceholder,
                ),
              ),
            )),
          ],
        ]),
        Positioned.fill(
          child: Opacity(
            opacity: 0,
            child: TextField(
              controller: _c,
              focusNode: _focus,
              autofocus: widget.autofocus,
              keyboardType: TextInputType.number,
              inputFormatters: [
                FilteringTextInputFormatter.digitsOnly,
                LengthLimitingTextInputFormatter(widget.length),
              ],
              autofillHints: const [AutofillHints.oneTimeCode],
              showCursor: false,
              enableInteractiveSelection: false,
              decoration: _bareDecoration(labelText: widget.label),
              onChanged: (v) {
                setState(() {});
                widget.onChanged(v);
                if (v.length == widget.length) widget.onCompleted?.call(v);
              },
            ),
          ),
        ),
      ]),
      if (bad) FieldHelperText(error: widget.error),
    ]);
  }
}

/// A field with no frame of its own (field_ui draws the box). Every border
/// slot is set, so an app theme's InputDecorationTheme (e.g. a square
/// outline) cannot draw a second box inside ours.
InputDecoration _bareDecoration({String? hintText, TextStyle? hintStyle, String? labelText}) => InputDecoration(
      hintText: hintText,
      hintStyle: hintStyle,
      labelText: labelText,
      isDense: true,
      isCollapsed: true,
      filled: false,
      counterText: '',
      contentPadding: EdgeInsets.zero,
      border: InputBorder.none,
      enabledBorder: InputBorder.none,
      focusedBorder: InputBorder.none,
      disabledBorder: InputBorder.none,
      errorBorder: InputBorder.none,
      focusedErrorBorder: InputBorder.none,
    );
