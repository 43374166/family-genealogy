

export type CoverId =
  | 'ivory'
  | 'indigo'
  | 'jade'
  | 'cinnabar'
  | 'minimal'
  | 'thread';
export type BookLayoutId = 'classic' | 'modern' | 'lineage';

export interface CoverOption {
  id: CoverId;
  name: string;
  description: string;
  background: string;
  backgroundDark: string;
  accent: string;
  ink: string;
}

export const COVER_OPTIONS: CoverOption[] = [
  {
    id: 'ivory',
    name: '宣纸朱印',
    description: '米白宣纸、朱砂印章，最传统的家谱气质',
    background: '#f1ead8',
    backgroundDark: '#e5dbc3',
    accent: '#9d3e32',
    ink: '#3b342a',
  },
  {
    id: 'indigo',
    name: '靛蓝缃帙',
    description: '深靛布面、描金细线，庄重而克制',
    background: '#263b4e',
    backgroundDark: '#1d2d3c',
    accent: '#d5be8a',
    ink: '#f3ead5',
  },
  {
    id: 'jade',
    name: '松烟墨绿',
    description: '松烟墨绿、米色扉页，安静耐看',
    background: '#30473e',
    backgroundDark: '#24372f',
    accent: '#d8cba7',
    ink: '#f2ead8',
  },
  {
    id: 'cinnabar',
    name: '朱砂绢本',
    description: '朱砂绢面、泥金书名，适合总谱与庆典',
    background: '#853c33',
    backgroundDark: '#6d2f28',
    accent: '#e7ca91',
    ink: '#f8edda',
  },
  {
    id: 'minimal',
    name: '素白极简',
    description: '米白纸面、细黑线，现代排版与摄影都适合',
    background: '#f6f3ea',
    backgroundDark: '#e9e3d4',
    accent: '#3c423e',
    ink: '#2d332f',
  },
  {
    id: 'thread',
    name: '青布线装',
    description: '青灰布面、米色书签，传统线装书的安静气质',
    background: '#394b4c',
    backgroundDark: '#293a3b',
    accent: '#d7c59c',
    ink: '#f3ead7',
  },
];

export interface BookLayoutOption {
  id: BookLayoutId;
  name: string;
  description: string;
}

export const LAYOUT_OPTIONS: BookLayoutOption[] = [
  {
    id: 'classic',
    name: '传统世系',
    description: '竖排标题、朱线分隔，保留传统谱书版式',
  },
  {
    id: 'modern',
    name: '现代图文',
    description: '清晰网格、适度留白，适合照片与生平',
  },
  {
    id: 'lineage',
    name: '谱表编排',
    description: '以世次和支系为表，字号克制、信息密度高',
  },
];

export interface BookWritingSection {
  id: string;
  title: string;
  body: string;
}

/**
 * A page break inside a writing section body. It is deliberately a control
 * character: it survives JSON/localStorage round-trips but is never rendered,
 * so the 3D writing desk can keep manually created pages (including blank
 * ones) while print pagination still splits overflow by length.
 */
export const BOOK_PAGE_BREAK = '\f';

/**
 * Soft capacity of a page on the larger 3D writing desk. Print pagination can
 * still fit more content per page because the print type is smaller.
 */
export const WRITING_DESK_PAGE_CAPACITY = 300;

export type CoverPattern = 'none' | 'paper' | 'cloth' | 'silk' | 'grid' | 'stitch';
export type PageBorderStyle = 'none' | 'single' | 'double' | 'corner';
export type PagePatternStyle = 'none' | 'paper' | 'cloud' | 'bamboo';

export interface BookCoverPalette {
  background?: string;
  accent?: string;
  ink?: string;
  pattern?: CoverPattern;
}

/** A designed cover PNG used by a reusable cover design. */
export interface CoverArtwork {
  dataUrl: string;
  /** true when the PNG already contains the title/hall text. */
  includeText: boolean;
  fit: 'cover' | 'contain';
  opacity?: number;
}

export interface BookLayoutStyle {
  fontScale: number;
  lineHeight: number;
  margin: number;
}

export interface BookPageStyle {
  header: boolean;
  footer: boolean;
  pageNumber: boolean;
  columnRules: boolean;
  titlePage: boolean;
  border: PageBorderStyle;
  pattern: PagePatternStyle;
}

export interface BookDesign {
  coverPalette: BookCoverPalette;
  layout: BookLayoutStyle;
  page: BookPageStyle;
  coverArtwork?: CoverArtwork;
}

export const DEFAULT_BOOK_DESIGN: BookDesign = {
  coverPalette: {},
  layout: { fontScale: 1, lineHeight: 1.9, margin: 42 },
  page: {
    header: true,
    footer: true,
    pageNumber: true,
    columnRules: true,
    titlePage: true,
    border: 'none',
    pattern: 'none',
  },
};

export interface BookProject {
  id: string;
  familyId: string;
  title: string;
  subtitle: string;
  hallName: string;
  compiler: string;
  preface: string;
  coverId: CoverId;
  layoutId: BookLayoutId;
  writingDirection: 'ltr' | 'rtl';
  writing: BookWritingSection[];
  design: BookDesign;
  /** References to the reusable design library, when the book was created from it. */
  coverDesignId?: string;
  layoutDesignId?: string;
  pageDesignId?: string;
  createdAt: string;
  updatedAt: string;
  builtAt?: string;
}

export type BookPageKind = 'cover' | 'blank' | 'title' | 'writing';

export interface BookPage {
  id: string;
  kind: BookPageKind;
  pageNo?: number;
  sectionTitle?: string;
  body?: string;
}

export function coverOption(id: CoverId): CoverOption {
  return COVER_OPTIONS.find((option) => option.id === id) ?? COVER_OPTIONS[0];
}

const COVER_PATTERNS: Record<CoverId, CoverPattern> = {
  ivory: 'paper',
  indigo: 'cloth',
  jade: 'silk',
  cinnabar: 'silk',
  minimal: 'grid',
  thread: 'stitch',
};

export function resolvedCover(project: BookProject): CoverOption & { pattern: CoverPattern } {
  const base = coverOption(project.coverId);
  const palette = project.design?.coverPalette ?? {};
  return {
    ...base,
    background: palette.background || base.background,
    backgroundDark: palette.background || base.backgroundDark,
    accent: palette.accent || base.accent,
    ink: palette.ink || base.ink,
    pattern: palette.pattern ?? COVER_PATTERNS[project.coverId] ?? 'none',
  };
}

export function layoutOption(id: BookLayoutId): BookLayoutOption {
  return LAYOUT_OPTIONS.find((option) => option.id === id) ?? LAYOUT_OPTIONS[0];
}

function storageKey(familyId: string): string {
  return `family-tree-books:v1:${familyId}`;
}

export function loadBooks(familyId: string): BookProject[] {
  try {
    const raw = window.localStorage.getItem(storageKey(familyId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BookProject[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((book) => book && book.id)
      .map((book) => ({
        ...book,
        hallName: book.hallName ?? '',
        coverId: COVER_OPTIONS.some((option) => option.id === book.coverId)
          ? book.coverId
          : 'ivory',
        layoutId: LAYOUT_OPTIONS.some((option) => option.id === book.layoutId)
          ? book.layoutId
          : 'classic',
        writingDirection: book.writingDirection === 'rtl' ? 'rtl' as const : 'ltr' as const,
        writing: Array.isArray(book.writing)
          ? book.writing.filter((section) => section && section.id)
          : [],
        design: {
          coverPalette: book.design?.coverPalette ?? {},
          layout: { ...DEFAULT_BOOK_DESIGN.layout, ...(book.design?.layout ?? {}) },
          page: { ...DEFAULT_BOOK_DESIGN.page, ...(book.design?.page ?? {}) },
          ...(book.design?.coverArtwork
            ? { coverArtwork: book.design.coverArtwork }
            : {}),
        },
      }))
      .map((book) => {
        if (book.preface?.trim() && !book.writing.some((section) => section.id === 'preface')) {
          return {
            ...book,
            writing: [
              { id: 'preface', title: '谱序', body: book.preface },
              ...book.writing,
            ],
          };
        }
        return book;
      });
  } catch {
    return [];
  }
}

export function saveBooks(familyId: string, books: BookProject[]): void {
  try {
    window.localStorage.setItem(storageKey(familyId), JSON.stringify(books));
  } catch {
    // Private mode/storage quota failure must not break the book workshop.
  }
}

export function newBook(familyId: string, familyName: string, surname: string): BookProject {
  const now = new Date().toISOString();
  return {
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `book-${Date.now()}`,
    familyId,
    title: `${familyName || '家族'}谱书`,
    subtitle: '家族记忆与家风',
    hallName: surname ? `${surname}氏宗祠` : '',
    compiler: `${surname || ''}氏修谱`,
    preface: '',
    coverId: 'ivory',
    layoutId: 'classic',
    writingDirection: 'ltr',
    design: {
      coverPalette: {},
      layout: { ...DEFAULT_BOOK_DESIGN.layout },
      page: { ...DEFAULT_BOOK_DESIGN.page },
    },
    writing: [
      {
        id: 'preface',
        title: '谱序',
        body: '',
      },
      {
        id: 'origin',
        title: '世系源流',
        body: '',
      },
      {
        id: 'family-precepts',
        title: '家训',
        body: '',
      },
      {
        id: 'postscript',
        title: '后记',
        body: '',
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

/** Approximate spine width in mm for a 100g/m² paper block. */
export function bookSpineMm(pageCount: number): number {
  return Math.max(3, Math.ceil((pageCount / 2) * 0.12));
}

/**
 * Inner pages are authored entirely by the user: an optional title page and the
 * writing sections. No people, generations or tree data are injected. Blank
 * pages are appended so the inner block can be printed double-sided and bound.
 */
export function formBookPages(project: BookProject): BookPage[] {
  const pages: BookPage[] = [{ id: 'cover', kind: 'cover' }];
  if (project.design?.page?.titlePage !== false) {
    pages.push({ id: 'title', kind: 'title' });
  }
  let pageNo = 1;
  for (const section of project.writing ?? []) {
    const body = section.body.trim();
    if (!body) continue;
    const chunks = splitBookWriting(body);
    chunks.forEach((chunk, index) => {
      pages.push({
        id: `writing-${section.id}-${index}`,
        kind: 'writing',
        pageNo: pageNo++,
        sectionTitle:
          index === 0 ? section.title || '谱书正文' : `${section.title || '谱书正文'}（续）`,
        body: chunk,
      });
    });
  }
  let innerCount = pages.length - 1;
  if (innerCount === 0) {
    pages.push({ id: 'blank-front', kind: 'blank' });
    pages.push({ id: 'blank-back', kind: 'blank' });
    innerCount = 2;
  } else if (innerCount % 2 !== 0) {
    pages.push({ id: 'blank-binding', kind: 'blank' });
    innerCount += 1;
  }
  return pages;
}

export function splitBookWriting(body: string, maxLength = 420): string[] {
  const normalized = body.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const pages = normalized.split(BOOK_PAGE_BREAK);
  const chunks: string[] = [];
  const MAX = Math.max(120, Math.floor(maxLength));
  for (const source of pages) {
    let rest = source.trim();
    while (rest.length > MAX) {
      let cut = MAX;
      const paragraph = rest.lastIndexOf('\n', MAX);
      if (paragraph > MAX * 0.55) cut = paragraph;
      chunks.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trimStart();
    }
    if (rest) chunks.push(rest);
  }
  return chunks;
}

/**
 * Page boundaries for the 3D writing desk. Explicit form-feed breaks always
 * win and empty pages are preserved so that adding a blank page really creates
 * somewhere to write. Legacy bodies without breaks are paginated by length.
 */
export function writingPages(body: string): string[] {
  const normalized = (body ?? '').replace(/\r\n/g, '\n');
  if (normalized.includes(BOOK_PAGE_BREAK)) {
    return normalized.split(BOOK_PAGE_BREAK);
  }
  const chunks = splitBookWriting(normalized, WRITING_DESK_PAGE_CAPACITY);
  return chunks.length ? chunks : [''];
}

export function joinWritingPages(pages: string[]): string {
  return pages.join(BOOK_PAGE_BREAK);
}

/** Character count without page breaks or layout whitespace. */
export function writingCharacterCount(body: string): number {
  return (body ?? '').replace(/\f/g, '').replace(/\s/g, '').length;
}
