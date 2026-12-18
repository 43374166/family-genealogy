import {
  resolvedCover,
  type BookProject,
  type PageBorderStyle,
  type PagePatternStyle,
} from './bookModel';

/** Native writing-page size. */
export const WRITING_PAGE_WIDTH = 430;
export const WRITING_PAGE_HEIGHT = 610;
/** The live 3D scene uses 3x textures so turning pages stay legible. */
export const WRITING_PAGE_PIXEL_RATIO = 3;
/** PNG/PDF exports redraw text at the final resolution instead of upscaling DOM. */
export const WRITING_PAGE_EXPORT_PIXEL_RATIO = 5;
/** Matches the CSS font-size of the contenteditable writing sheet. */
export const WRITING_BODY_FONT_SIZE = 13;

const SERIF = "'Noto Serif SC', 'Songti SC', 'STSong', 'SimSun', serif";
const SANS = "'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', 'Segoe UI', sans-serif";

export type WritingPageKind = 'writing' | 'guide' | 'blank';

export interface WritingPageCanvasInput {
  project: BookProject;
  familyName: string;
  surname: string;
  sectionTitle: string;
  body: string;
  pageNo: number;
  totalPages: number;
  side: 'left' | 'right';
  kind: WritingPageKind;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function withAlpha(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(normalized)) {
    return `rgba(155, 62, 50, ${alpha})`;
  }
  const value = Number.parseInt(normalized, 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let result = state;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function truncateToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}…`;
}

function drawPaper(ctx: CanvasRenderingContext2D, side: 'left' | 'right'): void {
  const width = WRITING_PAGE_WIDTH;
  const height = WRITING_PAGE_HEIGHT;
  ctx.save();
  ctx.fillStyle = '#fbf7ec';
  ctx.fillRect(0, 0, width, height);

  // Warm light falls across the outer half; the spine side is always shaded.
  const light = ctx.createLinearGradient(0, 0, width, height);
  light.addColorStop(0, 'rgba(255, 253, 246, 0.58)');
  light.addColorStop(0.5, 'rgba(255, 251, 241, 0.12)');
  light.addColorStop(1, 'rgba(205, 188, 156, 0.08)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);

  const vignette = ctx.createRadialGradient(
    width * (side === 'right' ? 0.56 : 0.44),
    height * 0.34,
    width * 0.16,
    width * 0.5,
    height * 0.5,
    width * 0.8,
  );
  vignette.addColorStop(0, 'rgba(255, 255, 255, 0)');
  vignette.addColorStop(1, 'rgba(102, 82, 53, 0.1)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  // Paper grain. Deterministic so re-rendering the same page never changes.
  const random = seededRandom(side === 'right' ? 0x51a7 : 0x2f91);
  for (let i = 0; i < 1000; i += 1) {
    const x = random() * width;
    const y = random() * height;
    const alpha = 0.015 + random() * 0.035;
    ctx.fillStyle = `rgba(105, 86, 57, ${alpha})`;
    ctx.fillRect(x, y, 1 + random() * 2, 0.5 + random() * 1.2);
  }

  // A handful of very soft fibers make the paper feel printed rather than flat.
  ctx.strokeStyle = 'rgba(118, 96, 64, 0.045)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i < 26; i += 1) {
    const y = random() * height;
    ctx.beginPath();
    ctx.moveTo(random() * width * 0.4, y);
    ctx.bezierCurveTo(
      width * 0.35,
      y + random() * 8 - 4,
      width * 0.65,
      y + random() * 8 - 4,
      width * (0.65 + random() * 0.35),
      y + random() * 4 - 2,
    );
    ctx.stroke();
  }

  // Spine shading, stronger on the inner edge of each page.
  const fromX = side === 'right' ? 0 : width;
  const toX = side === 'right' ? width * 0.26 : width * 0.74;
  const gutter = ctx.createLinearGradient(fromX, 0, toX, 0);
  if (side === 'right') {
    gutter.addColorStop(0, 'rgba(49, 36, 20, 0.18)');
    gutter.addColorStop(0.18, 'rgba(49, 36, 20, 0.07)');
    gutter.addColorStop(1, 'rgba(49, 36, 20, 0)');
  } else {
    gutter.addColorStop(0, 'rgba(49, 36, 20, 0)');
    gutter.addColorStop(0.82, 'rgba(49, 36, 20, 0.07)');
    gutter.addColorStop(1, 'rgba(49, 36, 20, 0.18)');
  }
  ctx.fillStyle = gutter;
  ctx.fillRect(0, 0, width, height);

  // Outer edge catches a sliver of light.
  const outer = side === 'right' ? width : 0;
  const edgeGradient = ctx.createLinearGradient(
    outer,
    0,
    side === 'right' ? width - 20 : 20,
    0,
  );
  edgeGradient.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
  edgeGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = edgeGradient;
  ctx.fillRect(side === 'right' ? width - 20 : 0, 0, 20, height);
  ctx.restore();
}

function drawPagePattern(
  ctx: CanvasRenderingContext2D,
  pattern: PagePatternStyle,
  accent: string,
): void {
  if (pattern === 'none' || pattern === 'paper') return;
  const width = WRITING_PAGE_WIDTH;
  const height = WRITING_PAGE_HEIGHT;
  ctx.save();
  if (pattern === 'cloud') {
    ctx.strokeStyle = withAlpha(accent, 0.1);
    ctx.lineWidth = 1;
    for (const [x, y, radius] of [
      [46, 70, 29],
      [30, 100, 20],
      [width - 45, height - 80, 33],
      [width - 68, height - 116, 21],
    ] as const) {
      ctx.beginPath();
      ctx.arc(x, y, radius, Math.PI * 0.15, Math.PI * 1.15);
      ctx.arc(x + radius * 0.6, y + 2, radius * 0.62, Math.PI * 1.1, Math.PI * 2.1);
      ctx.stroke();
    }
  } else if (pattern === 'bamboo') {
    ctx.strokeStyle = withAlpha('#4f6d57', 0.2);
    ctx.lineWidth = 1.2;
    for (const baseX of [width - 38, width - 61, 35]) {
      ctx.beginPath();
      ctx.moveTo(baseX, 36);
      ctx.bezierCurveTo(
        baseX - 9,
        height * 0.3,
        baseX + 7,
        height * 0.66,
        baseX - 3,
        height - 34,
      );
      ctx.stroke();
      for (let step = 0; step < 4; step += 1) {
        const y = 100 + step * 112;
        ctx.beginPath();
        ctx.moveTo(baseX - 2, y);
        ctx.quadraticCurveTo(baseX - 23, y - 17, baseX - 35, y - 4);
        ctx.moveTo(baseX + 1, y + 30);
        ctx.quadraticCurveTo(baseX + 24, y + 15, baseX + 32, y + 28);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  accent: string,
  border: PageBorderStyle,
): void {
  if (border === 'none') return;
  const width = WRITING_PAGE_WIDTH;
  const height = WRITING_PAGE_HEIGHT;
  ctx.save();
  if (border === 'single') {
    ctx.strokeStyle = withAlpha(accent, 0.42);
    ctx.lineWidth = 0.8;
    ctx.strokeRect(8.5, 8.5, width - 17, height - 17);
    ctx.restore();
    return;
  }
  if (border === 'corner') {
    ctx.strokeStyle = withAlpha(accent, 0.24);
    ctx.lineWidth = 0.6;
    ctx.strokeRect(12.5, 12.5, width - 25, height - 25);
    ctx.strokeStyle = withAlpha(accent, 0.52);
    ctx.lineWidth = 1;
    const length = 18;
    for (const [x, y, sx, sy] of [
      [12.5, 12.5, 1, 1],
      [width - 12.5, 12.5, -1, 1],
      [12.5, height - 12.5, 1, -1],
      [width - 12.5, height - 12.5, -1, -1],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(x + sx * length, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + sy * length);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  ctx.strokeStyle = withAlpha(accent, 0.48);
  ctx.lineWidth = 0.8;
  ctx.strokeRect(6.5, 6.5, width - 13, height - 13);
  ctx.strokeStyle = withAlpha(accent, 0.2);
  ctx.lineWidth = 0.5;
  ctx.strokeRect(10.5, 10.5, width - 21, height - 21);
  ctx.restore();
}

function pageLayout(project: BookProject) {
  const margin = clamp(project.design?.layout?.margin ?? 42, 26, 68);
  const bottomMargin = margin * 0.7;
  const headerTop = margin;
  const headerLineY = margin + 19;
  const headingTop = headerLineY + 14;
  const bodyTop = headingTop + 43;
  const footerLineY = WRITING_PAGE_HEIGHT - bottomMargin - 18;
  const bodyBottom = footerLineY - 12;
  return {
    margin,
    left: margin,
    right: WRITING_PAGE_WIDTH - margin,
    headerTop,
    headerLineY,
    headingTop,
    bodyTop,
    bodyBottom,
    footerLineY,
    footerTop: footerLineY + 11,
    bodyWidth: WRITING_PAGE_WIDTH - margin * 2,
    bodyHeight: bodyBottom - bodyTop,
  };
}

function drawPageHeader(
  ctx: CanvasRenderingContext2D,
  input: WritingPageCanvasInput,
  layout: ReturnType<typeof pageLayout>,
  accent: string,
): void {
  if (input.project.design?.page?.header === false) return;
  ctx.save();
  ctx.fillStyle = withAlpha(accent, 0.62);
  ctx.font = `500 7px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`${input.familyName || '家族'}谱书`, layout.left, layout.headerTop);
  ctx.textAlign = 'right';
  ctx.fillText(
    input.kind === 'guide' ? '卷首 · 题记' : `谱书书写 · 第 ${input.pageNo} 页`,
    layout.right,
    layout.headerTop,
  );
  ctx.strokeStyle = withAlpha(accent, 0.22);
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(layout.left, layout.headerLineY + 0.5);
  ctx.lineTo(layout.right, layout.headerLineY + 0.5);
  ctx.stroke();
  ctx.restore();
}

function drawPageFooter(
  ctx: CanvasRenderingContext2D,
  input: WritingPageCanvasInput,
  layout: ReturnType<typeof pageLayout>,
  accent: string,
): void {
  if (input.project.design?.page?.footer === false) return;
  ctx.save();
  ctx.strokeStyle = withAlpha(accent, 0.2);
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(layout.left, layout.footerLineY + 0.5);
  ctx.lineTo(layout.right, layout.footerLineY + 0.5);
  ctx.stroke();

  ctx.fillStyle = 'rgba(74, 65, 50, 0.5)';
  ctx.font = `500 7px ${SANS}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(input.project.title, layout.left, layout.footerTop);
  if (input.pageNo > 0 && input.project.design?.page?.pageNumber !== false) {
    ctx.textAlign = 'right';
    ctx.fillText(
      `${String(input.pageNo).padStart(2, '0')} / ${String(input.totalPages).padStart(2, '0')}`,
      layout.right,
      layout.footerTop,
    );
  } else if (input.kind === 'guide') {
    ctx.textAlign = 'right';
    ctx.fillText('卷首', layout.right, layout.footerTop);
  }
  ctx.restore();
}

function drawHeading(
  ctx: CanvasRenderingContext2D,
  input: WritingPageCanvasInput,
  layout: ReturnType<typeof pageLayout>,
  accent: string,
): void {
  ctx.save();
  ctx.fillStyle = withAlpha(accent, 0.9);
  ctx.font = `600 6px ${SANS}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(input.kind === 'blank' ? 'BLANK LEAF' : 'WRITING', layout.left, layout.headingTop);
  ctx.fillStyle = '#4b4133';
  ctx.font = `500 15px ${SERIF}`;
  ctx.fillText(
    truncateToWidth(
      ctx,
      input.kind === 'blank' ? '续页' : input.sectionTitle || '未命名章节',
      layout.bodyWidth - 100,
    ),
    layout.left,
    layout.headingTop + 11,
  );
  ctx.fillStyle = 'rgba(121, 105, 82, 0.55)';
  ctx.font = `400 6px ${SANS}`;
  ctx.textAlign = 'right';
  ctx.fillText('回车换列 · 自动保存', layout.right, layout.headingTop + 13);
  ctx.strokeStyle = withAlpha(accent, 0.2);
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(layout.left, layout.bodyTop - 12.5);
  ctx.lineTo(layout.right, layout.bodyTop - 12.5);
  ctx.stroke();
  ctx.restore();
}

function drawColumnRules(
  ctx: CanvasRenderingContext2D,
  input: WritingPageCanvasInput,
  layout: ReturnType<typeof pageLayout>,
  accent: string,
  columnStep: number,
  rtl: boolean,
): void {
  if (input.project.design?.page?.columnRules === false) return;
  ctx.save();
  ctx.strokeStyle = withAlpha(accent, 0.2);
  ctx.lineWidth = 0.5;
  const columns = Math.floor(layout.bodyWidth / columnStep);
  for (let index = 1; index <= columns; index += 1) {
    const x = rtl
      ? layout.right - index * columnStep
      : layout.left + index * columnStep;
    if (x <= layout.left + 1 || x >= layout.right - 1) continue;
    ctx.beginPath();
    ctx.moveTo(x + 0.25, layout.bodyTop - 3);
    ctx.lineTo(x + 0.25, layout.bodyBottom + 4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawVerticalBody(
  ctx: CanvasRenderingContext2D,
  input: WritingPageCanvasInput,
  layout: ReturnType<typeof pageLayout>,
  accent: string,
  fontScale: number,
  lineHeight: number,
  rtl: boolean,
): void {
  const fontSize = WRITING_BODY_FONT_SIZE * fontScale;
  const columnStep = fontSize * lineHeight;
  const characterStep = fontSize * 1.18;
  const columns = Math.max(1, Math.floor(layout.bodyWidth / columnStep));
  const rows = Math.max(1, Math.floor(layout.bodyHeight / characterStep));

  drawColumnRules(ctx, input, layout, accent, columnStep, rtl);

  if (input.kind !== 'writing' || !input.body.trim()) {
    if (input.kind === 'blank') {
      ctx.save();
      ctx.fillStyle = 'rgba(128, 111, 85, 0.26)';
      ctx.font = `400 ${fontSize}px ${SERIF}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        '此页尚空，落笔即成',
        (layout.left + layout.right) / 2,
        (layout.bodyTop + layout.bodyBottom) / 2,
      );
      ctx.restore();
    }
    return;
  }

  ctx.save();
  ctx.fillStyle = '#4f4435';
  ctx.font = `400 ${fontSize}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const advanceColumn = (column: number) =>
    rtl
      ? layout.right - (column + 0.5) * columnStep
      : layout.left + (column + 0.5) * columnStep;

  let column = 0;
  let row = 0;
  let exhausted = false;
  const paragraphs = input.body.replace(/\r\n/g, '\n').split('\n');

  for (let paragraphIndex = 0; paragraphIndex < paragraphs.length; paragraphIndex += 1) {
    const characters = Array.from(paragraphs[paragraphIndex]);
    for (const character of characters) {
      if (column >= columns) {
        exhausted = true;
        break;
      }
      if (row >= rows) {
        column += 1;
        row = 0;
      }
      if (column >= columns) {
        exhausted = true;
        break;
      }
      if (character !== '\u00a0') {
        ctx.fillText(
          character,
          advanceColumn(column),
          layout.bodyTop + row * characterStep,
        );
      }
      row += 1;
    }
    if (exhausted) break;
    // An explicit newline starts a new column.
    if (paragraphIndex < paragraphs.length - 1) {
      column += 1;
      row = 0;
      if (column >= columns) exhausted = true;
    }
    if (exhausted) break;
  }

  if (exhausted) {
    ctx.fillStyle = 'rgba(155, 62, 50, 0.7)';
    ctx.font = `500 8px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '…',
      advanceColumn(Math.min(columns - 1, column)),
      layout.bodyBottom - 3,
    );
  }
  ctx.restore();
}

function drawGuidePage(
  ctx: CanvasRenderingContext2D,
  input: WritingPageCanvasInput,
  layout: ReturnType<typeof pageLayout>,
  accent: string,
): void {
  const cover = resolvedCover(input.project);
  const centerX = WRITING_PAGE_WIDTH / 2;
  ctx.save();
  drawPageHeader(ctx, input, layout, accent);

  ctx.fillStyle = withAlpha(accent, 0.78);
  ctx.font = `600 6px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('FAMILY CHRONICLE', centerX, 132);

  // Vermilion seal with the family surname.
  ctx.strokeStyle = withAlpha(accent, 0.9);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(centerX - 26, 162, 52, 52);
  ctx.lineWidth = 0.5;
  ctx.strokeRect(centerX - 22, 166, 44, 44);
  ctx.fillStyle = withAlpha(accent, 0.94);
  ctx.font = `500 25px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(input.surname || '家', centerX, 189);

  ctx.fillStyle = '#3d362b';
  ctx.font = `500 28px ${SERIF}`;
  ctx.textBaseline = 'top';
  const title = truncateToWidth(ctx, input.project.title, layout.bodyWidth);
  ctx.fillText(title, centerX, 254);
  ctx.fillStyle = 'rgba(84, 70, 51, 0.66)';
  ctx.font = `400 10px ${SERIF}`;
  ctx.fillText(
    truncateToWidth(ctx, input.project.subtitle || '家族记忆与家风', layout.bodyWidth - 40),
    centerX,
    300,
  );

  ctx.strokeStyle = withAlpha(accent, 0.42);
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(centerX - 34, 344);
  ctx.lineTo(centerX + 34, 344);
  ctx.stroke();

  ctx.fillStyle = 'rgba(74, 65, 50, 0.62)';
  ctx.font = `400 9px ${SERIF}`;
  ctx.fillText(input.project.hallName || `${input.surname || ''}氏宗祠`, centerX, 368);
  ctx.fillStyle = 'rgba(116, 98, 71, 0.52)';
  ctx.font = `400 8px ${SANS}`;
  ctx.fillText(`${input.project.compiler || '家族修谱'} · ${new Date().getFullYear()}`, centerX, 390);

  // A quiet vertical instruction column above the folio line.
  ctx.fillStyle = withAlpha(accent, 0.42);
  ctx.font = `400 8px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const instruction = '自右页起笔';
  Array.from(instruction).forEach((character, index) => {
    ctx.fillText(character, layout.right - 8, 432 + index * 14);
  });

  ctx.fillStyle = withAlpha(cover.accent, 0.3);
  ctx.font = `400 6px ${SERIF}`;
  ctx.fillText('KIN · MEMORY · INK', centerX, 540);

  drawPageFooter(ctx, input, layout, accent);
  ctx.restore();
}

function drawBlankPage(
  ctx: CanvasRenderingContext2D,
  input: WritingPageCanvasInput,
  layout: ReturnType<typeof pageLayout>,
  accent: string,
  fontScale: number,
  lineHeight: number,
  rtl: boolean,
): void {
  drawPageHeader(ctx, input, layout, accent);
  drawHeading(ctx, input, layout, accent);
  drawVerticalBody(ctx, input, layout, accent, fontScale, lineHeight, rtl);
  drawPageFooter(ctx, input, layout, accent);
}

function createPageCanvas(pixelRatio: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
} {
  const ratio = clamp(pixelRatio, 1, WRITING_PAGE_EXPORT_PIXEL_RATIO);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(WRITING_PAGE_WIDTH * ratio);
  canvas.height = Math.round(WRITING_PAGE_HEIGHT * ratio);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(ratio, ratio);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  }
  return { canvas, ctx };
}

/**
 * Render one side of the writing book at an arbitrary output resolution.
 * Drawing at the requested scale keeps Chinese text sharp in exported PNGs.
 */
export function renderWritingBookPage(
  input: WritingPageCanvasInput,
  pixelRatio = WRITING_PAGE_PIXEL_RATIO,
): HTMLCanvasElement {
  const { canvas, ctx } = createPageCanvas(pixelRatio);
  if (!ctx) return canvas;

  const cover = resolvedCover(input.project);
  const layout = pageLayout(input.project);
  const fontScale = clamp(input.project.design?.layout?.fontScale ?? 1, 0.78, 1.5);
  const lineHeight = clamp(input.project.design?.layout?.lineHeight ?? 1.9, 1.4, 2.6);
  const rtl = input.project.writingDirection === 'rtl';
  const pageStyle = input.project.design?.page;

  drawPaper(ctx, input.side);
  drawPagePattern(ctx, pageStyle?.pattern ?? 'none', cover.accent);
  drawFrame(ctx, cover.accent, pageStyle?.border ?? 'none');

  if (input.kind === 'guide') {
    drawGuidePage(ctx, input, layout, cover.accent);
    return canvas;
  }

  if (input.kind === 'blank') {
    drawBlankPage(
      ctx,
      input,
      layout,
      cover.accent,
      fontScale,
      lineHeight,
      rtl,
    );
    return canvas;
  }

  drawPageHeader(ctx, input, layout, cover.accent);
  drawHeading(ctx, input, layout, cover.accent);
  drawVerticalBody(
    ctx,
    input,
    layout,
    cover.accent,
    fontScale,
    lineHeight,
    rtl,
  );
  drawPageFooter(ctx, input, layout, cover.accent);
  return canvas;
}

/**
 * Paper-only back face for the turning leaf. Real pages do not reveal mirrored
 * writing when they pass the vertical midpoint.
 */
export function renderWritingBookPaperBack(
  project: BookProject,
  side: 'left' | 'right',
  pixelRatio = WRITING_PAGE_PIXEL_RATIO,
): HTMLCanvasElement {
  const { canvas, ctx } = createPageCanvas(pixelRatio);
  if (!ctx) return canvas;
  const cover = resolvedCover(project);
  const pageStyle = project.design?.page;
  drawPaper(ctx, side);
  drawPagePattern(ctx, pageStyle?.pattern ?? 'none', cover.accent);
  drawFrame(ctx, cover.accent, pageStyle?.border ?? 'none');
  return canvas;
}

/** Compose a crisp two-page PNG from the same renderer used by the 3D book. */
export function renderWritingBookSpread(
  left: WritingPageCanvasInput,
  right: WritingPageCanvasInput,
  pixelRatio = WRITING_PAGE_EXPORT_PIXEL_RATIO,
): HTMLCanvasElement {
  const ratio = clamp(pixelRatio, 1, WRITING_PAGE_EXPORT_PIXEL_RATIO);
  const leftCanvas = renderWritingBookPage(left, ratio);
  const rightCanvas = renderWritingBookPage(right, ratio);
  const canvas = document.createElement('canvas');
  canvas.width = leftCanvas.width + rightCanvas.width;
  canvas.height = Math.max(leftCanvas.height, rightCanvas.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(leftCanvas, 0, 0);
  ctx.drawImage(rightCanvas, leftCanvas.width, 0);

  // Match the on-screen gutter without rasterising the surrounding viewer UI.
  const gutterWidth = Math.round(18 * ratio);
  const gutter = ctx.createLinearGradient(
    leftCanvas.width - gutterWidth / 2,
    0,
    leftCanvas.width + gutterWidth / 2,
    0,
  );
  gutter.addColorStop(0, 'rgba(68, 48, 24, 0)');
  gutter.addColorStop(0.42, 'rgba(68, 48, 24, 0.14)');
  gutter.addColorStop(0.5, 'rgba(255, 255, 255, 0.3)');
  gutter.addColorStop(0.58, 'rgba(68, 48, 24, 0.14)');
  gutter.addColorStop(1, 'rgba(68, 48, 24, 0)');
  ctx.fillStyle = gutter;
  ctx.fillRect(
    leftCanvas.width - gutterWidth / 2,
    0,
    gutterWidth,
    canvas.height,
  );
  return canvas;
}

/** Mirror a rendered page for the back side of a turning leaf. */
export function mirrorPageCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.translate(source.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(source, 0, 0);
  return canvas;
}
