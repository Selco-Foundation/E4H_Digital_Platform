import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

const _brand = FieldBrand(
  appName: 'App',
  logoOnDark: SizedBox(width: 80, height: 32),
  logoMarkOnDark: SizedBox(width: 64, height: 64),
  logoStacked: SizedBox(width: 64, height: 64),
);

Widget _app(Widget home) =>
    FieldBrandScope(brand: _brand, child: MaterialApp(home: home));

void main() {
  testWidgets('P3 layout + navigation render', (tester) async {
    tester.view.physicalSize = const Size(1125, 7000);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    var tab = 'inst';
    var nav = 0;
    String? lang;
    await tester.pumpWidget(
      _app(
        StatefulBuilder(
          builder: (context, set) {
            return Scaffold(
              backgroundColor: FieldColors.bgPage,
              bottomNavigationBar: FieldBottomNav<int>(
                value: nav,
                onChanged: (v) => set(() => nav = v),
                items: const [
                  FieldNavItem(value: 0, label: 'Home', icon: FieldIcons.home),
                  FieldNavItem(
                    value: 1,
                    label: 'Installations',
                    icon: FieldIcons.wrench,
                  ),
                  FieldNavItem(value: 2, label: 'AMC', icon: FieldIcons.cogs),
                ],
              ),
              body: SingleChildScrollView(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    FieldAppHeader(
                      onMenu: () {},
                      title: 'Welcome back',
                      languages: const [
                        FieldLanguage(code: 'en', nativeName: 'English'),
                        FieldLanguage(
                          code: 'hi',
                          nativeName: 'हिन्दी',
                          englishName: 'Hindi',
                        ),
                      ],
                      currentLanguage: lang ?? 'en',
                      onLanguageChanged: (c) => set(() => lang = c),
                      bottom: FieldTabs<String>(
                        variant: FieldTabsVariant.header,
                        value: tab,
                        onChanged: (v) => set(() => tab = v),
                        items: const [
                          FieldTabItem(value: 'inst', label: 'Installation'),
                          FieldTabItem(value: 'amc', label: 'AMC'),
                        ],
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.all(24),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          FieldPageTitle('Batteries', onBack: () {}),
                          FieldSectionHeading(
                            'Needs your attention',
                            actionLabel: 'View all',
                            onAction: () {},
                          ),
                          FieldTabs<int>(
                            value: 0,
                            onChanged: (_) {},
                            items: const [
                              FieldTabItem(
                                value: 0,
                                label: 'Assigned',
                                count: 4,
                              ),
                              FieldTabItem(value: 1, label: 'Bookmarked'),
                              FieldTabItem(value: 2, label: 'Rejected'),
                              FieldTabItem(value: 3, label: 'Submitted'),
                            ],
                          ),
                          FieldTabs<int>(
                            variant: FieldTabsVariant.secondary,
                            expand: true,
                            value: 1,
                            onChanged: (_) {},
                            items: const [
                              FieldTabItem(value: 0, label: 'All'),
                              FieldTabItem(value: 1, label: 'Delayed'),
                            ],
                          ),
                          FieldCard(
                            onTap: () {},
                            child: const Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                FieldCardTitle(
                                  'PHC Hosakote',
                                  subtitle: 'Bengaluru Rural',
                                ),
                                FieldKeyValues([
                                  ('Order', 'SO-123'),
                                  ('Capacity', '5 kWp'),
                                ]),
                              ],
                            ),
                          ),
                          const FieldCard(
                            variant: FieldCardVariant.done,
                            child: Text('done'),
                          ),
                          const FieldSectionCard(
                            icon: FieldIcons.battery,
                            title: 'Battery Details',
                            collapsible: true,
                            description: 'Make and serial',
                            child: FieldInput(label: 'Serial'),
                          ),
                          FieldPickerField(
                            label: 'From',
                            valueText: fieldDateText(DateTime(2026, 3, 4)),
                            placeholder: 'dd-mm-yyyy',
                            onTap: () {},
                          ),
                          FieldPickerField(
                            label: 'Time',
                            valueText: null,
                            placeholder: 'Select',
                            icon: FieldIcons.clock,
                            onTap: () {},
                          ),
                          FieldCalendar(
                            selected: DateTime(2026, 3, 4),
                            firstDate: DateTime(2020),
                            lastDate: DateTime(2030, 12, 31),
                            onSelected: (_) {},
                          ),
                          FieldTimeWheel(
                            value: const TimeOfDay(hour: 11, minute: 30),
                            onChanged: (_) {},
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        ),
      ),
    );
    await tester.pump();
    expect(tester.takeException(), isNull);
    expect(fieldDateText(DateTime(2026, 3, 4)), '04-03-2026');
    expect(fieldTimeText(const TimeOfDay(hour: 0, minute: 5)), '12:05 AM');

    await tester.tap(find.text('AMC').first);
    await tester.pump();
    expect(tab, 'amc');

    await tester.tap(find.bySemanticsLabel('Installations'));
    await tester.pump();
    expect(nav, 1);

    await tester.tap(find.bySemanticsLabel('Change language'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('हिन्दी'));
    await tester.pumpAndSettle();
    expect(lang, 'hi');

    await tester.tap(find.text('Battery Details'));
    await tester.pump();
    expect(find.text('Serial'), findsNothing);

    await tester.tap(find.text('March 2026'));
    await tester.pump();
    expect(find.text('2027'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('side nav, date and time sheets', (tester) async {
    DateTime? date;
    TimeOfDay? time;
    var loggedOut = false;
    await tester.pumpWidget(
      _app(
        Scaffold(
          body: Builder(
            builder: (context) {
              return Column(
                children: [
                  FieldButton(
                    label: 'menu',
                    onPressed:
                        () => showFieldSideNav(
                          context,
                          builder:
                              (_) => FieldSideNav(
                                userName: 'Ravi Kumar',
                                onLogout: () => loggedOut = true,
                                items: [
                                  FieldSideNavItem(
                                    icon: FieldIcons.help,
                                    label: 'Help Section',
                                    onTap: () {},
                                    current: true,
                                  ),
                                ],
                              ),
                        ),
                  ),
                  FieldButton(
                    label: 'date',
                    onPressed: () async {
                      date = await showFieldDatePicker(
                        context,
                        initial: DateTime(2026, 3, 4),
                        firstDate: DateTime(2020),
                        lastDate: DateTime(2030),
                        title: 'Select date',
                        cancelLabel: 'Cancel',
                        selectLabel: 'Select',
                      );
                    },
                  ),
                  FieldButton(
                    label: 'time',
                    onPressed: () async {
                      time = await showFieldTimePicker(
                        context,
                        initial: const TimeOfDay(hour: 9, minute: 7),
                        title: 'Time',
                        cancelLabel: 'Cancel',
                        selectLabel: 'Select',
                      );
                    },
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
    await tester.tap(find.text('menu'));
    await tester.pumpAndSettle();
    expect(find.text('RK'), findsOneWidget);
    await tester.tap(find.bySemanticsLabel('Log out'));
    expect(loggedOut, isTrue);
    Navigator.of(tester.element(find.text('Help Section'))).pop();
    await tester.pumpAndSettle();

    await tester.tap(find.text('date'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('10'));
    await tester.tap(find.text('Select'));
    await tester.pumpAndSettle();
    expect(date, DateTime(2026, 3, 10));

    await tester.tap(find.text('time'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('PM'));
    await tester.pump();
    await tester.tap(find.text('Select'));
    await tester.pumpAndSettle();
    expect(time, const TimeOfDay(hour: 21, minute: 5));
    expect(tester.takeException(), isNull);
  });
}
