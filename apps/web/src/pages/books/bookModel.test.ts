import { describe, expect, it } from 'vitest';
import {
  COVER_OPTIONS,
  LAYOUT_OPTIONS,
  bookSpineMm,
  formBookPages,
  newBook,
  resolvedCover,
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
});
