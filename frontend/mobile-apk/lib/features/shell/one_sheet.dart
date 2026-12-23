import 'package:flutter/widgets.dart';

/// Lets a page open one sort / filter sheet at a time. A second tap while one
/// is opening (the filter fetches its choices first) or open does nothing;
/// otherwise every tap opened another sheet on top.
mixin OneSheetAtATime<T extends StatefulWidget> on State<T> {
  bool _sheetOpen = false;

  Future<void> oneSheet(Future<void> Function() open) async {
    if (_sheetOpen) return;
    _sheetOpen = true;
    try {
      await open();
    } finally {
      _sheetOpen = false;
    }
  }
}
