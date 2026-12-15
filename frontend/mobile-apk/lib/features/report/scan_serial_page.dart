import 'dart:io';

import 'package:camera/camera.dart';
import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_mlkit_barcode_scanning/google_mlkit_barcode_scanning.dart';
import 'package:permission_handler/permission_handler.dart';

import '../i18n/report_text.dart';
import '../i18n/ui_text.dart';

/// Opens the design scanner and returns the code the user chose with
/// "Use number", or null when closed.
Future<String?> scanSerialNumber(BuildContext context) => Navigator.of(context).push<String>(
  MaterialPageRoute(fullscreenDialog: true, builder: (_) => const ScanSerialPage()),
);

/// Camera + ML Kit barcode reading behind the design scan screen. Reads
/// barcodes the same way as the old scanner (camera image stream → ML Kit,
/// first code's display value), but stops at the first code and lets the
/// user check it before using it.
class ScanSerialPage extends StatefulWidget {
  const ScanSerialPage({super.key});

  @override
  State<ScanSerialPage> createState() => _ScanSerialPageState();
}

class _ScanSerialPageState extends State<ScanSerialPage> with WidgetsBindingObserver {
  final _scanner = BarcodeScanner();
  CameraController? _controller;
  CameraDescription? _camera;
  bool _failed = false;
  bool _starting = false;
  bool _busy = false;
  String? _found;

  /// Frames are ignored while the manual entry sheet is open.
  bool _manual = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _start();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _stop();
    _scanner.close();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Free the camera in the background, take it again on return.
    if ((state == AppLifecycleState.inactive || state == AppLifecycleState.paused) && !_starting) {
      _stop();
      if (mounted) setState(() {});
    } else if (state == AppLifecycleState.resumed && _controller == null && !_failed && !_starting) {
      _start();
    }
  }

  Future<void> _start() async {
    if (_starting) return;
    _starting = true;
    try {
      if (!await Permission.camera.request().isGranted) throw StateError('no camera permission');
      final cameras = await availableCameras();
      if (cameras.isEmpty) throw StateError('no camera');
      final camera = cameras.firstWhere(
        (c) => c.lensDirection == CameraLensDirection.back,
        orElse: () => cameras.first,
      );
      final controller = CameraController(
        camera,
        ResolutionPreset.high,
        enableAudio: false,
        imageFormatGroup: Platform.isAndroid ? ImageFormatGroup.nv21 : ImageFormatGroup.bgra8888,
      );
      await controller.initialize();
      if (!mounted) {
        await controller.dispose();
        return;
      }
      _camera = camera;
      setState(() => _controller = controller);
      await controller.startImageStream(_onFrame);
    } catch (_) {
      if (mounted) setState(() => _failed = true);
    } finally {
      _starting = false;
    }
  }

  void _stop() {
    final c = _controller;
    _controller = null;
    if (c == null) return;
    if (c.value.isStreamingImages) c.stopImageStream().catchError((_) {});
    c.dispose();
  }

  Future<void> _onFrame(CameraImage image) async {
    if (_busy || _found != null || _manual) return;
    final input = _toInputImage(image);
    if (input == null) return;
    _busy = true;
    try {
      final codes = await _scanner.processImage(input);
      final code = codes
          .map((b) => (b.displayValue ?? b.rawValue)?.trim())
          .firstWhere((c) => c != null && c.isNotEmpty, orElse: () => null);
      if (code != null && mounted && _found == null) {
        HapticFeedback.mediumImpact();
        setState(() => _found = code);
      }
    } catch (_) {
      // A frame that can't be read is skipped; the next one is tried.
    } finally {
      _busy = false;
    }
  }

  static const _orientations = {
    DeviceOrientation.portraitUp: 0,
    DeviceOrientation.landscapeLeft: 90,
    DeviceOrientation.portraitDown: 180,
    DeviceOrientation.landscapeRight: 270,
  };

  /// Same conversion as the old scanner's camera view.
  InputImage? _toInputImage(CameraImage image) {
    final controller = _controller;
    final camera = _camera;
    if (controller == null || camera == null) return null;
    InputImageRotation? rotation;
    if (Platform.isIOS) {
      rotation = InputImageRotationValue.fromRawValue(camera.sensorOrientation);
    } else {
      var comp = _orientations[controller.value.deviceOrientation];
      if (comp == null) return null;
      comp = camera.lensDirection == CameraLensDirection.front
          ? (camera.sensorOrientation + comp) % 360
          : (camera.sensorOrientation - comp + 360) % 360;
      rotation = InputImageRotationValue.fromRawValue(comp);
    }
    if (rotation == null) return null;
    final format = InputImageFormatValue.fromRawValue(image.format.raw);
    if (format == null || image.planes.isEmpty) return null;
    final bytes = WriteBuffer();
    for (final plane in image.planes) {
      bytes.putUint8List(plane.bytes);
    }
    return InputImage.fromBytes(
      bytes: bytes.done().buffer.asUint8List(),
      metadata: InputImageMetadata(
        size: Size(image.width.toDouble(), image.height.toDouble()),
        rotation: rotation,
        format: format,
        bytesPerRow: image.planes.first.bytesPerRow,
      ),
    );
  }

  /// "Type the number": a sheet with the serial field, as the old scanner's
  /// manual entry. A typed number is used straight away.
  Future<void> _typeNumber() async {
    setState(() => _manual = true);
    final code = await showFieldBottomSheet<String>(
      context,
      builder: (sheetContext) => _ManualEntrySheet(
        title: context.ui(ReportText.enterSerial),
        label: context.ui(ReportText.serialNumber),
        cancel: context.ui(ReportText.cancel),
        use: context.ui(ReportText.scanUse),
      ),
    );
    if (!mounted) return;
    if (code != null && code.trim().isNotEmpty) {
      Navigator.of(context).pop(code.trim());
      return;
    }
    setState(() => _manual = false);
  }

  Widget? _preview() {
    final c = _controller;
    if (c == null || !c.value.isInitialized) return null;
    final size = c.value.previewSize;
    if (size == null) return CameraPreview(c);
    // Fill the viewfinder (the preview size is in landscape).
    return FittedBox(
      fit: BoxFit.cover,
      child: SizedBox(width: size.height, height: size.width, child: CameraPreview(c)),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: FieldColors.cameraBg,
      body: FieldScanScreen(
        strings: FieldScanStrings(
          title: context.ui(ReportText.scanTitle),
          close: context.ui(ReportText.scanClose),
          hint: context.ui(ReportText.scanHint),
          found: context.ui(ReportText.scanFound),
          searching: context.ui(ReportText.scanSearching),
          codeLabel: context.ui(ReportText.serialNumber),
          scanAgain: context.ui(ReportText.scanAgain),
          use: context.ui(ReportText.scanUse),
          manual: context.ui(ReportText.scanManual),
        ),
        preview: _preview(),
        foundCode: _found,
        message: _failed ? context.ui(ReportText.scanNoCamera) : null,
        onClose: () => Navigator.of(context).pop(),
        onScanAgain: () => setState(() => _found = null),
        onUse: (code) => Navigator.of(context).pop(code),
        onManual: _typeNumber,
      ),
    );
  }
}

class _ManualEntrySheet extends StatefulWidget {
  const _ManualEntrySheet({required this.title, required this.label, required this.cancel, required this.use});

  final String title;
  final String label;
  final String cancel;
  final String use;

  @override
  State<_ManualEntrySheet> createState() => _ManualEntrySheetState();
}

class _ManualEntrySheetState extends State<_ManualEntrySheet> {
  final _text = TextEditingController();
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _focus.requestFocus());
  }

  @override
  void dispose() {
    _text.dispose();
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final ok = _text.text.trim().isNotEmpty;
    return FieldBottomSheet(
      title: widget.title,
      actions: [
        FieldButton.secondary(
          label: widget.cancel,
          size: FieldButtonSize.md,
          onPressed: () => Navigator.of(context).pop(),
        ),
        FieldButton(
          label: widget.use,
          size: FieldButtonSize.md,
          onPressed: ok ? () => Navigator.of(context).pop(_text.text.trim()) : null,
        ),
      ],
      child: FieldInput(
        label: widget.label,
        required: true,
        controller: _text,
        focusNode: _focus,
        textInputAction: TextInputAction.done,
        onChanged: (_) => setState(() {}),
        onSubmitted: (v) {
          if (v.trim().isNotEmpty) Navigator.of(context).pop(v.trim());
        },
      ),
    );
  }
}
