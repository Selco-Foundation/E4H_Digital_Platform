import 'package:field_ui/field_ui.dart';
import 'package:flutter/widgets.dart';

import '../../model/activity_facility_workflow/activity_facility_workflow.dart';
import '../../utils/app_logger.dart';
import '../i18n/download_text.dart';
import '../i18n/ui_text.dart';
import '../report/file_viewer_page.dart';
import 'installation_item.dart';
import 'report_download.dart';

/// Download on an approved card: saves the report PDF into Downloads/E4H and
/// opens it. A report the QC has not approved yet has no PDF.
Future<void> downloadOneReport(BuildContext context, ActivityFacilityWorkflow wf) async {
  final id = reportPdfId(wf);
  if (id == null) {
    showFieldToast(
      context,
      title: context.ui(DownloadText.notReady),
      body: context.ui(DownloadText.notReadyBody),
      tone: FieldTone.warning,
    );
    return;
  }
  final facts = InstallationFacts(wf);
  final name = reportFileName(facts.name, wf.activityFacility.id);
  try {
    final r = await saveReportPdf(id, name);
    if (!context.mounted) return;
    showFieldToast(
      context,
      title: context.ui(DownloadText.saved),
      body: context.uiArgs(DownloadText.savedIn, {'folder': kDownloadFolder}),
      tone: FieldTone.success,
    );
    await openReportFile(context, path: r.path, name: name, pdf: true);
  } catch (e) {
    AppLogger.instance.info('report download failed: $e');
    if (!context.mounted) return;
    showFieldToast(
      context,
      title: context.ui(DownloadText.failed),
      body: context.ui(DownloadText.failedBody),
      tone: FieldTone.error,
    );
  }
}
