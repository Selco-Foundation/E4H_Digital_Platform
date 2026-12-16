import 'package:flutter_test/flutter_test.dart';
import '../../lib/repositories/cache_fallback.dart';
import '../../lib/utils/debouncer.dart';

void main() {
  group('matchesFacilityName', () {
    const name = 'P.H.C. Kolar North';

    test('empty or blank query matches everything', () {
      expect(matchesFacilityName(name, null), isTrue);
      expect(matchesFacilityName(name, ''), isTrue);
      expect(matchesFacilityName(name, '   '), isTrue);
      expect(matchesFacilityName(null, ''), isTrue);
    });

    test('matches part of a word, ignoring case', () {
      expect(matchesFacilityName(name, 'kol'), isTrue);
      expect(matchesFacilityName(name, 'NORTH'), isTrue);
      expect(matchesFacilityName(name, 'orth'), isTrue);
    });

    test('words can be in any order', () {
      expect(matchesFacilityName(name, 'north kolar'), isTrue);
      expect(matchesFacilityName(name, 'kol phc'), isTrue);
    });

    test('ignores punctuation and extra spaces', () {
      expect(matchesFacilityName(name, 'phc'), isTrue);
      expect(matchesFacilityName(name, '  kolar   north '), isTrue);
      expect(matchesFacilityName(name, 'phc-kolar'), isTrue);
      expect(matchesFacilityName('PHC Kolar', 'p.h.c.'), isTrue);
    });

    test('every word must be present', () {
      expect(matchesFacilityName(name, 'kolar south'), isFalse);
      expect(matchesFacilityName(name, 'mysore'), isFalse);
      expect(matchesFacilityName(null, 'kolar'), isFalse);
    });

    test('works for non-Latin names', () {
      expect(matchesFacilityName('ಕೋಲಾರ ಆರೋಗ್ಯ ಕೇಂದ್ರ', 'ಕೇಂದ್ರ ಕೋಲಾ'), isTrue);
      expect(matchesFacilityName('कोलार स्वास्थ्य केंद्र', 'स्वास्थ्य'), isTrue);
    });
  });

  group('Debouncer', () {
    test('runs only the last action after the delay', () async {
      final debouncer = Debouncer(duration: const Duration(milliseconds: 20));
      final calls = <int>[];
      debouncer.run(() => calls.add(1));
      debouncer.run(() => calls.add(2));
      expect(debouncer.isPending, isTrue);
      expect(calls, isEmpty);
      await Future<void>.delayed(const Duration(milliseconds: 60));
      expect(calls, [2]);
      expect(debouncer.isPending, isFalse);
    });

    test('cancel drops the pending action', () async {
      final debouncer = Debouncer(duration: const Duration(milliseconds: 20));
      var called = false;
      debouncer.run(() => called = true);
      debouncer.cancel();
      await Future<void>.delayed(const Duration(milliseconds: 60));
      expect(called, isFalse);
    });
  });
}
