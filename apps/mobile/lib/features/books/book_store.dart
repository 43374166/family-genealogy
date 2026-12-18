import 'package:shared_preferences/shared_preferences.dart';

import 'book_models.dart';

class BookStore {
  const BookStore();

  static String keyFor(String familyId) => 'family-tree-books:v1:$familyId';

  Future<List<BookProject>> load(String familyId) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(keyFor(familyId));
      if (raw == null || raw.isEmpty) return const [];
      return decodeBooks(raw);
    } catch (_) {
      return const [];
    }
  }

  Future<bool> save(String familyId, List<BookProject> books) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.setString(keyFor(familyId), encodeBooks(books));
    } catch (_) {
      return false;
    }
  }
}
