import 'package:family_tree/features/books/book_models.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test(
    'new book has authored sections and survives JSON storage roundtrip',
    () {
      final book =
          BookProject.create(
            familyId: 'f1',
            familyName: '清河张氏',
            surname: '张',
          ).copyWith(
            sections: const [
              BookSection(id: 'preface', title: '谱序', body: '木有本，水有源。'),
              BookSection(id: 'origin', title: '世系源流', body: '自清河迁居于此。'),
            ],
          );

      final decoded = decodeBooks(encodeBooks([book]));
      expect(decoded, hasLength(1));
      expect(decoded.single.id, book.id);
      expect(decoded.single.title, '清河张氏谱书');
      expect(decoded.single.sections, hasLength(2));
      expect(decoded.single.sections.first.title, '谱序');
      expect(decoded.single.sections.last.body, '自清河迁居于此。');
      expect(decoded.single.writingDirection, 'ltr');
    },
  );

  test('book preview paginates long chapters and keeps blank even pages', () {
    final book =
        BookProject.create(
          familyId: 'f1',
          familyName: '张氏',
          surname: '张',
        ).copyWith(
          sections: [
            BookSection(
              id: 'origin',
              title: '世系源流',
              body: List.filled(80, '清河张氏世代耕读传家。').join(),
            ),
          ],
        );

    final pages = buildBookPages(book);
    expect(
      pages.where((page) => page.kind == BookPageKind.writing).length,
      greaterThan(1),
    );
    expect(
      pages.where((page) => page.kind == BookPageKind.cover),
      hasLength(1),
    );
    expect(
      pages.where((page) => page.kind == BookPageKind.title),
      hasLength(1),
    );
    expect((pages.length - 1).isEven, isTrue);
    expect(writingCharacterCount('张 氏\n谱\f书'), 4);
    expect(decodeBooks('not-json'), isEmpty);
  });
}
