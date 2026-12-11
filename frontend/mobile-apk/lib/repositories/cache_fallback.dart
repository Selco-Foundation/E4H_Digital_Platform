import 'package:dio/dio.dart';

bool isAuthenticationFailure(Object error) =>
    error is DioException &&
    (error.response?.statusCode == 401 ||
        error.response?.statusCode == 403 ||
        error.message == 'SESSION_EXPIRED');

// Anything that isn't a letter, combining mark (Indic vowel signs) or digit.
final _searchSeparators = RegExp(r'[^\p{L}\p{M}\p{N}]+', unicode: true);

List<String> _searchWords(String text) => text
    .toLowerCase()
    .split(_searchSeparators)
    .where((word) => word.isNotEmpty)
    .toList();

/// Partial, order-independent facility name match used by every on-device
/// search: each word of [query] must appear somewhere in [name], ignoring
/// case, punctuation and extra spaces. "kol phc" and "PHC-Kol" both match
/// "P.H.C. Kolar". An empty query matches everything.
bool matchesFacilityName(String? name, String? query) {
  final words = _searchWords(query ?? '');
  if (words.isEmpty) return true;
  final nameWords = _searchWords(name ?? '');
  final spaced = nameWords.join(' ');
  final compact = nameWords.join();
  return words
      .every((word) => spaced.contains(word) || compact.contains(word));
}
