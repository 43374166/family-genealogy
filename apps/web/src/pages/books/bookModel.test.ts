import { describe, expect, it } from 'vitest';
import {
  BOOK_PAGE_BREAK,
  COVER_OPTIONS,
  LAYOUT_OPTIONS,
  WRITING_DESK_PAGE_CAPACITY,
  bookSpineMm,
  formBookPages,
  joinWritingPages,
  newBook,
  resolvedCover,
  splitBookWriting,
  writingCharacterCount,
  writingPages,
} from './bookModel';

describe('book model', () => {
  it('ships six covers, three layouts and spine sizing', () => {
    expect(COVER_OPTIONS).toHaveLength(6);
    expect(LAYOUT_OPTIONS).toHaveLength(3);
    expect(bookSpineMm(16)).toBeGreaterThanOrEqual(3);
  });

  it('only includes cover, optional title and self-written pages', () => {
    const book = newBook('family-1', '凌氏家族', '凌');
    const pages = formBookPages(book);
    expect(pages[0].kind).toBe('cover');
    expect(pages.some((page) => page.kind === 'title')).toBe(true);
    expect(pages.some((page) => (page.kind as string) === 'people')).toBe(false);
    expect(pages.some((page) => (page.kind as string) === 'lineage')).toBe(false);
    expect(pages.some((page) => (page.kind as string) === 'chapter')).toBe(false);
    expect(pages.some((page) => (page.kind as string) === 'colophon')).toBe(false);
  });

  it('pads the inner block to an even page count for binding', () => {
    const book = newBook('family-1', '凌氏家族', '凌');
    const pages = formBookPages(book);
    expect((pages.length - 1) % 2).toBe(0);
    book.design.page.titlePage = false;
    const blankOnly = formBookPages(book);
    expect((blankOnly.length - 1) % 2).toBe(0);
    expect(blankOnly.filter((page) => page.kind === 'blank').length).toBeGreaterThanOrEqual(2);
  });

  it('turns self-written sections into vertical writing pages', () => {
    const book = newBook('family-1', '凌氏家族', '凌');
    book.writing[0].body = '甲'.repeat(500);
    const pages = formBookPages(book);
    const writing = pages.filter((page) => page.kind === 'writing');
    expect(writing).toHaveLength(2);
    expect(writing[0].pageNo).toBe(1);
    expect(writing[1].sectionTitle).toContain('续');
    expect((pages.length - 1) % 2).toBe(0);
  });

  it('applies custom cover colors without changing the template', () => {
    const book = newBook('family-1', '凌氏家族', '凌');
    book.design.coverPalette = {
      background: '#112233',
      accent: '#abcdef',
      ink: '#ffffff',
      pattern: 'cloth',
    };
    const cover = resolvedCover(book);
    expect(cover.background).toBe('#112233');
    expect(cover.pattern).toBe('cloth');
    expect(cover.name).toBe(COVER_OPTIONS[0].name);
  });

  it('keeps manually created pages, including empty ones, on the writing desk', () => {
    const body = joinWritingPages(['第一页', '', '第三页']);
    const pages = writingPages(body);
    expect(pages).toEqual(['第一页', '', '第三页']);
    expect(body).toContain(BOOK_PAGE_BREAK);
  });

  it('still paginates legacy bodies and long explicit pages for print', () => {
    const legacy = '甲'.repeat(500);
    expect(writingPages(legacy)).toHaveLength(2);
    expect(writingPages('')).toEqual(['']);

    const book = newBook('family-1', '凌氏家族', '凌');
    book.writing[0].body = joinWritingPages(['序', '甲'.repeat(500)]);
    const writing = formBookPages(book).filter((page) => page.kind === 'writing');
    expect(writing).toHaveLength(3);
    expect(writing[0].body).toBe('序');
    expect(writing[1].pageNo).toBe(2);
  });

  it('counts visible characters without page-break controls or whitespace', () => {
    expect(writingCharacterCount(`甲 乙\n${BOOK_PAGE_BREAK}丙`)).toBe(3);
  });

  it('supports a custom soft page size for the 3D writing desk', () => {
    expect(splitBookWriting('甲'.repeat(650), WRITING_DESK_PAGE_CAPACITY)).toHaveLength(3);
  });
});
