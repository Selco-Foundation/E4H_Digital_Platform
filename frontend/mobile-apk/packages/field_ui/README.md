# field_ui

Pure UI package for the new field app design. No bloc, API, i18n keys or app
names: screens take plain data, callbacks and already-translated strings.

## Catalogue (read this instead of the source)

Foundation: `FieldColors`, `FieldText`, `FieldSpace`, `FieldRadius`, `FieldSize`,
`FieldShadows`, `FieldIcons` + `FieldIcon(name)`, `FieldBrand`/`FieldBrandScope`,
`buildFieldTheme()`.

| Widget | Key params |
| --- | --- |
| `FieldPressable` | `onTap` (null = disabled), `builder(ctx, pressed)`, `semanticLabel`, `selected` |
| `FieldButton` / `.secondary` / `.tertiary` | `label`, `onPressed` (null = disabled), `size` sm/md/lg (default sm), `processing`, `iconLeft`, `iconRight`, `fullWidth` |
| `FieldIconButton` | `icon`, `label` (required), `onPressed`, `variant` primary/secondary/tertiary/round, `size` sm/md/lg, `active`, `color`, `processing`, `compactHitArea` |
| `FieldLabel`, `FieldHelperText` | label with required `*`; helper/error line |
| `FieldInput` | `label`, `controller`/`initialValue`, `onChanged`, `placeholder`, `required`, `helper`, `error`, `suffix`, `enabled`, `prefilled` ("Filled for you"), `endIcon`+`onEndIcon`+`endIconLabel`, `action: FieldInputAction`, `onTap` (picker fields), `maxLines`, `keyboardType`, `inputFormatters` |
| `FieldCodeInput` | 4 code boxes (OTP, completion code): `onChanged`, `onCompleted`, `length`, `label`, `error`, `controller`, `autofocus`; paste and SMS autofill work |
| `FieldSearchBar` | `controller`, `onChanged`, `placeholder`, `semanticLabel`, `clearLabel`, `enabled` |
| `FieldDropdown<T>` | `options: [FieldOption(value, label)]`, `value`, `onChanged` (null = disabled), `placeholder`, `label`, `searchPlaceholder` (shows search row), `noMatchText`, `error` |
| `FieldCheckbox` | `value` (null = indeterminate), `onChanged`, `label`, `dense` |
| `FieldRadio<T>` | `value`, `groupValue`, `onChanged`, `label` |
| `FieldSwitch` | `value`, `onChanged`, `label`, `labelFirst` |
| `FieldChip` | text, `tone` success/warning/failed/neutral/count, `icon` |
| `FieldStepNumberChip` | number on a warning disc |
| `FieldTag` | text, `tone` success/error/warning/disabled, `onRemove`, `removeLabel` |
| `FieldToast` / `showFieldToast(ctx, title:, body:, tone:)` | `FieldTone` info/success/warning/error |
| `FieldAlert` | consequence warning text |
| `FieldNotice` / `FieldNotice.hint` | info box (or tone) / plain hint line |
| `FieldHelpCard` / `FieldContactButton` / `FieldAccordion` | Help Section card (round icon, title, grey line, children) / tinted "label + blue value" button / FAQ rows `items: [(question, answer)]`, one open at a time |
| `FieldPolicyDocument` | Privacy Policy / Terms of Use card: `sections: [FieldPolicySection(heading, lines)]`, numbered "1. Heading", lines are `FieldPolicyLine(text, kind: paragraph / bullet / step, bold, children)` with sub-points indented; optional grey `updated` line |
| `FieldModal` / `showFieldModal(ctx, builder:)` | `title`, `icon` success/warning/error, `meta`, `body`, `actions`, `compact` (default true) |
| `FieldLoadingModal` | blocking "please wait" box: spinner + `text` (show with `showFieldModal(dismissible: false)` or a dialog route) |
| `FieldBottomSheet` / `showFieldBottomSheet(ctx, builder:)` | `title`, `headerActionLabel`+`onHeaderAction`, `child`, `actions` (equal width) |
| `FieldSpinner` | `size`, `color` |
| `FieldProgressBar` | `value` 0..1, `caption`, `onDark` |
| `FieldStepper` | `step`, `total`, `caption`, `onDark` |
| `FieldEmptyState` | `title`, `body`, `icon`, `actionLabel`+`onAction` |
| `FieldResultState` | `kind` success/error/progress, `title`, `body`, `progress` |
| `FieldStatusSteps` | `steps: [FieldStatusStep(title, state done/current/pending/waiting, detail)]` |
| `FieldAppHeader` | `onMenu` or `onBack` (+labels), `languages: [FieldLanguage(code, nativeName, englishName)]`, `currentLanguage`, `onLanguageChanged`, `title`, `bottom` (header tabs), `trailing`. Logo from `FieldBrandScope`; paints under the status bar |
| `FieldLanguageMenu` / `showFieldLanguageMenu(anchorCtx, languages:, selected:)` | returns the code |
| `FieldBottomNav<T>` | `items: [FieldNavItem(value, label, icon)]`, `value`, `onChanged`, `showLabels`; 2 items share the width |
| `FieldSideNav` / `showFieldSideNav(ctx, builder:)` | `items: [FieldSideNavItem(icon, label, onTap, current)]`, `userName`, `avatar`, `onLogout`, `logoutLabel` |
| `FieldPageTitle` | title, `onBack` (null hides), `backLabel`, `trailing` |
| `FieldSectionHeading` | title, `actionLabel`, `onAction` |
| `FieldTabs<T>` | `items: [FieldTabItem(value, label, count)]`, `value`, `onChanged`, `variant` primary/secondary/header, `expand` |
| `FieldCard` | `child`, `variant` normal/accent/done, `onTap`, `padding` |
| `FieldCardTitle`, `FieldKeyValues([(k, v)])` | card text helpers |
| `FieldSectionCard` | `icon` (null = none), `title`, `description`, `child`, `collapsible`, `initiallyOpen`, `trailing`, `divider` |
| `FieldPickerField` | `valueText`, `placeholder`, `onTap`, `icon` (calendar/clock), `label`, `required`, `error` |
| `FieldCalendar` / `showFieldDatePicker(ctx, initial:, firstDate:, lastDate:, title:, cancelLabel:, selectLabel:)` | month + year view; names from MaterialLocalizations |
| `FieldTimeWheel` / `showFieldTimePicker(ctx, initial:, title:, cancelLabel:, selectLabel:, amLabel:, pmLabel:)` | 5-minute steps |
| `fieldDateText(d)`, `fieldTimeText(t)` | "dd-mm-yyyy", "11:30 AM" |
| `FieldDueCard` | `label`, `icon`, `count` (null = dash), `onTap`, `full`; only on the blue band |
| `FieldStatusCard` | `label`, `icon`, `count`, `tone` primary/success/warning/error, `onTap` |
| `FieldResumeCard` | `title`, `subtitle`, `step`, `total`, `stepCaption`, `continueLabel`, `onContinue` |
| `FieldPageScaffold` | `header`, `body`, `footer`, `bottomNav`, `scrollable`, `padding`, `onRefresh` |
| `FieldSplashScreen` | `onFinished`, `poweredByLabel`, `duration`; logo from `FieldBrand.splashLogo` |
| `FieldLoginScreen` | `strings: FieldLoginStrings`, `onSubmit(userId, password)`, `loading`, `serverError`, `onEdited`, `initialUserId`, `canSubmit`, `consent`, `onHelp`, `onForgotPassword`, languages |
| `FieldHomeScreen` | `header`, `title`, `dueCards`, `resume`, `tabs`, `attentionTitle`, `viewAllLabel`, `onViewAll`, `statusCards`, `notice`, `bottomNav`, `onRefresh` |
| `FieldInstallationCard` | `title`, `place`, `statusLabel`+`statusTone`, `expanded`+`onToggle` (+labels), `bookmarked`, `bookmarkBusy`, `onBookmark` (+labels), `details [(k, v)]`, `progress`+`progressCaption`, `alert`, `actions` |
| `showFieldSortSheet<T>(ctx, title:, options:, current:, cancelLabel:, applyLabel:)` | radio list; returns the new value (Apply only when changed) |
| `showFieldFilterSheet(ctx, categories: [FieldFilterCategory(key, label, options)], selected:, strings: FieldFilterStrings)` | category list + searchable checkboxes; returns `Map<key, Set<value>>` |
| `FieldTabbedListScreen<T>` | `header`, `title`, `onBack`, `search`, `tools`, `tabs`, `value`, `onTabChanged`, `paneBuilder(ctx, tab)`, `bottomNav`; swipeable panes kept alive |
| `FieldReportHubScreen` | `header`, `title`, `onBack`, `name`, `subtitle`, `notice` (blue saved line) or `banner`, `progressCaption`, `steps: List<FieldReportStep(title, subtitle, state: FieldReportStepState, stateLabel, onTap)>`, `loading`, `onLockedTap`, `footer`, `bottomNav`, `onRefresh`; progress = done steps / all steps |
| `FieldCountStepper` | `label`, `value`, `onChanged`, `min`, `max`, `required`, `decreaseLabel`, `increaseLabel` |
| `FieldPhotoField` | `label`, `photos: List<FieldPhotoItem(image, name)>` or `FieldPhotoItem.file(name, icon)` for videos, `onAdd`, `onRemove(index)`, `addText`, `addLabel`, `removeLabel`, `doneText`, `required`, `max`, `error`, `busy`, `onOpen(index)` + `openLabel` (tap a box) |
| `showFieldPhotoSourceSheet` | `title`, `cameraText`, `cameraHint`, `galleryText`, `galleryHint`, optional `fileText` / `fileHint` (third option); returns `FieldPhotoSource.camera` / `.gallery` / `.file` or null |
| `FieldScanScreen` | `strings: FieldScanStrings(title, close, hint, found, searching, codeLabel, scanAgain, use, manual)`, `onManual`, `preview` (camera widget from the app), `foundCode`, `message` (shown instead of the camera), `onClose`, `onScanAgain`, `onUse(code)` |
| `FieldViewerScreen` | `title`, `closeLabel`, `onClose`, `caption` ("Page 2 of 5"), `child` (image or PDF view from the app), `message` (shown instead), `loading` |
| `FieldOutcomeView` | `top` (ring or result icon), `title`, `message`, `detail`, `content`, `actions`: the Sending / Sent / Not sent layout |
| `FieldProgressRing` / `FieldResultIcon` | `value`, `label` / `success` |
| `FieldTimeline` | `items`: `FieldTimelineItem(title, subtitle, state)`, state done / now / waiting / pending |
| `FieldInstallationInfo` | `name`, `place`, `details` (label/value rows) |
| `FieldStatusNote` | `title`, `body`, `hint`, `tone` (error = rejected, success = all fixes done) |
| `FieldReviewerNote` | `text`, `label` ("Reviewer:"): red note under a flagged field or card |
| `FieldPhotoTiles` | Photos step grid: `photos` (`ImageProvider?`, null = placeholder), `slots` (+ tiles), `onAdd(tile)`, `onRemove`, `onReplace`, `onOpen`, labels, `busyTile`, `flagged`, `readOnly` (view only: no + tiles, no remove / replace) |
| `FieldFileList` | View-only file rows: `files` (`FieldPhotoItem`), `onOpen(i)` |
| `FieldButton(onDark: true)` | secondary with white outline and text, for camera screens |
| `FieldListPane` | `items`, `empty`, `countText`, `trailing`, `loading`, `loadingMore`, `hasMore`, `onLoadMore`, `onRefresh`, `notice` |

`FieldBrand` also takes `splashLogo`, `loginLogo`, `loginHero`. `FieldAppHeader(elevated: false)` when a blue band follows; `FieldModal(iconName:)` swaps the glyph. `FieldIconButton(badge: n)` shows a count bubble.

Tests: `test/components_smoke_test.dart` (P2) `test/navigation_layout_test.dart` (P3) `test/screens_test.dart` (P4) and `test/list_test.dart` (P5) render every component; add new ones there.
