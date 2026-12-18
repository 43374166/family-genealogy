import { describe, expect, it } from 'vitest';
import { newBook } from './bookModel';
import {
  applyCoverDesign,
  applyLayoutDesign,
  applyPageDesign,
  createCoverDesign,
  createLayoutDesign,
  createPageDesign,
  previewBookForCover,
  seedDesignLibrary,
} from './bookDesigns';

describe('book design library', () => {
  it('seeds reusable cover, layout and page designs independent of books', () => {
    const library = seedDesignLibrary('family-1', '凌氏家族', '凌');
    expect(library.covers).toHaveLength(6);
    expect(library.layouts).toHaveLength(3);
    expect(library.pages).toHaveLength(4);
    expect(library.covers[0].sampleTitle).toContain('凌氏家族');
    expect(library.pages[0].style.border).toBe('double');
  });

  it('applies selected designs to a new book as snapshots', () => {
    const library = seedDesignLibrary('family-1', '凌氏家族', '凌');
    const cover = {
      ...library.covers[1]!,
      palette: { background: '#112233', accent: '#abcdef' },
      artwork: { dataUrl: 'data:image/png;base64,abc', includeText: true, fit: 'cover' as const },
    };
    const layout = createLayoutDesign('family-1', {
      name: '宽松排版',
      style: { fontScale: 1.2, lineHeight: 2.2, margin: 55 },
    });
    const page = createPageDesign('family-1', {
      name: '云纹页',
      style: { ...library.pages[0]!.style, border: 'corner', pattern: 'cloud' },
    });
    let book = newBook('family-1', '凌氏家族', '凌');
    book = applyCoverDesign(book, cover);
    book = applyLayoutDesign(book, layout);
    book = applyPageDesign(book, page);

    expect(book.coverDesignId).toBe(cover.id);
    expect(book.coverId).toBe(cover.coverId);
    expect(book.design.coverPalette.background).toBe('#112233');
    expect(book.design.coverArtwork?.includeText).toBe(true);
    expect(book.layoutDesignId).toBe(layout.id);
    expect(book.design.layout).toMatchObject({ fontScale: 1.2, lineHeight: 2.2, margin: 55 });
    expect(book.pageDesignId).toBe(page.id);
    expect(book.design.page).toMatchObject({ border: 'corner', pattern: 'cloud' });
  });

  it('keeps a cover design sample title for its own preview/export', () => {
    const design = createCoverDesign('family-1', '凌氏家族', '凌', {
      name: '测试封面',
      sampleTitle: '预览书名',
      sampleHall: '预览堂号',
    });
    const project = previewBookForCover(design, '凌氏家族', '凌');
    expect(project.title).toBe('预览书名');
    expect(project.hallName).toBe('预览堂号');
    expect(project.coverDesignId).toBe(design.id);
  });
});
