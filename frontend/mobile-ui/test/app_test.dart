import 'package:e4h_mobile/app.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('app starts on the start page', (tester) async {
    await tester.pumpWidget(const App());
    await tester.pumpAndSettle();

    expect(find.text('E4H Field Assist'), findsOneWidget);
    // Tests run without --dart-define-from-file, so the env check shows.
    expect(find.byKey(const Key('env-missing')), findsOneWidget);
  });
}
