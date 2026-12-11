import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

/// Debug-only screen that shows every `field_ui` component, so the design
/// system can be checked on a real phone. Not reachable in release builds.
///
/// Strings here are sample text, not app copy, so they are not localized.
class CataloguePage extends StatefulWidget {
  const CataloguePage({super.key});

  @override
  State<CataloguePage> createState() => _CataloguePageState();
}

class _CataloguePageState extends State<CataloguePage> {
  String _headerTab = 'inst';
  int _listTab = 0;
  int _nav = 0;
  String _language = 'en';
  String? _district;
  bool _check = true;
  int _radio = 1;
  bool _switch = true;
  DateTime? _date;
  TimeOfDay? _time;
  bool _loading = true;

  static const _languages = [
    FieldLanguage(code: 'en', nativeName: 'English'),
    FieldLanguage(code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi'),
    FieldLanguage(code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada'),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: FieldColors.bgPage,
      bottomNavigationBar: FieldBottomNav<int>(
        value: _nav,
        onChanged: (v) => setState(() => _nav = v),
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
      body: ListView(
        padding: EdgeInsets.zero,
        children: [
          FieldAppHeader(
            onBack: () => context.pop(),
            title: 'Component catalogue',
            languages: _languages,
            currentLanguage: _language,
            onLanguageChanged: (c) => setState(() => _language = c),
            bottom: FieldTabs<String>(
              variant: FieldTabsVariant.header,
              value: _headerTab,
              onChanged: (v) => setState(() => _headerTab = v),
              items: const [
                FieldTabItem(value: 'inst', label: 'Installation'),
                FieldTabItem(value: 'amc', label: 'AMC'),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(FieldSpace.s6),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                ..._section('Type', _type()),
                ..._section('Buttons', _buttons(context)),
                ..._section('Inputs', _inputs()),
                ..._section('Selection', _selection()),
                ..._section('Chips and tags', _chips()),
                ..._section('Messages', _messages()),
                ..._section('Progress and states', _progress()),
                ..._section('Cards and tabs', _cards()),
                ..._section('Pickers', _pickers(context)),
                ..._section('Overlays', _overlays(context)),
                ..._section('Loading', _skeleton()),
                ..._section('Icons', _icons()),
              ],
            ),
          ),
        ],
      ),
    );
  }

  List<Widget> _section(String title, List<Widget> children) => [
    FieldSectionHeading(title),
    const SizedBox(height: FieldSpace.s3),
    for (final c in children) ...[c, const SizedBox(height: FieldSpace.s3)],
    const SizedBox(height: FieldSpace.s6),
  ];

  List<Widget> _type() => [
    Text('Heading h7', style: FieldText.h7),
    Text('Body 6 – English', style: FieldText.body6),
    Text('हिन्दी: रिपोर्ट भेजी गई', style: FieldText.body6),
    Text('ಕನ್ನಡ: ವರದಿ ಕಳುಹಿಸಲಾಗಿದೆ', style: FieldText.body6),
    Text('Caption', style: FieldText.caption),
  ];

  List<Widget> _buttons(BuildContext context) => [
    FieldButton(
      label: 'Primary',
      fullWidth: true,
      onPressed: () => showFieldToast(context, title: 'Tapped'),
    ),
    FieldButton.secondary(label: 'Secondary', onPressed: () {}),
    FieldButton.tertiary(label: 'Tertiary', onPressed: () {}),
    const FieldButton(label: 'Disabled', onPressed: null),
    FieldButton(label: 'Sending', onPressed: () {}, processing: true),
    FieldButton(
      label: 'With icon',
      iconLeft: FieldIcons.upload,
      size: FieldButtonSize.lg,
      onPressed: () {},
    ),
    Row(
      children: [
        for (final v in FieldIconButtonVariant.values)
          FieldIconButton(
            icon: FieldIcons.filter,
            label: 'Filter',
            onPressed: () {},
            variant: v,
          ),
        FieldIconButton(
          icon: FieldIcons.bookmark,
          label: 'Bookmarks',
          badge: 3,
          onPressed: () {},
        ),
      ],
    ),
  ];

  List<Widget> _inputs() => [
    const FieldInput(
      label: 'Capacity',
      required: true,
      suffix: 'kWp',
      placeholder: 'Enter',
    ),
    const FieldInput(
      label: 'Order',
      prefilled: 'Filled for you',
      initialValue: 'SO-123',
    ),
    FieldInput(
      label: 'Serial number',
      error: 'Enter the serial number',
      action: FieldInputAction(
        icon: FieldIcons.scan,
        label: 'Scan',
        onPressed: () {},
      ),
    ),
    const FieldInput(label: 'Notes', maxLines: 3, helper: 'Optional'),
    const FieldSearchBar(placeholder: 'Search', clearLabel: 'Clear'),
    FieldDropdown<String>(
      label: 'District',
      placeholder: 'Select',
      searchPlaceholder: 'Search',
      value: _district,
      options: const [
        FieldOption('blr', 'Bengaluru Rural'),
        FieldOption('mys', 'Mysuru'),
        FieldOption('tum', 'Tumakuru'),
      ],
      onChanged: (v) => setState(() => _district = v),
    ),
  ];

  List<Widget> _selection() => [
    FieldCheckbox(
      value: _check,
      onChanged: (v) => setState(() => _check = v),
      label: 'Last 7 days',
    ),
    for (final r in [1, 2])
      FieldRadio<int>(
        value: r,
        groupValue: _radio,
        onChanged: (v) => setState(() => _radio = v),
        label: r == 1 ? 'Newest first' : 'Oldest first',
      ),
    FieldSwitch(
      value: _switch,
      onChanged: (v) => setState(() => _switch = v),
      label: 'Remember me',
      labelFirst: true,
    ),
  ];

  List<Widget> _chips() => [
    const Wrap(
      spacing: FieldSpace.s2,
      runSpacing: FieldSpace.s2,
      children: [
        FieldChip('Done', tone: FieldChipTone.success),
        FieldChip('Needs 2', tone: FieldChipTone.warning),
        FieldChip('Failed', tone: FieldChipTone.failed),
        FieldChip('3', tone: FieldChipTone.count),
        FieldStepNumberChip(4),
      ],
    ),
    Wrap(
      spacing: FieldSpace.s2,
      children: [
        for (final t in FieldTagTone.values)
          FieldTag(t.name, tone: t, onRemove: () {}, removeLabel: 'Remove'),
      ],
    ),
  ];

  List<Widget> _messages() => [
    for (final t in FieldTone.values)
      FieldToast(title: 'Saved', body: 'Nothing is lost', tone: t),
    const FieldAlert('This cannot be undone.'),
    for (final t in FieldTone.values)
      FieldNotice('Saved on this phone as you type.', tone: t),
    const FieldNotice.hint('Bookmarked work opens with no network.'),
  ];

  List<Widget> _progress() => [
    const FieldProgressBar(value: 4 / 7, caption: 'Completed'),
    const FieldStepper(step: 2, total: 5, caption: 'Step 2 of 5'),
    const FieldSpinner(),
    const FieldEmptyState(
      title: 'No results',
      body: 'Try another search',
      actionLabel: 'Clear search',
    ),
    const FieldResultState(
      kind: FieldResultKind.success,
      title: 'Report sent',
      body: 'Pending approval',
    ),
    const FieldResultState(
      kind: FieldResultKind.progress,
      title: 'Sending',
      progress: 0.4,
    ),
    const FieldStatusSteps(
      steps: [
        FieldStatusStep(title: 'Details', state: FieldStepState.done),
        FieldStatusStep(
          title: 'Photos',
          state: FieldStepState.current,
          detail: 'Photo 9 of 17',
        ),
        FieldStatusStep(title: 'Approval', state: FieldStepState.pending),
        FieldStatusStep(
          title: 'Done',
          state: FieldStepState.waiting,
          detail: 'Waiting',
        ),
      ],
    ),
  ];

  List<Widget> _cards() => [
    FieldTabs<int>(
      value: _listTab,
      onChanged: (v) => setState(() => _listTab = v),
      items: const [
        FieldTabItem(value: 0, label: 'Assigned', count: 4),
        FieldTabItem(value: 1, label: 'Bookmarked'),
        FieldTabItem(value: 2, label: 'Rejected'),
      ],
    ),
    FieldCard(
      onTap: () {},
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          FieldCardTitle('PHC Hosakote', subtitle: 'Bengaluru Rural'),
          FieldKeyValues([('Order', 'SO-123'), ('Capacity', '5 kWp')]),
        ],
      ),
    ),
    const FieldCard(variant: FieldCardVariant.done, child: Text('Done card')),
    const FieldSectionCard(
      icon: FieldIcons.battery,
      title: 'Battery details',
      collapsible: true,
      description: 'Make and serial',
      child: FieldInput(label: 'Serial'),
    ),
  ];

  List<Widget> _pickers(BuildContext context) => [
    FieldPickerField(
      label: 'Date',
      valueText: _date == null ? null : fieldDateText(_date!),
      placeholder: 'dd-mm-yyyy',
      onTap: () async {
        final d = await showFieldDatePicker(
          context,
          initial: _date ?? DateTime.now(),
          firstDate: DateTime(2020),
          lastDate: DateTime(2030, 12, 31),
          title: 'Select date',
          cancelLabel: 'Cancel',
          selectLabel: 'Select',
        );
        if (d != null) setState(() => _date = d);
      },
    ),
    FieldPickerField(
      label: 'Time',
      valueText: _time == null ? null : fieldTimeText(_time!),
      placeholder: 'Select',
      icon: FieldIcons.clock,
      onTap: () async {
        final t = await showFieldTimePicker(
          context,
          initial: _time ?? const TimeOfDay(hour: 9, minute: 0),
          title: 'Select time',
          cancelLabel: 'Cancel',
          selectLabel: 'Select',
          amLabel: 'AM',
          pmLabel: 'PM',
        );
        if (t != null) setState(() => _time = t);
      },
    ),
  ];

  List<Widget> _overlays(BuildContext context) => [
    FieldButton.secondary(
      label: 'Open modal',
      onPressed:
          () => showFieldModal<void>(
            context,
            builder:
                (_) => const FieldModal(
                  title: 'Report sent',
                  icon: FieldModalIcon.success,
                  body: 'It is waiting for approval.',
                ),
          ),
    ),
    FieldButton.secondary(
      label: 'Open bottom sheet',
      onPressed:
          () => showFieldBottomSheet<void>(
            context,
            builder:
                (_) => const FieldBottomSheet(
                  title: 'Filter',
                  child: Text('Sheet content'),
                ),
          ),
    ),
    FieldButton.secondary(
      label: 'Open side menu',
      onPressed:
          () => showFieldSideNav(
            context,
            builder:
                (_) => FieldSideNav(
                  userName: 'Field user',
                  logoutLabel: 'Log out',
                  onLogout: () {},
                  items: [
                    FieldSideNavItem(
                      icon: FieldIcons.home,
                      label: 'Home',
                      current: true,
                      onTap: () {},
                    ),
                    FieldSideNavItem(
                      icon: FieldIcons.help,
                      label: 'Help',
                      onTap: () {},
                    ),
                  ],
                ),
          ),
    ),
  ];

  List<Widget> _skeleton() => [
    FieldSwitch(
      value: _loading,
      onChanged: (v) => setState(() => _loading = v),
      label: 'Loading',
      labelFirst: true,
    ),
    FieldSkeleton(
      loading: _loading,
      child: const FieldCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            FieldCardTitle('PHC Hosakote', subtitle: 'Bengaluru Rural'),
            FieldKeyValues([('Order', 'SO-123'), ('Capacity', '5 kWp')]),
          ],
        ),
      ),
    ),
  ];

  List<Widget> _icons() => [
    const Wrap(
      spacing: FieldSpace.s4,
      runSpacing: FieldSpace.s4,
      children: [
        FieldIcon(FieldIcons.home),
        FieldIcon(FieldIcons.wrench),
        FieldIcon(FieldIcons.cogs),
        FieldIcon(FieldIcons.camera),
        FieldIcon(FieldIcons.scan),
        FieldIcon(FieldIcons.mapPin),
        FieldIcon(FieldIcons.stApproved),
        FieldIcon(FieldIcons.stRejected),
        FieldIcon(FieldIcons.stPending),
        FieldIcon.lucide(LucideIcons.wifiOff),
      ],
    ),
  ];
}
