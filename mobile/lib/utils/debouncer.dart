import 'dart:async';

/// Delay shared by every search box before it fetches.
const searchDebounceDuration = Duration(milliseconds: 300);

/// Runs only the last action given within [duration]. Call [cancel] from the
/// owning widget's `dispose`.
class Debouncer {
  Debouncer({this.duration = searchDebounceDuration});

  final Duration duration;
  Timer? _timer;

  bool get isPending => _timer?.isActive ?? false;

  void run(void Function() action) {
    _timer?.cancel();
    _timer = Timer(duration, action);
  }

  void cancel() => _timer?.cancel();
}
