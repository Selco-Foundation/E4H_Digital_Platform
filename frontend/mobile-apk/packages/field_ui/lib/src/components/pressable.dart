import 'package:flutter/widgets.dart';

/// Tap target that rebuilds with a `pressed` flag, so components can show the
/// design's Pressed state without Material ink. A null [onTap] means disabled.
class FieldPressable extends StatefulWidget {
  const FieldPressable({
    super.key,
    required this.onTap,
    required this.builder,
    this.semanticLabel,
    this.isButton = true,
    this.selected,
    this.onLongPress,
  });

  final VoidCallback? onTap;
  final VoidCallback? onLongPress;
  final Widget Function(BuildContext context, bool pressed) builder;
  final String? semanticLabel;
  final bool isButton;
  final bool? selected;

  @override
  State<FieldPressable> createState() => _FieldPressableState();
}

class _FieldPressableState extends State<FieldPressable> {
  bool _pressed = false;

  void _set(bool v) {
    if (_pressed != v && mounted) setState(() => _pressed = v);
  }

  @override
  Widget build(BuildContext context) {
    final enabled = widget.onTap != null;
    return Semantics(
      button: widget.isButton,
      enabled: enabled,
      selected: widget.selected,
      label: widget.semanticLabel,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: enabled ? (_) => _set(true) : null,
        onTapUp: enabled ? (_) => _set(false) : null,
        onTapCancel: enabled ? () => _set(false) : null,
        onTap: widget.onTap,
        onLongPress: widget.onLongPress,
        child: widget.builder(context, enabled && _pressed),
      ),
    );
  }
}
