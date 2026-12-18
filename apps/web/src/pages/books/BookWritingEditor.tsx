import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { IconArrowLeft, IconArrowRight, IconBook, IconPlus } from '@douyinfe/semi-icons';

import {
  WRITING_DESK_PAGE_CAPACITY,
  joinWritingPages,
  resolvedCover,
  splitBookWriting,
  writingCharacterCount,
  writingPages,
  type BookProject,
} from './bookModel';
import {
  WritingBookScene,
  type BookScenePage,
  type BookTurnDirection,
} from './writingBookScene';
import { WRITING_BODY_FONT_SIZE } from './writingBookCanvas';

type SheetSide = 'left' | 'right';
type TurnRequest = 'prev' | 'next' | 'insert';
type PageInsertMode = 'existing' | 'append-sheet' | 'insert-sheet';

interface OverlayTransforms {
  left: string | null;
  right: string | null;
}

interface TurnReveal {
  side: SheetSide;
  pageNo: number;
  totalPages: number;
  text: string;
}

const EMPTY_TRANSFORMS: OverlayTransforms = { left: null, right: null };

function clampPage(value: number, count: number): number {
  return Math.max(0, Math.min(value, Math.max(0, count - 1)));
}

interface WritingPageSheetProps {
  side: SheetSide;
  pageNo: number;
  totalPages: number;
  value: string;
  projectTitle: string;
  familyName: string;
  surname: string;
  sectionTitle: string;
  isRtl: boolean;
  showHeader: boolean;
  showFooter: boolean;
  showPageNumber: boolean;
  columnRules: boolean;
  pageBorder: 'none' | 'single' | 'double' | 'corner';
  pagePattern: 'none' | 'paper' | 'cloud' | 'bamboo';
  contentRef: React.RefObject<HTMLDivElement>;
  onFocus: () => void;
  onInput: () => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void;
  onPaste: (event: React.ClipboardEvent<HTMLDivElement>) => void;
}

/**
 * One writable sheet. Both the left and right leaves use the same component;
 * their projection matrices differ but their paper and editor behaviour match.
 */
function WritingPageSheet({
  side,
  pageNo,
  totalPages,
  value,
  projectTitle,
  familyName,
  surname,
  sectionTitle,
  isRtl,
  showHeader,
  showFooter,
  showPageNumber,
  columnRules,
  pageBorder,
  pagePattern,
  contentRef,
  onFocus,
  onInput,
  onKeyDown,
  onPaste,
}: WritingPageSheetProps) {
  useLayoutEffect(() => {
    const node = contentRef.current;
    if (!node) return;
    if (document.activeElement !== node && node.innerText !== value) {
      node.textContent = value;
    }
  }, [contentRef, value]);

  return (
    <div
      className={`book3d-sheet book3d-sheet--writing book3d-sheet--${side} ${
        isRtl ? 'is-rtl' : 'is-ltr'
      } ${columnRules ? 'has-column-rules' : ''} book-page--border-${pageBorder} book-page--pattern-${pagePattern}`}
    >
      <span className="book3d-sheet__pattern" aria-hidden="true" />
      <div className="book3d-sheet__inner">
        {showHeader ? (
          <header className="book3d-sheet__header">
            <span>{familyName}谱书</span>
            <span>谱书书写 · 第 {pageNo} 页</span>
          </header>
        ) : null}

        <div className="book3d-sheet__heading">
          <span>WRITING</span>
          <h3>{sectionTitle || '未命名章节'}</h3>
          <small>{side === 'left' ? '左页' : '右页'} · 回车换列 · 自动保存</small>
        </div>

        <div
          ref={contentRef}
          className="book3d-sheet__body"
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={`${sectionTitle || '谱书'}第 ${pageNo} 页正文（${
            side === 'left' ? '左页' : '右页'
          }）`}
          aria-describedby="book3d-writing-help"
          spellCheck={false}
          data-placeholder="从这里开始写……回车会换到下一列，文字从上往下，列向左右展开。"
          onFocus={onFocus}
          onInput={onInput}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onDrop={(event) => event.preventDefault()}
        />

        {showFooter ? (
          <footer className="book3d-sheet__footer">
            <span>
              {surname || '家'}氏 · {projectTitle}
            </span>
            <span>
              {showPageNumber
                ? `${String(pageNo).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`
                : ''}
            </span>
          </footer>
        ) : null}
      </div>
      <span className="book3d-sheet__frame" aria-hidden="true" />
      <span className="book3d-sheet__spine" aria-hidden="true" />
    </div>
  );
}

export function BookWritingEditor({
  project,
  familyName,
  surname,
  sectionTitle,
  value,
  onChange,
}: {
  project: BookProject;
  familyName: string;
  surname: string;
  sectionTitle: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const rawPages = useMemo(() => writingPages(value), [value]);
  // A writing spread always has two editable leaves. If the stored section has
  // only one page, the second (blank) leaf is a local spread page that becomes
  // persisted as soon as either sheet is edited.
  const pages = useMemo(
    () => (rawPages.length >= 2 ? rawPages : [...rawPages, '']),
    [rawPages],
  );

  const [pageIndex, setPageIndex] = useState(1);
  const [turning, setTurning] = useState(false);
  const [turnSide, setTurnSide] = useState<SheetSide | null>(null);
  const [turnReveal, setTurnReveal] = useState<TurnReveal | null>(null);
  const [overlayTransforms, setOverlayTransforms] =
    useState<OverlayTransforms>(EMPTY_TRANSFORMS);
  const [sceneFailure, setSceneFailure] = useState(false);
  const [compactView, setCompactView] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [panMode, setPanMode] = useState(false);
  const [activeSide, setActiveSide] = useState<SheetSide>('right');

  const stageRef = useRef<HTMLDivElement>(null);
  const overlayShellRef = useRef<HTMLDivElement>(null);
  const leftEditorRef = useRef<HTMLDivElement>(null);
  const rightEditorRef = useRef<HTMLDivElement>(null);
  const revealEditorRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<WritingBookScene | null>(null);
  const pagesRef = useRef(pages);
  const turningRef = useRef(false);

  const rightIndex = Math.max(1, clampPage(pageIndex, pages.length));
  const leftIndex = rightIndex - 1;
  const leftText = pages[leftIndex] ?? '';
  const rightText = pages[rightIndex] ?? '';
  const leftPageNo = leftIndex + 1;
  const rightPageNo = rightIndex + 1;
  const hasNextPage = rightIndex < pages.length - 1;
  const overlayReady =
    Boolean(overlayTransforms.left && overlayTransforms.right) || sceneFailure;
  const activePageIndex = activeSide === 'left' ? leftIndex : rightIndex;
  const activeText = pages[activePageIndex] ?? '';
  const characterCount = writingCharacterCount(activeText);
  const pageProgress = Math.min(
    100,
    Math.round((characterCount / WRITING_DESK_PAGE_CAPACITY) * 100),
  );
  const isFull = characterCount >= WRITING_DESK_PAGE_CAPACITY;
  const cover = resolvedCover(project);
  const layout = project.design?.layout;
  const pageStyle = project.design?.page;
  const isRtl = project.writingDirection === 'rtl';
  const showHeader = pageStyle?.header !== false;
  const showFooter = pageStyle?.footer !== false;
  const showPageNumber = pageStyle?.pageNumber !== false;
  const columnRules = pageStyle?.columnRules !== false;

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let scene: WritingBookScene | null = null;
    try {
      scene = new WritingBookScene(stage, {
        onOverlayTransform: setOverlayTransforms,
        onZoomChange: setZoom,
        onCompactChange: setCompactView,
      });
      sceneRef.current = scene;
    } catch (error) {
      // WebGL may be unavailable (policy, driver, or exhausted contexts).
      // Keep the genealogy book usable with a flat page instead of tripping
      // the app-wide error boundary.
      console.error('3D 谱书初始化失败，已切换为平面书写', error);
      stage.replaceChildren();
      stage
        .closest('.book3d-stage')
        ?.querySelectorAll('.book3d-canvas, .book3d-turn-canvas')
        .forEach((canvas) => canvas.remove());
      setSceneFailure(true);
    }
    return () => {
      sceneRef.current = null;
      scene?.dispose();
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setPanMode(panMode);
    if (!panMode) return;
    leftEditorRef.current?.blur();
    rightEditorRef.current?.blur();
  }, [panMode]);

  useEffect(() => {
    if (zoom <= 1.001 && panMode) setPanMode(false);
  }, [panMode, zoom]);

  useEffect(() => {
    sceneRef.current?.setContent(project, familyName, surname, sectionTitle);
  }, [familyName, project, sectionTitle, surname]);

  useEffect(() => {
    pagesRef.current = pages;
    sceneRef.current?.setPages(pages, rightIndex);
  }, [pages, rightIndex]);

  useEffect(() => {
    let active = true;
    const fonts = document.fonts;
    if (!fonts) return;
    fonts.ready
      .then(() => {
        if (active) sceneRef.current?.refresh();
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const getSheet = (side: SheetSide): HTMLDivElement | null =>
    (side === 'left' ? leftEditorRef : rightEditorRef).current;

  const focusSheet = (side: SheetSide) => {
    const node = getSheet(side);
    if (!node) return;
    node.focus({ preventScroll: true });
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
    setActiveSide(side);
  };

  const blurSheets = () => {
    leftEditorRef.current?.blur();
    rightEditorRef.current?.blur();
  };

  const updatePageText = (index: number, text: string) => {
    const next = [...pagesRef.current];
    if (next[index] === text) return;
    next[index] = text;
    pagesRef.current = next;
    onChange(joinWritingPages(next));
  };

  const handleSheetInput = (side: SheetSide) => {
    const node = getSheet(side);
    if (!node) return;
    setActiveSide(side);
    updatePageText(
      side === 'left' ? leftIndex : rightIndex,
      node.innerText.replace(/\r\n/g, '\n'),
    );
  };

  const handleSheetKeyDown = (
    side: SheetSide,
    event: React.KeyboardEvent<HTMLDivElement>,
  ) => {
    const native = event.nativeEvent;
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (!native.isComposing) beginTurn('next');
      return;
    }
    if (event.key !== 'Enter' || native.isComposing) return;
    event.preventDefault();
    document.execCommand('insertText', false, '\n');
    handleSheetInput(side);
  };

  const handleSheetPaste = (
    side: SheetSide,
    event: React.ClipboardEvent<HTMLDivElement>,
  ) => {
    event.preventDefault();
    const text = event.clipboardData
      .getData('text/plain')
      .replace(/\r\n/g, '\n')
      .replace(/\f/g, '\n');
    document.execCommand('insertText', false, text);
    handleSheetInput(side);
  };

  const commitSheets = (): string[] => {
    const next = [...pagesRef.current];
    let changed = false;
    for (const side of ['left', 'right'] as const) {
      const node = getSheet(side);
      if (!node) continue;
      const index = side === 'left' ? leftIndex : rightIndex;
      const text = node.innerText.replace(/\r\n/g, '\n');
      if (next[index] !== text) {
        next[index] = text;
        changed = true;
      }
    }
    if (changed) {
      pagesRef.current = next;
      onChange(joinWritingPages(next));
    }
    return next;
  };

  const buildTurnTarget = (
    request: TurnRequest,
    latest: string[],
  ): {
    direction: BookTurnDirection;
    targetIndex: number;
    mode: PageInsertMode;
    targetLeft: BookScenePage;
    target: BookScenePage;
  } | null => {
    if (request === 'prev') {
      if (rightIndex <= 1) return null;
      const targetIndex = rightIndex - 2;
      if (targetIndex < 1) return null;
      return {
        direction: 'prev',
        targetIndex,
        mode: 'existing',
        targetLeft: {
          kind: 'writing',
          text: latest[targetIndex - 1] ?? '',
          pageNo: targetIndex,
          totalPages: latest.length,
        },
        target: {
          kind: 'writing',
          text: latest[targetIndex] ?? '',
          pageNo: targetIndex + 1,
          totalPages: latest.length,
        },
      };
    }

    if (request === 'insert') {
      const targetIndex = rightIndex + 2;
      return {
        direction: 'next',
        targetIndex,
        mode: 'insert-sheet',
        targetLeft: {
          kind: 'blank',
          text: '',
          pageNo: targetIndex,
          totalPages: latest.length + 2,
        },
        target: {
          kind: 'blank',
          text: '',
          pageNo: targetIndex + 1,
          totalPages: latest.length + 2,
        },
      };
    }

    const targetIndex = rightIndex + 2;
    if (targetIndex < latest.length) {
      return {
        direction: 'next',
        targetIndex,
        mode: 'existing',
        targetLeft: {
          kind: 'writing',
          text: latest[targetIndex - 1] ?? '',
          pageNo: targetIndex,
          totalPages: latest.length,
        },
        target: {
          kind: 'writing',
          text: latest[targetIndex] ?? '',
          pageNo: targetIndex + 1,
          totalPages: latest.length,
        },
      };
    }
    return {
      direction: 'next',
      targetIndex,
      mode: 'append-sheet',
      targetLeft: {
        kind: 'blank',
        text: '',
        pageNo: targetIndex,
        totalPages: Math.max(latest.length, targetIndex + 1),
      },
      target: {
        kind: 'blank',
        text: '',
        pageNo: targetIndex + 1,
        totalPages: Math.max(latest.length, targetIndex + 1),
      },
    };
  };

  const applyFinalPages = (
    latest: string[],
    mode: PageInsertMode,
    targetIndex: number,
  ): string[] => {
    let nextPages = latest;
    if (mode === 'append-sheet') {
      nextPages = [...nextPages];
      while (nextPages.length <= targetIndex) nextPages.push('');
    } else if (mode === 'insert-sheet') {
      nextPages = [...nextPages];
      nextPages.splice(targetIndex - 1, 0, '', '');
    }
    pagesRef.current = nextPages;
    if (mode !== 'existing') onChange(joinWritingPages(nextPages));
    return nextPages;
  };

  const splitOverflowOnRight = (latest: string[]): string[] => {
    if ((latest[rightIndex] ?? '').trim().length <= WRITING_DESK_PAGE_CAPACITY) {
      return latest;
    }
    const chunks = splitBookWriting(
      latest[rightIndex] ?? '',
      WRITING_DESK_PAGE_CAPACITY,
    );
    if (chunks.length <= 1) return latest;
    const nextPages = [...latest];
    nextPages.splice(rightIndex, 1, ...chunks);
    pagesRef.current = nextPages;
    onChange(joinWritingPages(nextPages));
    return nextPages;
  };

  const finishTurnTo = (targetIndex: number) => {
    setActiveSide('right');
    setPageIndex(targetIndex);
    turningRef.current = false;
    setTurning(false);
    setTurnSide(null);
    setTurnReveal(null);
    sceneRef.current?.focusPage('right');
    requestAnimationFrame(() => {
      sceneRef.current?.setPages(pagesRef.current, targetIndex);
      sceneRef.current?.updateOverlayTransform();
      focusSheet('right');
    });
  };

  const turnWithoutScene = (request: TurnRequest) => {
    let latest = commitSheets();
    if (request === 'prev' && rightIndex <= 1) return;
    if (request === 'next') {
      latest = splitOverflowOnRight(latest);
    }
    const plan = buildTurnTarget(request, latest);
    if (!plan) return;
    applyFinalPages(latest, plan.mode, plan.targetIndex);
    setActiveSide('right');
    setPageIndex(plan.targetIndex);
    requestAnimationFrame(() => focusSheet('right'));
  };

  const beginTurn = (request: TurnRequest) => {
    if (turningRef.current) return;
    const scene = sceneRef.current;
    if (!scene) {
      if (sceneFailure) turnWithoutScene(request);
      return;
    }
    if (panMode) setPanMode(false);

    let latest = commitSheets();
    if (request === 'next') {
      latest = splitOverflowOnRight(latest);
    }
    if (request === 'prev' && rightIndex <= 1) return;
    scene.setPages(latest, rightIndex);

    const plan = buildTurnTarget(request, latest);
    if (!plan) return;

    const started = scene.startTurn({
      direction: plan.direction,
      targetLeft: plan.targetLeft,
      target: plan.target,
      onComplete: () => {
        applyFinalPages(pagesRef.current, plan.mode, plan.targetIndex);
        finishTurnTo(plan.targetIndex);
      },
    });

    if (!started) return;
    turningRef.current = true;
    const revealSide: SheetSide = plan.direction === 'next' ? 'right' : 'left';
    const revealPage = plan.direction === 'next' ? plan.target : plan.targetLeft;
    setTurnSide(revealSide);
    setTurnReveal({
      side: revealSide,
      pageNo: revealPage.pageNo,
      totalPages: revealPage.totalPages,
      text: revealPage.text,
    });
    setTurning(true);
    blurSheets();
    overlayShellRef.current?.classList.add('is-turning');
  };

  const handleZoomIn = () => sceneRef.current?.zoomIn();
  const handleZoomOut = () => sceneRef.current?.zoomOut();
  const handleZoomReset = () => {
    setPanMode(false);
    sceneRef.current?.resetView();
  };
  const switchSheetSide = (side: SheetSide) => {
    setActiveSide(side);
    if (panMode) setPanMode(false);
    blurSheets();
    sceneRef.current?.focusPage(side);
  };
  const togglePanMode = () => {
    if (zoom <= 1.001) return;
    setPanMode((current) => !current);
  };

  const finishLabel = sceneFailure
    ? hasNextPage
      ? '翻到下一页'
      : '新建下一页'
    : hasNextPage
      ? '翻篇 · 下一页'
      : '翻篇 · 新建下一页';

  const sheetStyle = (): React.CSSProperties =>
    ({
      '--writing-accent': cover.accent,
      '--writing-bg': cover.background,
      '--writing-margin': `${layout?.margin ?? 42}px`,
      '--writing-font-size': `${WRITING_BODY_FONT_SIZE * (layout?.fontScale ?? 1)}px`,
      '--writing-line-height': layout?.lineHeight ?? 1.9,
      '--writing-column': `${
        WRITING_BODY_FONT_SIZE * (layout?.fontScale ?? 1) * (layout?.lineHeight ?? 1.9)
      }px`,
    }) as React.CSSProperties;

  return (
    <div className={`book3d-write ${turning ? 'is-turning' : ''}`}>
      <div className="book3d-write__bar">
        <div className="book3d-write__heading">
          <span className="book3d-write__eyebrow">
            <IconBook /> {sceneFailure ? '平面书写 · 兼容模式' : 'THREE.JS · 3D 谱书'}
          </span>
          <strong>{sectionTitle || '谱书正文'}</strong>
          <span className="book3d-write__counter" aria-live="polite">
            左 {leftPageNo} · 右 {rightPageNo} / 共 {pages.length} 页</span>
        </div>
        <div className="book3d-write__actions">
          <button
            type="button"
            className="book3d-soft-btn"
            onClick={() => beginTurn('insert')}
            disabled={turning || !overlayReady}
            title="在当前跨页之后新增一张双面纸，并翻到新的跨页"
          >
            <IconPlus />
            <IconPlus /> 新增一页纸</button>
          <button
            type="button"
            className="book3d-primary-btn"
            onClick={() => beginTurn('next')}
            disabled={turning || !overlayReady}
            title="翻动一张双面纸，下一页内容会随纸背出现（Ctrl/⌘ + Enter）"
          >
            {finishLabel}
            <IconArrowRight />
          </button>
        </div>
      </div>

      <div
        className={`book3d-stage ${turning ? 'is-turning' : ''} ${
          panMode ? 'is-pan-mode' : ''
        } ${zoom > 1.001 ? 'is-zoomed' : ''} ${sceneFailure ? 'is-fallback' : ''}`}
      >
        <div ref={stageRef} className="book3d-stage__scene" aria-hidden="true" />
        <div className="book3d-stage__glow" aria-hidden="true" />
        <div className="book3d-stage__halo" aria-hidden="true" />

        {sceneFailure ? (
          <div className="book3d-fallback-note">
            <strong>已切换为平面书写</strong>
            <span>
              当前浏览器未能创建 WebGL 3D 书页，内容和分页不受影响；开启硬件加速后刷新可重试。</span>
          </div>
        ) : null}

        {compactView && !sceneFailure ? (
          <div className="book3d-side-switch" role="group" aria-label="选择书写页">
            <button
              type="button"
              className={activeSide === 'left' ? 'is-active' : ''}
              onClick={() => switchSheetSide('left')}
              aria-pressed={activeSide === 'left'}
              disabled={turning}
            >
              左页
            </button>
            <button
              type="button"
              className={activeSide === 'right' ? 'is-active' : ''}
              onClick={() => switchSheetSide('right')}
              aria-pressed={activeSide === 'right'}
              disabled={turning}
            >
              右页
            </button>
          </div>
        ) : null}

        <div
          ref={overlayShellRef}
          className={`book3d-overlays ${turning ? 'is-turning' : ''}`}
        >
          <div
            className={`book3d-overlay book3d-overlay--left ${
              overlayReady ? 'is-ready' : ''
            } ${turnSide === 'left' ? 'is-turning' : ''}`}
            style={{
              ...sheetStyle(),
              transform: sceneFailure
                ? undefined
                : overlayTransforms.left ?? undefined,
            }}
            aria-hidden={turning || !overlayReady}
          >
            <WritingPageSheet
              key={`left-${leftIndex}`}
              side="left"
              pageNo={leftPageNo}
              totalPages={pages.length}
              value={leftText}
              projectTitle={project.title}
              familyName={familyName}
              surname={surname}
              sectionTitle={sectionTitle}
              isRtl={isRtl}
              showHeader={showHeader}
              showFooter={showFooter}
              showPageNumber={showPageNumber}
              columnRules={columnRules}
              pageBorder={pageStyle?.border ?? 'none'}
              pagePattern={pageStyle?.pattern ?? 'none'}
              contentRef={leftEditorRef}
              onFocus={() => setActiveSide('left')}
              onInput={() => handleSheetInput('left')}
              onKeyDown={(event) => handleSheetKeyDown('left', event)}
              onPaste={(event) => handleSheetPaste('left', event)}
            />
          </div>

          <div
            className={`book3d-overlay book3d-overlay--right ${
              overlayReady ? 'is-ready' : ''
            } ${turnSide === 'right' ? 'is-turning' : ''}`}
            style={{
              ...sheetStyle(),
              transform: sceneFailure
                ? undefined
                : overlayTransforms.right ?? undefined,
            }}
            aria-hidden={turning || !overlayReady}
          >
            <WritingPageSheet
              key={`right-${rightIndex}`}
              side="right"
              pageNo={rightPageNo}
              totalPages={pages.length}
              value={rightText}
              projectTitle={project.title}
              familyName={familyName}
              surname={surname}
              sectionTitle={sectionTitle}
              isRtl={isRtl}
              showHeader={showHeader}
              showFooter={showFooter}
              showPageNumber={showPageNumber}
              columnRules={columnRules}
              pageBorder={pageStyle?.border ?? 'none'}
              pagePattern={pageStyle?.pattern ?? 'none'}
              contentRef={rightEditorRef}
              onFocus={() => setActiveSide('right')}
              onInput={() => handleSheetInput('right')}
              onKeyDown={(event) => handleSheetKeyDown('right', event)}
              onPaste={(event) => handleSheetPaste('right', event)}
            />
          </div>

          {turnReveal ? (
            <div
              className={`book3d-overlay book3d-overlay--reveal book3d-overlay--${turnReveal.side} is-ready`}
              style={{
                ...sheetStyle(),
                transform:
                  overlayTransforms[turnReveal.side] ?? undefined,
              }}
              aria-hidden="true"
            >
              <WritingPageSheet
                side={turnReveal.side}
                pageNo={turnReveal.pageNo}
                totalPages={turnReveal.totalPages}
                value={turnReveal.text}
                projectTitle={project.title}
                familyName={familyName}
                surname={surname}
                sectionTitle={sectionTitle}
                isRtl={isRtl}
                showHeader={showHeader}
                showFooter={showFooter}
                showPageNumber={showPageNumber}
                columnRules={columnRules}
                pageBorder={pageStyle?.border ?? 'none'}
                pagePattern={pageStyle?.pattern ?? 'none'}
                contentRef={revealEditorRef}
                onFocus={() => undefined}
                onInput={() => undefined}
                onKeyDown={() => undefined}
                onPaste={(event) => event.preventDefault()}
              />
            </div>
          ) : null}
        </div>

        {sceneFailure ? (
          <div className="book3d-fallback-bar">
            <button
              type="button"
              onClick={() => beginTurn('prev')}
              disabled={rightIndex <= 1}
            >
              <IconArrowLeft />
              上一页</button>
            <span>
              左 {leftPageNo} · 右 {rightPageNo} / 共 {pages.length} 页 · 平面书写
            </span>
            <button type="button" onClick={() => beginTurn('next')}>
              {hasNextPage ? '下一页' : '新建下一页'}
              <IconArrowRight />
            </button>
          </div>
        ) : null}

        <div className="book3d-stage__topline">
          <span>3D 线装谱书</span>
          <i />
          <span>{project.title}</span>
        </div>

        <div className="book3d-zoombar" role="group" aria-label="书写区缩放控制">
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={zoom <= 1.001 || turning}
            aria-label="缩小书写区"
            title="缩小"
          >
            −</button>
          <span className="book3d-zoombar__value">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={handleZoomIn}
            disabled={zoom >= 3.19 || turning}
            aria-label="放大书写区"
            title="放大"
          >
            +
          </button>
          <button
            type="button"
            className="book3d-zoombar__fit"
            onClick={handleZoomReset}
            disabled={zoom <= 1.001 || turning}
            aria-label="恢复双页适应"
            title="恢复双页"
          >
            适应
          </button>
          <button
            type="button"
            className={`book3d-zoombar__pan ${panMode ? 'is-active' : ''}`}
            onClick={togglePanMode}
            disabled={zoom <= 1.001 || turning}
            aria-pressed={panMode}
            aria-label={panMode ? '退出移动画面模式' : '进入移动画面模式'}
            title={panMode ? '结束移动，回到书本' : '拖动画布，查看放大的局部'}
          >
            {panMode ? '结束移动' : '移动'}
          </button>
        </div>
        <div className="book3d-zoom-hint" aria-hidden="true">
          {panMode
            ? '拖动画布查看细节，完成后再点「结束移动」继续书写'
            : zoom > 1.001
              ? '滚轮可继续缩放 · 点「移动」拖动画布'
              : '滚轮可放大局部书写 · 最高 320%'}
        </div>

        <button
          type="button"
          className="book3d-turn book3d-turn--prev"
          onClick={() => beginTurn('prev')}
          disabled={turning || rightIndex <= 1 || !overlayReady}
          aria-label="上一页"
          title="上一页"
        >
          <IconArrowLeft />
        </button>
        <button
          type="button"
          className="book3d-turn book3d-turn--next"
          onClick={() => beginTurn('next')}
          disabled={turning || !overlayReady}
          aria-label={hasNextPage ? '下一页' : '新建下一页'}
          title={hasNextPage ? '下一页' : '新建下一页'}
        >
          <IconArrowRight />
        </button>

        <div className="book3d-stage__foot">
          <span className="book3d-stage__page">
            <b>
              {String(leftPageNo).padStart(2, '0')}–{String(rightPageNo).padStart(2, '0')}
            </b>
            <i>/</i>
            {String(pages.length).padStart(2, '0')}
          </span>
          <div className="book3d-capacity">
            <div className="book3d-capacity__track" aria-hidden="true">
              <span
                className={isFull ? 'is-full' : ''}
                style={{ width: `${pageProgress}%` }}
              />
            </div>
            <span className={isFull ? 'is-full' : ''}>
              {isFull
                ? `${activeSide === 'left' ? '左页' : '右页'}已写满，翻篇后可继续写`
                : `${activeSide === 'left' ? '左页' : '右页'} ${characterCount} 字 · 约 ${WRITING_DESK_PAGE_CAPACITY} 字`}
            </span>
          </div>
          <span className="book3d-stage__hint">
            左右两页均可直接书写 · 点「翻篇」或按 Ctrl/⌘ + Enter 进入下一页</span>
        </div>

        <div className={`book3d-turning ${turning ? 'is-visible' : ''}`} aria-live="polite">
          <span />
          正在翻篇…</div>
      </div>

      <div className="book3d-write__foot" id="book3d-writing-help">
        <span>左右纸页都可直接书写 · 回车换列 · 内容自动保存到本机</span>
        <span>
          当前共 <b>{pages.length}</b> 页 · 左右两页同步书写，页数不设上限</span>
      </div>
    </div>
  );
}
