import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

const _brand = FieldBrand(
  appName: 'App',
  logoOnDark: SizedBox(width: 80, height: 32),
  logoMarkOnDark: SizedBox(width: 64, height: 64),
  logoStacked: SizedBox(width: 64, height: 64),
  poweredBy: 'ACME',
  loginHero: ColoredBox(color: Colors.green),
);

Widget _app(Widget home) => FieldBrandScope(brand: _brand, child: MaterialApp(home: home));

const _strings = FieldLoginStrings(
  title: 'Welcome',
  subtitle: 'Please enter your details to login.',
  userIdLabel: 'User ID',
  userIdPlaceholder: 'Enter user ID',
  userIdRequired: 'Enter your user ID',
  passwordLabel: 'Password',
  passwordPlaceholder: 'Enter password',
  passwordRequired: 'Enter your password',
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  login: 'Log in',
  loggingIn: 'Logging in',
  changeLanguage: 'Change language',
  forgotPassword: 'Forgot password?',
  helpPrefix: 'Trouble logging in?',
  helpLink: 'Visit the Help Section',
);

void main() {
  testWidgets('splash finishes', (tester) async {
    var done = false;
    await tester.pumpWidget(_app(FieldSplashScreen(onFinished: () => done = true)));
    expect(find.textContaining('ACME', findRichText: true), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 4400));
    expect(done, isTrue);
  });

  testWidgets('login enables, validates and submits', (tester) async {
    tester.view.physicalSize = const Size(1125, 2436);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    String? sent;
    var help = 0;
    var canSubmit = false;
    await tester.pumpWidget(_app(StatefulBuilder(
      builder: (context, set) => Column(children: [
        Expanded(
          child: FieldLoginScreen(
            strings: _strings,
            initialUserId: 'ravi',
            canSubmit: canSubmit,
            consent: FieldCheckbox(value: canSubmit, label: 'I agree', onChanged: (v) => set(() => canSubmit = v)),
            languages: const [FieldLanguage(code: 'en_IN', nativeName: 'English')],
            currentLanguage: 'en_IN',
            onLanguageChanged: (_) {},
            onHelp: () => help++,
            onSubmit: (u, p) => sent = '$u:$p',
          ),
        ),
      ]),
    )));
    final login = find.widgetWithText(FieldButton, 'Log in');
    expect(tester.widget<FieldButton>(login).onPressed, isNull, reason: 'consent not ticked');

    await tester.tap(find.text('I agree'));
    await tester.pump();
    // Enabled with an empty password: the tap shows what is missing.
    await tester.ensureVisible(login);
    await tester.tap(login);
    await tester.pump();
    expect(sent, isNull);
    expect(find.text(_strings.passwordRequired), findsOneWidget);

    await tester.enterText(find.byType(TextField).at(1), 'secret');
    await tester.pump();
    await tester.tap(login);
    await tester.pump();
    expect(sent, 'ravi:secret');
    expect(find.text('Remember me'), findsNothing);

    await tester.ensureVisible(find.text('Visit the Help Section'));
    await tester.tap(find.text('Visit the Help Section'));
    expect(help, 1);

    // A blank user ID is not sent; its error shows instead.
    sent = null;
    await tester.enterText(find.byType(TextField).first, '  ');
    await tester.pump();
    await tester.ensureVisible(login);
    await tester.tap(login);
    await tester.pump();
    expect(sent, isNull);
    expect(find.text(_strings.userIdRequired), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('login shows server error and loading', (tester) async {
    tester.view.physicalSize = const Size(1125, 2436);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(_app(FieldLoginScreen(
      strings: _strings,
      serverError: 'Wrong user ID or password',
      loading: true,
      onSubmit: (_, __) {},
    )));
    expect(find.text('Wrong user ID or password'), findsOneWidget);
    expect(find.text('Logging in'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('home renders both roles', (tester) async {
    tester.view.physicalSize = const Size(1125, 2436);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    var opened = 0;
    await tester.pumpWidget(_app(FieldHomeScreen(
      header: FieldAppHeader(onMenu: () {}, elevated: false),
      title: 'Welcome back',
      dueCards: [
        FieldDueCard(label: 'Due Installations', icon: FieldIcons.wrench, count: 5, onTap: () => opened++),
        FieldDueCard(label: 'Due AMCs', icon: FieldIcons.cogs, count: null, onTap: () {}),
      ],
      resume: FieldResumeCard(
        title: 'Continue where you left',
        subtitle: 'You were filling a report for PHC',
        step: 4,
        total: 7,
        stepCaption: 'Step 4 of 7',
        continueLabel: 'Continue',
        onContinue: () {},
      ),
      tabs: FieldTabs<int>(
        variant: FieldTabsVariant.header,
        value: 0,
        onChanged: (_) {},
        items: const [FieldTabItem(value: 0, label: 'Installation'), FieldTabItem(value: 1, label: 'AMC')],
      ),
      attentionTitle: 'Needs your attention',
      viewAllLabel: 'View all',
      onViewAll: () {},
      statusCards: [
        FieldStatusCard(label: 'Assigned', icon: FieldIcons.stAssigned, count: 3, onTap: () => opened++),
        FieldStatusCard(label: 'Rejected', icon: FieldIcons.stRejected, count: 1, tone: FieldStatusTone.error, onTap: () {}),
      ],
      bottomNav: FieldBottomNav<int>(value: 0, onChanged: (_) {}, items: const [
        FieldNavItem(value: 0, label: 'Home', icon: FieldIcons.home),
        FieldNavItem(value: 1, label: 'Installations', icon: FieldIcons.wrench),
      ]),
    )));
    await tester.pump();
    expect(find.text('57%'), findsOneWidget, reason: '4 of 7 is 57%, not the design\'s 75%');
    expect(find.text('–'), findsOneWidget);
    await tester.tap(find.text('Due Installations'));
    await tester.tap(find.text('Assigned'));
    expect(opened, 2);
    expect(tester.takeException(), isNull);
  });
}
