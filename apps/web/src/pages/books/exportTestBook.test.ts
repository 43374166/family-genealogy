import { describe, expect, it } from 'vitest';

import { formBookPages, writingCharacterCount } from './bookModel';
import {
  buildExportTestBook,
  EXPORT_TEST_BOOK_ID,
} from './exportTestBook';

describe('export test book', () => {
  it('contains enough varied content to exercise multi-page export', () => {
    const book = buildExportTestBook('family-test', '凌氏家族', '凌');
    const characters = book.writing.reduce(
      (total, section) => total + writingCharacterCount(section.body),
      0,
    );
    const pages = formBookPages(book);

    expect(book.id).toBe(EXPORT_TEST_BOOK_ID);
    expect(book.writing.length).toBeGreaterThanOrEqual(8);
    expect(characters).toBeGreaterThan(5000);
    expect(pages.length - 1).toBeGreaterThanOrEqual(14);
    expect((pages.length - 1) % 2).toBe(0);
    expect(book.writing.some((section) => section.body.includes('\f'))).toBe(true);
  });
});
