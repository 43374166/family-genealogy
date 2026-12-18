import {
  COVER_OPTIONS,
  DEFAULT_BOOK_DESIGN,
  LAYOUT_OPTIONS,
  newBook,
  type BookCoverPalette,
  type BookLayoutId,
  type BookLayoutStyle,
  type BookPageStyle,
  type BookProject,
  type CoverArtwork,
  type CoverId,
} from './bookModel';

export interface CoverDesign {
  id: string;
  familyId: string;
  name: string;
  coverId: CoverId;
  palette: BookCoverPalette;
  artwork?: CoverArtwork;
  sampleTitle: string;
  sampleHall: string;
  createdAt: string;
  updatedAt: string;
}

export interface LayoutDesign {
  id: string;
  familyId: string;
  name: string;
  layoutId: BookLayoutId;
  style: BookLayoutStyle;
  createdAt: string;
  updatedAt: string;
}

export interface PageDesign {
  id: string;
  familyId: string;
  name: string;
  style: BookPageStyle;
  createdAt: string;
  updatedAt: string;
}

export interface DesignLibrary {
  covers: CoverDesign[];
  layouts: LayoutDesign[];
  pages: PageDesign[];
}

export type DesignKind = keyof DesignLibrary;

export type DesignAsset = CoverDesign | LayoutDesign | PageDesign;

const STORAGE_PREFIX = 'family-tree-book-designs:v1:';

function nowIso(): string {
  return new Date().toISOString();
}

export function newDesignId(prefix: string): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? `${prefix}-${crypto.randomUUID()}`
    : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function storageKey(familyId: string): string {
  return `${STORAGE_PREFIX}${familyId}`;
}

function basePageStyle(): BookPageStyle {
  return { ...DEFAULT_BOOK_DESIGN.page };
}

export function seedDesignLibrary(
  familyId: string,
  familyName: string,
  surname: string,
): DesignLibrary {
  const now = nowIso();
  const sampleTitle = `${familyName || '家族'}谱书`;
  const sampleHall = surname ? `${surname}氏宗祠` : '';
  return {
    covers: COVER_OPTIONS.map((option) => ({
      id: `cover-default-${option.id}`,
      familyId,
      name: option.name,
      coverId: option.id,
      palette: {},
      sampleTitle,
      sampleHall,
      createdAt: now,
      updatedAt: now,
    })),
    layouts: LAYOUT_OPTIONS.map((option) => ({
      id: `layout-default-${option.id}`,
      familyId,
      name: option.name,
      layoutId: option.id,
      style: { ...DEFAULT_BOOK_DESIGN.layout },
      createdAt: now,
      updatedAt: now,
    })),
    pages: [
      {
        id: 'page-default-classic',
        familyId,
        name: '传统双栏',
        style: { ...basePageStyle(), border: 'double', pattern: 'paper' },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'page-default-minimal',
        familyId,
        name: '极简留白',
        style: {
          ...basePageStyle(),
          header: false,
          footer: false,
          columnRules: false,
          border: 'none',
          pattern: 'none',
        },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'page-default-cloud',
        familyId,
        name: '朱栏云纹',
        style: { ...basePageStyle(), border: 'corner', pattern: 'cloud' },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'page-default-bamboo',
        familyId,
        name: '竹影疏栏',
        style: {
          ...basePageStyle(),
          columnRules: false,
          border: 'single',
          pattern: 'bamboo',
        },
        createdAt: now,
        updatedAt: now,
      },
    ],
  };
}

function sanitizeCover(
  value: Partial<CoverDesign>,
  familyId: string,
  familyName: string,
  surname: string,
): CoverDesign | null {
  if (!value || typeof value !== 'object' || !value.id) return null;
  const now = nowIso();
  const cover =
    COVER_OPTIONS.find((option) => option.id === value.coverId) ?? COVER_OPTIONS[0];
  const artwork = value.artwork;
  return {
    id: String(value.id),
    familyId: String(value.familyId || familyId),
    name: String(value.name || cover.name),
    coverId: cover.id,
    palette: value.palette && typeof value.palette === 'object' ? value.palette : {},
    ...(artwork?.dataUrl
      ? {
          artwork: {
            dataUrl: artwork.dataUrl,
            includeText: artwork.includeText !== false,
            fit: artwork.fit === 'contain' ? 'contain' as const : 'cover' as const,
            opacity:
              typeof artwork.opacity === 'number'
                ? Math.max(0.2, Math.min(1, artwork.opacity))
                : 1,
          },
        }
      : {}),
    sampleTitle: String(value.sampleTitle || `${familyName || '家族'}谱书`),
    sampleHall: String(
      value.sampleHall ?? (surname ? `${surname}氏宗祠` : ''),
    ),
    createdAt: value.createdAt ?? now,
    updatedAt: value.updatedAt ?? now,
  };
}

function sanitizeLayout(
  value: Partial<LayoutDesign>,
  familyId: string,
): LayoutDesign | null {
  if (!value || typeof value !== 'object' || !value.id) return null;
  const now = nowIso();
  const base =
    LAYOUT_OPTIONS.find((option) => option.id === value.layoutId) ?? LAYOUT_OPTIONS[0];
  return {
    id: String(value.id),
    familyId: String(value.familyId || familyId),
    name: String(value.name || base.name),
    layoutId: base.id,
    style: {
      ...DEFAULT_BOOK_DESIGN.layout,
      ...(value.style && typeof value.style === 'object' ? value.style : {}),
    },
    createdAt: value.createdAt ?? now,
    updatedAt: value.updatedAt ?? now,
  };
}

function sanitizePage(value: Partial<PageDesign>, familyId: string): PageDesign | null {
  if (!value || typeof value !== 'object' || !value.id) return null;
  const now = nowIso();
  return {
    id: String(value.id),
    familyId: String(value.familyId || familyId),
    name: String(value.name || '未命名页内样式'),
    style: {
      ...DEFAULT_BOOK_DESIGN.page,
      ...(value.style && typeof value.style === 'object' ? value.style : {}),
    },
    createdAt: value.createdAt ?? now,
    updatedAt: value.updatedAt ?? now,
  };
}

export function loadDesignLibrary(
  familyId: string,
  familyName: string,
  surname: string,
): DesignLibrary {
  try {
    const raw = window.localStorage.getItem(storageKey(familyId));
    if (!raw) return seedDesignLibrary(familyId, familyName, surname);
    const parsed = JSON.parse(raw) as Partial<DesignLibrary>;
    return {
      covers: Array.isArray(parsed.covers)
        ? parsed.covers
            .map((value) => sanitizeCover(value, familyId, familyName, surname))
            .filter((value): value is CoverDesign => Boolean(value))
        : [],
      layouts: Array.isArray(parsed.layouts)
        ? parsed.layouts
            .map((value) => sanitizeLayout(value, familyId))
            .filter((value): value is LayoutDesign => Boolean(value))
        : [],
      pages: Array.isArray(parsed.pages)
        ? parsed.pages
            .map((value) => sanitizePage(value, familyId))
            .filter((value): value is PageDesign => Boolean(value))
        : [],
    };
  } catch {
    return seedDesignLibrary(familyId, familyName, surname);
  }
}

export function saveDesignLibrary(
  familyId: string,
  library: DesignLibrary,
): { ok: boolean; message?: string } {
  try {
    window.localStorage.setItem(storageKey(familyId), JSON.stringify(library));
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: '本机存储空间不足，封面 PNG 可能过大；请压缩图片后重试。',
    };
  }
}

export function createCoverDesign(
  familyId: string,
  familyName: string,
  surname: string,
  overrides: Partial<CoverDesign> = {},
): CoverDesign {
  const now = nowIso();
  const base = COVER_OPTIONS[0];
  return {
    id: newDesignId('cover'),
    familyId,
    name: overrides.name || '新封面设计',
    coverId: overrides.coverId ?? base.id,
    palette: overrides.palette ?? {},
    ...(overrides.artwork ? { artwork: overrides.artwork } : {}),
    sampleTitle: overrides.sampleTitle || `${familyName || '家族'}谱书`,
    sampleHall: overrides.sampleHall ?? (surname ? `${surname}氏宗祠` : ''),
    createdAt: now,
    updatedAt: now,
  };
}

export function createLayoutDesign(
  familyId: string,
  overrides: Partial<LayoutDesign> = {},
): LayoutDesign {
  const now = nowIso();
  return {
    id: newDesignId('layout'),
    familyId,
    name: overrides.name || '新排版设计',
    layoutId: overrides.layoutId ?? 'classic',
    style: { ...DEFAULT_BOOK_DESIGN.layout, ...(overrides.style ?? {}) },
    createdAt: now,
    updatedAt: now,
  };
}

export function createPageDesign(
  familyId: string,
  overrides: Partial<PageDesign> = {},
): PageDesign {
  const now = nowIso();
  return {
    id: newDesignId('page'),
    familyId,
    name: overrides.name || '新页内样式',
    style: { ...basePageStyle(), ...(overrides.style ?? {}) },
    createdAt: now,
    updatedAt: now,
  };
}

export function duplicateCoverDesign(design: CoverDesign): CoverDesign {
  return {
    ...design,
    id: newDesignId('cover'),
    name: `${design.name} 副本`,
    palette: { ...design.palette },
    artwork: design.artwork ? { ...design.artwork } : undefined,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
}

export function duplicateLayoutDesign(design: LayoutDesign): LayoutDesign {
  return {
    ...design,
    id: newDesignId('layout'),
    name: `${design.name} 副本`,
    style: { ...design.style },
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
}

export function duplicatePageDesign(design: PageDesign): PageDesign {
  return {
    ...design,
    id: newDesignId('page'),
    name: `${design.name} 副本`,
    style: { ...design.style },
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
}

export function applyCoverDesign(book: BookProject, design: CoverDesign): BookProject {
  return {
    ...book,
    coverDesignId: design.id,
    coverId: design.coverId,
    design: {
      ...book.design,
      coverPalette: { ...design.palette },
      ...(design.artwork
        ? { coverArtwork: { ...design.artwork } }
        : { coverArtwork: undefined }),
    },
  };
}

export function applyLayoutDesign(book: BookProject, design: LayoutDesign): BookProject {
  return {
    ...book,
    layoutDesignId: design.id,
    layoutId: design.layoutId,
    design: {
      ...book.design,
      layout: { ...design.style },
    },
  };
}

export function applyPageDesign(book: BookProject, design: PageDesign): BookProject {
  return {
    ...book,
    pageDesignId: design.id,
    design: {
      ...book.design,
      page: { ...design.style },
    },
  };
}

export function applyDesignLibrarySelection(
  book: BookProject,
  library: DesignLibrary,
  selection: {
    coverId?: string;
    layoutId?: string;
    pageId?: string;
  },
): BookProject {
  let next = book;
  const cover = library.covers.find((item) => item.id === selection.coverId);
  const layout = library.layouts.find((item) => item.id === selection.layoutId);
  const page = library.pages.find((item) => item.id === selection.pageId);
  if (cover) next = applyCoverDesign(next, cover);
  if (layout) next = applyLayoutDesign(next, layout);
  if (page) next = applyPageDesign(next, page);
  return next;
}

export function previewBookForCover(
  design: CoverDesign,
  familyName: string,
  surname: string,
): BookProject {
  const base = newBook(design.familyId, familyName, surname);
  return applyCoverDesign(
    {
      ...base,
      title: design.sampleTitle || design.name,
      hallName: design.sampleHall || base.hallName,
    },
    design,
  );
}

export function previewBookForDesigns(
  familyId: string,
  familyName: string,
  surname: string,
  selection: {
    cover?: CoverDesign;
    layout?: LayoutDesign;
    page?: PageDesign;
  },
): BookProject {
  let book = newBook(familyId, familyName, surname);
  book = { ...book, title: `${familyName || '家族'}谱书`, hallName: '' };
  if (selection.cover) book = applyCoverDesign(book, selection.cover);
  if (selection.layout) book = applyLayoutDesign(book, selection.layout);
  if (selection.page) book = applyPageDesign(book, selection.page);
  return book;
}

export async function fileToCoverArtwork(file: File): Promise<CoverArtwork> {
  if (!file.type.startsWith('image/')) {
    throw new Error('请选择 PNG / JPG / WebP 图片');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('图片超过 8 MB，请先压缩');
  }
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('图片读取失败'));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('图片解码失败'));
    element.src = rawUrl;
  });
  const maxSide = 1500;
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('浏览器无法处理图片');
  context.drawImage(image, 0, 0, width, height);
  const dataUrl = canvas.toDataURL('image/png');
  if (dataUrl.length > 3_600_000) {
    throw new Error('处理后封面仍超过约 3.5 MB，请压缩 PNG 后再试');
  }
  return { dataUrl, includeText: true, fit: 'cover', opacity: 1 };
}
