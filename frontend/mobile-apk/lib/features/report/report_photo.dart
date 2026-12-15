import 'dart:io';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:permission_handler/permission_handler.dart';

import '../../utils/app_logger.dart';
import '../../utils/utils.dart';
import '../../widgets/customized_digit_widget/android_camera_capture_page.dart';
import '../i18n/report_text.dart';
import '../i18n/ui_text.dart';

const _imageTools = MethodChannel('org.e4h.asset/image_tools');
const _maxSide = 1280.0;
const _quality = 60;

/// Asks Take photo / Upload from phone, then takes or picks the photo the way
/// the old image uploader did (same camera page, size and compression) and
/// copies it into the app's folder. Returns the saved paths; empty when the
/// user cancels. [multiple] lets the gallery pick several photos.
Future<List<String>> pickReportPhotos(BuildContext context, {required String title, bool multiple = false}) async {
  final source = await showFieldPhotoSourceSheet(
    context,
    title: title,
    cameraText: context.ui(ReportText.takePhoto),
    cameraHint: context.ui(ReportText.takePhotoSub),
    galleryText: context.ui(ReportText.uploadPhoto),
    galleryHint: context.ui(ReportText.uploadPhotoSub),
  );
  if (source == null || !context.mounted) return const [];

  final navigator = Navigator.of(context);
  final picked = <XFile>[];
  final picker = ImagePicker();
  if (source == FieldPhotoSource.camera) {
    final granted = await Permission.camera.request().isGranted;
    if (!granted) {
      if (context.mounted) showFieldToast(context, title: context.ui(ReportText.cameraPermission), tone: FieldTone.error);
      return const [];
    }
    final shot = Platform.isAndroid
        ? await navigator.push<XFile>(
            MaterialPageRoute<XFile>(fullscreenDialog: true, builder: (_) => const AndroidCameraCapturePage()),
          )
        : await picker.pickImage(
            source: ImageSource.camera,
            imageQuality: _quality,
            maxWidth: _maxSide,
            maxHeight: _maxSide,
            requestFullMetadata: false,
          );
    if (shot != null) picked.add(shot);
  } else if (multiple) {
    picked.addAll(
      await picker.pickMultiImage(
        imageQuality: _quality,
        maxWidth: _maxSide,
        maxHeight: _maxSide,
        requestFullMetadata: false,
      ),
    );
  } else {
    final one = await picker.pickImage(
      source: ImageSource.gallery,
      imageQuality: _quality,
      maxWidth: _maxSide,
      maxHeight: _maxSide,
      requestFullMetadata: false,
    );
    if (one != null) picked.add(one);
  }

  final paths = <String>[];
  for (final x in picked) {
    try {
      paths.add(await copyFileToLocalDir(await _normalise(File(x.path))));
    } catch (e) {
      AppLogger.instance.info('report photo failed: $e');
      if (context.mounted) showFieldToast(context, title: context.ui(ReportText.photoFailed), tone: FieldTone.error);
    }
  }
  return paths;
}

/// Asks Record video / Upload from phone and returns the saved video path,
/// as the old video uploader (no size limit or compression); null if cancelled.
Future<String?> pickReportVideo(BuildContext context, {required String title}) async {
  final source = await showFieldPhotoSourceSheet(
    context,
    title: title,
    cameraText: context.ui(ReportText.recordVideo),
    cameraHint: context.ui(ReportText.recordVideoSub),
    galleryText: context.ui(ReportText.uploadPhoto),
    galleryHint: context.ui(ReportText.uploadVideoSub),
  );
  if (source == null || !context.mounted) return null;
  try {
    if (source == FieldPhotoSource.camera && !await Permission.camera.request().isGranted) {
      if (context.mounted) showFieldToast(context, title: context.ui(ReportText.cameraPermission), tone: FieldTone.error);
      return null;
    }
    final video = await ImagePicker().pickVideo(
      source: source == FieldPhotoSource.camera ? ImageSource.camera : ImageSource.gallery,
    );
    if (video == null) return null;
    return await copyFileToLocalDir(File(video.path));
  } catch (e) {
    AppLogger.instance.info('report video failed: $e');
    if (context.mounted) showFieldToast(context, title: context.ui(ReportText.videoFailed), tone: FieldTone.error);
    return null;
  }
}

/// Same Android resize + compression as the old image uploader.
Future<File> _normalise(File source) async {
  if (!Platform.isAndroid) return source;
  try {
    final out = await _imageTools.invokeMethod<String>('compressImage', <String, dynamic>{
      'path': source.path,
      'maxWidth': _maxSide.round(),
      'maxHeight': _maxSide.round(),
      'quality': _quality,
    });
    if (out != null && out.isNotEmpty && await File(out).exists()) return File(out);
  } catch (e) {
    AppLogger.instance.info('compressImage failed: $e');
  }
  return source;
}
