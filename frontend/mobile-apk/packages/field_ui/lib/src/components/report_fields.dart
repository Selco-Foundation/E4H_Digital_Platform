import 'package:flutter/material.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';
import 'inputs.dart';
import 'overlays.dart';
import 'pressable.dart';

/// "How many batteries *  [ – 2 + ]" (design `.cnt-r` + `.stepper`).
class FieldCountStepper extends StatelessWidget {
  const FieldCountStepper({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.min = 1,
    this.max = 99,
    this.required = true,
    this.decreaseLabel = 'Fewer',
    this.increaseLabel = 'More',
  });

  final String label;
  final int value;
  final int min;
  final int max;

  /// Null disables both buttons.
  final ValueChanged<int>? onChanged;
  final bool required;
  final String decreaseLabel;
  final String increaseLabel;

  @override
  Widget build(BuildContext context) {
    final canDown = onChanged != null && value > min;
    final canUp = onChanged != null && value < max;
    Widget button(String icon, String label, bool enabled, int next) => FieldPressable(
          onTap: enabled ? () => onChanged!(next) : null,
          semanticLabel: label,
          builder: (context, pressed) => Container(
            width: 44,
            alignment: Alignment.center,
            color: pressed ? FieldColors.neutral200 : FieldColors.bgPage,
            child: FieldIcon(icon,
                size: FieldSize.iconSm, color: enabled ? FieldColors.textTertiary : FieldColors.iconDisabled),
          ),
        );
    return Row(children: [
      Expanded(child: FieldLabel(label, required: required)),
      const SizedBox(width: FieldSpace.s3),
      Container(
        height: FieldSize.inputHeight,
        decoration: BoxDecoration(
          border: Border.all(color: FieldColors.borderInput),
          borderRadius: BorderRadius.circular(FieldRadius.xs),
        ),
        clipBehavior: Clip.antiAlias,
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          button(FieldIcons.minus, decreaseLabel, canDown, value - 1),
          Container(
            width: 33,
            alignment: Alignment.center,
            decoration: const BoxDecoration(
              color: FieldColors.surface,
              border: Border.symmetric(vertical: BorderSide(color: FieldColors.borderInput)),
            ),
            child: Semantics(liveRegion: true, child: Text('$value', style: FieldText.body9)),
          ),
          button(FieldIcons.plus, increaseLabel, canUp, value + 1),
        ]),
      ),
    ]);
  }
}

/// A photo (or video) already added to a [FieldPhotoField].
class FieldPhotoItem {
  const FieldPhotoItem({required this.image, required this.name}) : icon = null;

  /// A file without a thumbnail, e.g. a video: shows [icon] in the box.
  const FieldPhotoItem.file({required this.name, this.icon = FieldIcons.video}) : image = null;

  final ImageProvider? image;
  final String name;
  final String? icon;
}

/// "Photo of battery *": an "Add photo" row with a square + button, and one
/// box per photo (thumbnail, name, remove). [max] 1 replaces the photo.
class FieldPhotoField extends StatelessWidget {
  const FieldPhotoField({
    super.key,
    required this.label,
    required this.photos,
    required this.onAdd,
    required this.onRemove,
    required this.addText,
    required this.addLabel,
    required this.removeLabel,
    this.doneText,
    this.required = true,
    this.max,
    this.error,
    this.busy = false,
    this.onOpen,
    this.openLabel,
  });

  final String label;
  final List<FieldPhotoItem> photos;

  /// Tapping a box opens it (viewer); [openLabel] is its screen-reader name.
  final ValueChanged<int>? onOpen;
  final String? openLabel;
  final VoidCallback? onAdd;
  final ValueChanged<int>? onRemove;

  /// Placeholder in the row ("Add photo").
  final String addText;

  /// Screen-reader name of the + button.
  final String addLabel;
  final String removeLabel;

  /// Green note under the name ("Saved").
  final String? doneText;
  final bool required;
  final int? max;
  final String? error;

  /// Shows a spinner in the + button while a photo is being prepared.
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final full = max != null && max! > 1 && photos.length >= max!;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
      FieldLabel(label, required: required),
      const SizedBox(height: FieldSpace.s1),
      Row(children: [
        Expanded(
          child: Container(
            height: FieldSize.inputHeight,
            padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s3),
            alignment: Alignment.centerLeft,
            decoration: BoxDecoration(
              color: FieldColors.surface,
              border: Border.all(
                color: error != null ? FieldColors.error : FieldColors.borderInput,
                width: error != null ? 1.5 : 1,
              ),
              borderRadius: BorderRadius.circular(FieldRadius.xs),
            ),
            child: Text(addText, style: FieldText.body9.copyWith(color: FieldColors.neutral400)),
          ),
        ),
        const SizedBox(width: 9),
        FieldPressable(
          onTap: busy || full ? null : onAdd,
          semanticLabel: addLabel,
          builder: (context, pressed) => Container(
            width: FieldSize.inputHeight,
            height: FieldSize.inputHeight,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: pressed ? FieldColors.primary100 : null,
              border: Border.all(color: full ? FieldColors.actionDisabled : FieldColors.primary500),
              borderRadius: BorderRadius.circular(FieldRadius.md),
            ),
            child: busy
                ? const SizedBox.square(
                    dimension: FieldSize.iconSm,
                    child: CircularProgressIndicator(strokeWidth: 2, color: FieldColors.primary500))
                : FieldIcon(FieldIcons.plus,
                    color: full ? FieldColors.actionDisabled : FieldColors.primary500),
          ),
        ),
      ]),
      if (error != null) ...[const SizedBox(height: FieldSpace.s1), FieldHelperText(error: error)],
      for (var i = 0; i < photos.length; i++)
        _PhotoBox(
          photo: photos[i],
          doneText: doneText,
          removeLabel: removeLabel,
          onRemove: onRemove == null ? null : () => onRemove!(i),
          onOpen: onOpen == null ? null : () => onOpen!(i),
          openLabel: openLabel,
        ),
    ]);
  }
}

class _PhotoBox extends StatelessWidget {
  const _PhotoBox({
    required this.photo,
    required this.removeLabel,
    this.doneText,
    this.onRemove,
    this.onOpen,
    this.openLabel,
  });

  final FieldPhotoItem photo;
  final String removeLabel;
  final String? doneText;
  final VoidCallback? onRemove;
  final VoidCallback? onOpen;
  final String? openLabel;

  @override
  Widget build(BuildContext context) {
    final box = _box();
    if (onOpen == null) return box;
    return FieldPressable(onTap: onOpen, semanticLabel: openLabel ?? photo.name, builder: (context, pressed) => box);
  }

  Widget _box() {
    return Container(
      margin: const EdgeInsets.only(top: FieldSpace.s3),
      padding: const EdgeInsets.fromLTRB(9, FieldSpace.s2, FieldSpace.s2, FieldSpace.s2),
      decoration: BoxDecoration(
        border: Border.all(color: FieldColors.borderInput),
        borderRadius: BorderRadius.circular(FieldRadius.xs),
      ),
      child: Row(children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(FieldRadius.xs),
          child: photo.image == null
              ? ColoredBox(
                  color: FieldColors.surfaceAccent,
                  child: SizedBox.square(
                    dimension: 48,
                    child: Center(child: FieldIcon(photo.icon ?? FieldIcons.file, color: FieldColors.actionPrimary)),
                  ),
                )
              : Image(image: photo.image!, width: 48, height: 48, fit: BoxFit.cover,
                  errorBuilder: (_, __, ___) => const SizedBox.square(
                      dimension: 48, child: Center(child: FieldIcon(FieldIcons.camera, color: FieldColors.iconDisabled)))),
        ),
        const SizedBox(width: FieldSpace.s2),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
            Text(photo.name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: FieldText.caption.copyWith(color: FieldColors.neutral700)),
            if (doneText != null)
              Row(children: [
                const FieldIcon(FieldIcons.circleCheck, size: 14, color: FieldColors.success),
                const SizedBox(width: FieldSpace.s1),
                Text(doneText!, style: FieldText.caption.copyWith(color: FieldColors.success)),
              ]),
          ]),
        ),
        if (onRemove != null)
          FieldPressable(
            onTap: onRemove,
            semanticLabel: removeLabel,
            builder: (context, pressed) => SizedBox.square(
              dimension: FieldSize.touchTarget,
              child: Center(
                child: FieldIcon(FieldIcons.trash,
                    color: pressed ? FieldColors.error : FieldColors.neutral400),
              ),
            ),
          ),
      ]),
    );
  }
}

/// View-only list of files (thumbnail or file icon, name); tap opens one.
class FieldFileList extends StatelessWidget {
  const FieldFileList({super.key, required this.files, this.onOpen});

  final List<FieldPhotoItem> files;
  final ValueChanged<int>? onOpen;

  @override
  Widget build(BuildContext context) {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
      for (var i = 0; i < files.length; i++)
        _PhotoBox(
          photo: files[i],
          removeLabel: '',
          onOpen: onOpen == null ? null : () => onOpen!(i),
        ),
    ]);
  }
}

/// Where a new photo comes from.
enum FieldPhotoSource { camera, gallery, file }

/// Design "Add photo" sheet: Take photo / Upload from phone. Returns the
/// choice, or null when dismissed.
Future<FieldPhotoSource?> showFieldPhotoSourceSheet(
  BuildContext context, {
  required String title,
  required String cameraText,
  required String cameraHint,
  required String galleryText,
  required String galleryHint,
  String? fileText,
  String? fileHint,
}) {
  return showFieldBottomSheet<FieldPhotoSource>(
    context,
    builder: (sheetContext) => FieldBottomSheet(
      title: title,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _SourceOption(
            icon: FieldIcons.camera,
            text: cameraText,
            hint: cameraHint,
            onTap: () => Navigator.of(sheetContext).pop(FieldPhotoSource.camera),
          ),
          const SizedBox(height: FieldSpace.s3),
          _SourceOption(
            icon: FieldIcons.upload,
            text: galleryText,
            hint: galleryHint,
            onTap: () => Navigator.of(sheetContext).pop(FieldPhotoSource.gallery),
          ),
          if (fileText != null) ...[
            const SizedBox(height: FieldSpace.s3),
            _SourceOption(
              icon: FieldIcons.fileText,
              text: fileText,
              hint: fileHint ?? '',
              onTap: () => Navigator.of(sheetContext).pop(FieldPhotoSource.file),
            ),
          ],
        ],
      ),
    ),
  );
}

class _SourceOption extends StatelessWidget {
  const _SourceOption({required this.icon, required this.text, required this.hint, required this.onTap});

  final String icon;
  final String text;
  final String hint;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return FieldPressable(
      onTap: onTap,
      semanticLabel: text,
      builder: (_, pressed) => Container(
        padding: const EdgeInsets.all(FieldSpace.s3),
        decoration: BoxDecoration(
          color: pressed ? FieldColors.surfaceAccent : FieldColors.surface,
          border: Border.all(color: FieldColors.borderDefault),
          borderRadius: BorderRadius.circular(FieldRadius.md),
        ),
        child: Row(
          children: [
            FieldIcon(icon, color: FieldColors.actionPrimary),
            const SizedBox(width: FieldSpace.s3),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(text, style: FieldText.body10.copyWith(color: FieldColors.textPrimary)),
                  Text(hint, style: FieldText.caption.copyWith(color: FieldColors.textSecondary)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}


/// Design Photos step body: a two-column grid of photo tiles (tap to open,
/// trash and pencil on top) followed by one dashed + tile per photo still
/// needed. [busyTile] is the tile index (photos first, then + tiles) showing a
/// spinner; while it is set every tile is disabled.
class FieldPhotoTiles extends StatelessWidget {
  const FieldPhotoTiles({
    super.key,
    required this.photos,
    required this.slots,
    required this.onAdd,
    required this.onRemove,
    required this.onReplace,
    required this.onOpen,
    required this.addLabel,
    required this.removeLabel,
    required this.replaceLabel,
    required this.photoLabel,
    this.busyTile,
    this.flagged = false,
    this.readOnly = false,
  });

  /// A null photo (file not on the phone) shows a camera placeholder.
  final List<ImageProvider?> photos;

  /// How many + tiles to show after the photos.
  final int slots;
  final ValueChanged<int>? onAdd;
  final ValueChanged<int>? onRemove;
  final ValueChanged<int>? onReplace;
  final ValueChanged<int>? onOpen;
  final String addLabel;
  final String removeLabel;
  final String replaceLabel;

  /// Screen-reader name of a photo; `{n}` is its number.
  final String photoLabel;
  final int? busyTile;

  /// Red outline on the photos (reviewer flagged this group).
  final bool flagged;

  /// View only: no add tiles, no remove / replace buttons; tap still opens.
  final bool readOnly;

  static const _gap = 18.0;
  static const _height = 118.0;

  @override
  Widget build(BuildContext context) {
    final busy = busyTile != null;
    return LayoutBuilder(builder: (context, c) {
      final w = (c.maxWidth - _gap) / 2;
      return Wrap(spacing: _gap, runSpacing: _gap, children: [
        for (var i = 0; i < photos.length; i++)
          SizedBox(width: w, height: _height, child: _photo(i, busy)),
        if (!readOnly)
          for (var k = 0; k < slots; k++)
            SizedBox(width: w, height: _height, child: _add(photos.length + k, busy)),
      ]);
    });
  }

  Widget _photo(int i, bool busy) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(FieldRadius.xs),
      child: Stack(fit: StackFit.expand, children: [
        FieldPressable(
          onTap: busy || onOpen == null ? null : () => onOpen!(i),
          semanticLabel: photoLabel.replaceAll('{n}', '${i + 1}'),
          builder: (context, pressed) => ColoredBox(
            color: FieldColors.neutral100,
            child: photos[i] == null
                ? const Center(child: FieldIcon(FieldIcons.camera, color: FieldColors.iconDisabled))
                : Image(
                    image: photos[i]!,
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) =>
                        const Center(child: FieldIcon(FieldIcons.camera, color: FieldColors.iconDisabled)),
                  ),
          ),
        ),
        if (flagged)
          IgnorePointer(
            child: DecoratedBox(
              decoration: BoxDecoration(
                border: Border.all(color: FieldColors.error, width: 2),
                borderRadius: BorderRadius.circular(FieldRadius.xs),
              ),
            ),
          ),
        if (busyTile == i)
          const ColoredBox(
            color: FieldColors.scrim,
            child: Center(
              child: SizedBox.square(
                dimension: FieldSize.iconSm,
                child: CircularProgressIndicator(strokeWidth: 2, color: FieldColors.surface),
              ),
            ),
          ),
        if (!readOnly)
        Positioned(
          top: 6,
          right: 4,
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            _action(FieldIcons.trash, removeLabel, busy || onRemove == null ? null : () => onRemove!(i)),
            _action(FieldIcons.edit, replaceLabel, busy || onReplace == null ? null : () => onReplace!(i)),
          ]),
        ),
      ]),
    );
  }

  Widget _action(String icon, String label, VoidCallback? onTap) {
    return FieldPressable(
      onTap: onTap,
      semanticLabel: label,
      builder: (context, pressed) => SizedBox.square(
        dimension: FieldSize.touchTarget * 0.75,
        child: Center(
          child: DecoratedBox(
            decoration: const BoxDecoration(boxShadow: [BoxShadow(color: FieldColors.photoActionShadow, blurRadius: 2, offset: Offset(0, 1))]),
            child: FieldIcon(icon, size: 22, color: FieldColors.surface),
          ),
        ),
      ),
    );
  }

  Widget _add(int tile, bool busy) {
    return FieldPressable(
      onTap: busy || onAdd == null ? null : () => onAdd!(tile),
      semanticLabel: addLabel,
      builder: (context, pressed) => CustomPaint(
        foregroundPainter: const _DashedBorderPainter(color: FieldColors.neutral400, radius: FieldRadius.xs),
        child: Container(
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: pressed ? FieldColors.primary50 : FieldColors.surface,
            borderRadius: BorderRadius.circular(FieldRadius.xs),
          ),
          child: Container(
            width: 40,
            height: 40,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: FieldColors.primary50,
              shape: BoxShape.circle,
              border: Border.all(color: FieldColors.primary100),
            ),
            child: busyTile == tile
                ? const SizedBox.square(
                    dimension: FieldSize.iconSm,
                    child: CircularProgressIndicator(strokeWidth: 2, color: FieldColors.primary500),
                  )
                : const FieldIcon(FieldIcons.plus, size: 30, color: FieldColors.primary500),
          ),
        ),
      ),
    );
  }
}

class _DashedBorderPainter extends CustomPainter {
  const _DashedBorderPainter({required this.color, required this.radius});

  final Color color;
  final double radius;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1;
    final path = Path()
      ..addRRect(RRect.fromRectAndRadius(Offset.zero & size, Radius.circular(radius)).deflate(0.5));
    for (final metric in path.computeMetrics()) {
      var d = 0.0;
      while (d < metric.length) {
        canvas.drawPath(metric.extractPath(d, d + 4), paint);
        d += 7;
      }
    }
  }

  @override
  bool shouldRepaint(_DashedBorderPainter old) => old.color != color || old.radius != radius;
}
