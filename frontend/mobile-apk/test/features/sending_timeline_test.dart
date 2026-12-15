import 'package:field_ui/field_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:selco/features/i18n/ui_text.dart';
import 'package:selco/features/report/send_progress_page.dart';

void main() {
  String t(UiText x) => x.en;
  List<FieldTimelineState> states(String? stage) => [for (final i in sendingTimeline(stage, t)) i.state];

  test('old submit stages map onto the four design parts', () {
    const d = FieldTimelineState.done, n = FieldTimelineState.now, w = FieldTimelineState.waiting;
    expect(states(null), [n, w, w, w]);
    expect(states('checking_saved_asset_data'), [n, w, w, w]);
    expect(states('uploading_asset_media'), [d, n, w, w]);
    expect(states('uploading_completion_reports'), [d, n, w, w]);
    expect(states('submitting_assets'), [d, d, n, w]);
    expect(states('finalizing_workflow_submission'), [d, d, d, n]);
    expect(sendingTimeline('submitting_bom', t).map((i) => i.subtitle), ['Sent', 'Sent', 'Sending', 'Waiting']);
  });
}
