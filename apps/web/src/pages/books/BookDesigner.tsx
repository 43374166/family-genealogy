import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Input, Toast } from '@douyinfe/semi-ui';
import {
  IconDelete,
  IconDownload,
  IconPlus,
  IconUpload,
} from '@douyinfe/semi-icons';
import {
  COVER_OPTIONS,
  LAYOUT_OPTIONS,
  resolvedCover,
  type CoverPattern,
  type PageBorderStyle,
  type PagePatternStyle,
} from './bookModel';
import {
  createCoverDesign,
  createLayoutDesign,
  createPageDesign,
  duplicateCoverDesign,
  duplicateLayoutDesign,
  duplicatePageDesign,
  fileToCoverArtwork,
  previewBookForCover,
  previewBookForDesigns,
  type CoverDesign,
  type DesignLibrary,
  type LayoutDesign,
  type PageDesign,
} from './bookDesigns';
import { BookPageView } from './BookPageView';
import { BookCoverSpread } from './BookCoverSpread';
import {
  CoverDesignCard,
  PageDesignCard,
  SAMPLE_WRITING_PAGE,
} from './DesignPreviews';
import { captureNodePng, downloadDataUrl, safeFilename } from '@/utils/export';

type DesignerSection = 'cover' | 'layout' | 'pages';

const SECTION_COPY: Record<
  DesignerSection,
  { eyebrow: string; title: string; description: string; action: string }
> = {
  cover: {
    eyebrow: 'COVER DESIGN LIBRARY',
    title: '封面设计库',
    description: '像用 PS 一样先设计封面，保存后创建谱书时再选择；与具体谱书解耦。',
    action: '新建封面',
  },
  layout: {
    eyebrow: 'LAYOUT DESIGN LIBRARY',
    title: '排版设计库',
    description: '字号、行距、页边距保存为独立排版方案，创建谱书时选择套用。',
    action: '新建排版',
  },
  pages: {
    eyebrow: 'PAGE DESIGN LIBRARY',
    title: '页内设计库',
    description: '边框、花纹、页眉页脚和竖线保存为页内样式，创建谱书时选择套用。',
    action: '新建页内样式',
  },
};

function designStamp(): string {
  return new Date().toISOString();
}

export function BookDesigner({
  section,
  familyId,
  familyName,
  surname,
  library,
  onChange,
}: {
  section: DesignerSection;
  familyId: string;
  familyName: string;
  surname: string;
  library: DesignLibrary;
  onChange: (next: DesignLibrary) => void;
}) {
  const list: Array<CoverDesign | LayoutDesign | PageDesign> =
    section === 'cover'
      ? library.covers
      : section === 'layout'
        ? library.layouts
        : library.pages;
  const [activeId, setActiveId] = useState('');
  useEffect(() => {
    if (!list.some((item) => item.id === activeId)) {
      setActiveId(list[0]?.id ?? '');
    }
  }, [activeId, list]);
  const copy = SECTION_COPY[section];
  const activeCover = library.covers.find((item) => item.id === activeId) ?? null;
  const activeLayout = library.layouts.find((item) => item.id === activeId) ?? null;
  const activePage = library.pages.find((item) => item.id === activeId) ?? null;

  const addDesign = () => {
    if (section === 'cover') {
      const design = createCoverDesign(familyId, familyName, surname);
      onChange({ ...library, covers: [...library.covers, design] });
      setActiveId(design.id);
    } else if (section === 'layout') {
      const design = createLayoutDesign(familyId);
      onChange({ ...library, layouts: [...library.layouts, design] });
      setActiveId(design.id);
    } else {
      const design = createPageDesign(familyId);
      onChange({ ...library, pages: [...library.pages, design] });
      setActiveId(design.id);
    }
  };

  return (
    <div className="design-studio">
      <div className="design-studio__head">
        <div>
          <span>{copy.eyebrow}</span>
          <h2>{copy.title}</h2>
          <p>{copy.description}</p>
        </div>
        <div className="design-studio__head-actions">
          <small>设计自动保存在本机</small>
          <Button theme="solid" type="primary" icon={<IconPlus />} onClick={addDesign}>
            {copy.action}
          </Button>
        </div>
      </div>

      <div className="design-library" aria-label={copy.title}>
        {section === 'cover'
          ? library.covers.map((design) => (
              <CoverDesignCard
                key={design.id}
                design={design}
                familyName={familyName}
                surname={surname}
                active={design.id === activeId}
                onSelect={() => setActiveId(design.id)}
              />
            ))
          : null}
        {section === 'layout'
          ? library.layouts.map((design) => (
              <button
                type="button"
                key={design.id}
                className={`design-card design-card--layout ${
                  design.id === activeId ? 'is-active' : ''
                }`}
                onClick={() => setActiveId(design.id)}
                aria-pressed={design.id === activeId}
              >
                <span className={`book-layout-preview book-layout-preview--${design.layoutId}`}>
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <span className="design-card__name">{design.name}</span>
                <small>{LAYOUT_OPTIONS.find((item) => item.id === design.layoutId)?.name}</small>
              </button>
            ))
          : null}
        {section === 'pages'
          ? library.pages.map((design) => (
              <PageDesignCard
                key={design.id}
                design={design}
                familyName={familyName}
                surname={surname}
                active={design.id === activeId}
                onSelect={() => setActiveId(design.id)}
              />
            ))
          : null}
        {!list.length ? (
          <div className="design-library__empty">
            <p>这个设计库还是空的。</p>
            <Button theme="light" icon={<IconPlus />} onClick={addDesign}>
              {copy.action}
            </Button>
          </div>
        ) : null}
      </div>

      {section === 'cover' && activeCover ? (
        <CoverDesignEditor
          design={activeCover}
          familyName={familyName}
          surname={surname}
          onChange={(next) =>
            onChange({
              ...library,
              covers: library.covers.map((item) => (item.id === next.id ? next : item)),
            })
          }
          onDelete={() => {
            if (!window.confirm(`确定删除封面设计「${activeCover.name}」吗？`)) return;
            onChange({
              ...library,
              covers: library.covers.filter((item) => item.id !== activeCover.id),
            });
          }}
          onDuplicate={() => {
            const copyDesign = duplicateCoverDesign(activeCover);
            onChange({ ...library, covers: [...library.covers, copyDesign] });
            setActiveId(copyDesign.id);
          }}
          onCreateFromPng={(artwork, name) => {
            const design = createCoverDesign(familyId, familyName, surname, {
              name,
              artwork,
            });
            onChange({ ...library, covers: [...library.covers, design] });
            setActiveId(design.id);
          }}
        />
      ) : null}

      {section === 'layout' && activeLayout ? (
        <LayoutDesignEditor
          design={activeLayout}
          familyId={familyId}
          familyName={familyName}
          surname={surname}
          onChange={(next) =>
            onChange({
              ...library,
              layouts: library.layouts.map((item) => (item.id === next.id ? next : item)),
            })
          }
          onDelete={() => {
            if (!window.confirm(`确定删除排版设计「${activeLayout.name}」吗？`)) return;
            onChange({
              ...library,
              layouts: library.layouts.filter((item) => item.id !== activeLayout.id),
            });
          }}
          onDuplicate={() => {
            const copyDesign = duplicateLayoutDesign(activeLayout);
            onChange({ ...library, layouts: [...library.layouts, copyDesign] });
            setActiveId(copyDesign.id);
          }}
        />
      ) : null}

      {section === 'pages' && activePage ? (
        <PageDesignEditor
          design={activePage}
          familyId={familyId}
          familyName={familyName}
          surname={surname}
          onChange={(next) =>
            onChange({
              ...library,
              pages: library.pages.map((item) => (item.id === next.id ? next : item)),
            })
          }
          onDelete={() => {
            if (!window.confirm(`确定删除页内样式「${activePage.name}」吗？`)) return;
            onChange({
              ...library,
              pages: library.pages.filter((item) => item.id !== activePage.id),
            });
          }}
          onDuplicate={() => {
            const copyDesign = duplicatePageDesign(activePage);
            onChange({ ...library, pages: [...library.pages, copyDesign] });
            setActiveId(copyDesign.id);
          }}
        />
      ) : null}
    </div>
  );
}

function DesignEditorActions({
  onDuplicate,
  onDelete,
  children,
}: {
  onDuplicate: () => void;
  onDelete: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="design-editor__actions">
      {children}
      <Button theme="borderless" onClick={onDuplicate}>
        复制设计
      </Button>
      <Button theme="borderless" type="danger" icon={<IconDelete />} onClick={onDelete}>
        删除
      </Button>
    </div>
  );
}

function CoverDesignEditor({
  design,
  familyName,
  surname,
  onChange,
  onDelete,
  onDuplicate,
  onCreateFromPng,
}: {
  design: CoverDesign;
  familyName: string;
  surname: string;
  onChange: (design: CoverDesign) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onCreateFromPng: (artwork: NonNullable<CoverDesign['artwork']>, name: string) => void;
}) {
  const exportRef = useRef<HTMLDivElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const newInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const preview = useMemo(
    () => previewBookForCover(design, familyName, surname),
    [design, familyName, surname],
  );
  const cover = resolvedCover(preview);
  const artwork = design.artwork;

  const patch = (next: Partial<CoverDesign>) =>
    onChange({ ...design, ...next, updatedAt: designStamp() });

  const patchPalette = (next: Partial<CoverDesign['palette']>) =>
    onChange({
      ...design,
      palette: { ...design.palette, ...next },
      updatedAt: designStamp(),
    });

  const handleNewPng = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const art = await fileToCoverArtwork(file);
      const name = file.name.replace(/\.[^.]+$/, '') || '导入的封面';
      onCreateFromPng(art, name);
      Toast.success('PNG 封面已加入设计库');
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '封面图片读取失败');
    } finally {
      setBusy(false);
      if (newInputRef.current) newInputRef.current.value = '';
    }
  };

  const handleReplacePng = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const art = await fileToCoverArtwork(file);
      patch({ artwork: art });
      Toast.success('已替换当前封面图');
    } catch (error) {
      Toast.error(error instanceof Error ? error.message : '封面图片读取失败');
    } finally {
      setBusy(false);
      if (replaceInputRef.current) replaceInputRef.current.value = '';
    }
  };

  const exportPng = async () => {
    if (!exportRef.current) return;
    setBusy(true);
    try {
      const dataUrl = await captureNodePng(exportRef.current, {
        pixelRatio: 4,
        backgroundColor: '#f6f5ef',
      });
      downloadDataUrl(
        dataUrl,
        `${safeFilename(`${design.name}-封面`, 'cover')}.png`,
      );
      Toast.success('封面 PNG 已导出');
    } catch {
      Toast.error('封面 PNG 导出失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="design-editor">
      <div className="design-editor__head">
        <div>
          <span>EDITING COVER</span>
          <h3>{design.name}</h3>
          <p>封面图会作为设计资产保存；创建谱书时选择后套用。</p>
        </div>
        <DesignEditorActions onDuplicate={onDuplicate} onDelete={onDelete}>
          <Button
            theme="light"
            icon={<IconUpload />}
            loading={busy}
            onClick={() => newInputRef.current?.click()}
          >
            导入 PNG 新封面
          </Button>
          <Button
            theme="light"
            icon={<IconDownload />}
            loading={busy}
            onClick={exportPng}
          >
            导出 PNG
          </Button>
        </DesignEditorActions>
      </div>

      <div className="design-editor__form">
        <label>
          <span>设计名称</span>
          <Input value={design.name} onChange={(value) => patch({ name: value })} />
        </label>
        <label>
          <span>封面底版</span>
          <select
            value={design.coverId}
            onChange={(event) =>
              patch({ coverId: event.target.value as CoverDesign['coverId'] })
            }
          >
            {COVER_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>预览书名</span>
          <Input
            value={design.sampleTitle}
            onChange={(value) => patch({ sampleTitle: value })}
          />
        </label>
        <label>
          <span>预览堂号</span>
          <Input
            value={design.sampleHall}
            onChange={(value) => patch({ sampleHall: value })}
          />
        </label>
      </div>

      <div className="studio-design-controls studio-design-controls--cover">
        <label>
          <span>封面底色</span>
          <input
            type="color"
            value={cover.background}
            onChange={(event) => patchPalette({ background: event.target.value })}
          />
        </label>
        <label>
          <span>题字颜色</span>
          <input
            type="color"
            value={cover.ink}
            onChange={(event) => patchPalette({ ink: event.target.value })}
          />
        </label>
        <label>
          <span>印章 / 线条</span>
          <input
            type="color"
            value={cover.accent}
            onChange={(event) => patchPalette({ accent: event.target.value })}
          />
        </label>
        <label>
          <span>底纹</span>
          <select
            value={design.palette.pattern ?? cover.pattern}
            onChange={(event) =>
              patchPalette({ pattern: event.target.value as CoverPattern })
            }
          >
            <option value="none">无</option>
            <option value="paper">宣纸</option>
            <option value="cloth">布纹</option>
            <option value="silk">绢丝</option>
            <option value="grid">网格</option>
            <option value="stitch">线装</option>
          </select>
        </label>
        <button
          type="button"
          className="studio-reset"
          onClick={() => patchPalette({ background: undefined, ink: undefined, accent: undefined, pattern: undefined })}
        >
          使用底版原色
        </button>
      </div>

      <div className="design-cover-workbench">
        <div className="design-cover-front">
          <span className="studio-cover-stage__label">封面正面 · 用于导出 PNG</span>
          <div className="design-cover-front__frame">
            <BookPageView
              page={{ id: 'cover', kind: 'cover' }}
              project={preview}
              familyName={familyName}
              surname={surname}
            />
          </div>
          <div className="design-cover-artwork-actions">
            {artwork ? (
              <>
                <label className="design-inline-check">
                  <input
                    type="checkbox"
                    checked={artwork.includeText}
                    onChange={(event) =>
                      patch({
                        artwork: { ...artwork, includeText: event.target.checked },
                      })
                    }
                  />
                  PNG 已含书名，不再叠加文字
                </label>
                <label>
                  <span>图片适配</span>
                  <select
                    value={artwork.fit}
                    onChange={(event) =>
                      patch({
                        artwork: {
                          ...artwork,
                          fit: event.target.value as 'cover' | 'contain',
                        },
                      })
                    }
                  >
                    <option value="cover">铺满裁切</option>
                    <option value="contain">完整显示</option>
                  </select>
                </label>
                <Button
                  theme="borderless"
                  icon={<IconUpload />}
                  onClick={() => replaceInputRef.current?.click()}
                >
                  替换封面图
                </Button>
                <Button
                  theme="borderless"
                  type="danger"
                  icon={<IconDelete />}
                  onClick={() => patch({ artwork: undefined })}
                >
                  移除封面图
                </Button>
              </>
            ) : (
              <Button
                theme="light"
                icon={<IconUpload />}
                onClick={() => replaceInputRef.current?.click()}
              >
                为当前设计上传 PNG
              </Button>
            )}
          </div>
        </div>
        <div className="design-cover-spread-preview">
          <span className="studio-cover-stage__label">封面展开图 · 封底 / 书脊 / 封面</span>
          <div className="studio-cover-stage design-cover-spread-preview__stage">
            <BookCoverSpread
              project={preview}
              pageCount={120}
              familyName={familyName}
              surname={surname}
            />
          </div>
        </div>
      </div>

      <input
        ref={newInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(event) => void handleNewPng(event.target.files?.[0])}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(event) => void handleReplacePng(event.target.files?.[0])}
      />
      <div ref={exportRef} className="design-export-host" aria-hidden="true">
        <BookPageView
          page={{ id: 'cover', kind: 'cover' }}
          project={preview}
          familyName={familyName}
          surname={surname}
        />
      </div>
    </section>
  );
}

function LayoutDesignEditor({
  design,
  familyId,
  familyName,
  surname,
  onChange,
  onDelete,
  onDuplicate,
}: {
  design: LayoutDesign;
  familyId: string;
  familyName: string;
  surname: string;
  onChange: (design: LayoutDesign) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}) {
  const preview = useMemo(
    () =>
      previewBookForDesigns(familyId, familyName, surname, {
        layout: design,
      }),
    [design, familyId, familyName, surname],
  );
  const patch = (next: Partial<LayoutDesign>) =>
    onChange({ ...design, ...next, updatedAt: designStamp() });
  const patchStyle = (next: Partial<LayoutDesign['style']>) =>
    onChange({
      ...design,
      style: { ...design.style, ...next },
      updatedAt: designStamp(),
    });

  return (
    <section className="design-editor">
      <div className="design-editor__head">
        <div>
          <span>EDITING LAYOUT</span>
          <h3>{design.name}</h3>
          <p>只保存排版参数；不会写入任何谱书内容。</p>
        </div>
        <DesignEditorActions onDuplicate={onDuplicate} onDelete={onDelete} />
      </div>

      <div className="design-editor__form">
        <label>
          <span>设计名称</span>
          <Input value={design.name} onChange={(value) => patch({ name: value })} />
        </label>
        <label>
          <span>母版</span>
          <select
            value={design.layoutId}
            onChange={(event) =>
              patch({ layoutId: event.target.value as LayoutDesign['layoutId'] })
            }
          >
            {LAYOUT_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="studio-design-controls">
        <label>
          <span>字号 {Math.round(design.style.fontScale * 100)}%</span>
          <input
            type="range"
            min="0.8"
            max="1.3"
            step="0.05"
            value={design.style.fontScale}
            onChange={(event) => patchStyle({ fontScale: Number(event.target.value) })}
          />
        </label>
        <label>
          <span>行距 {design.style.lineHeight.toFixed(1)}</span>
          <input
            type="range"
            min="1.5"
            max="2.4"
            step="0.1"
            value={design.style.lineHeight}
            onChange={(event) => patchStyle({ lineHeight: Number(event.target.value) })}
          />
        </label>
        <label>
          <span>页边距 {design.style.margin}px</span>
          <input
            type="range"
            min="24"
            max="64"
            step="2"
            value={design.style.margin}
            onChange={(event) => patchStyle({ margin: Number(event.target.value) })}
          />
        </label>
        <button
          type="button"
          className="studio-reset"
          onClick={() => patchStyle({ fontScale: 1, lineHeight: 1.9, margin: 42 })}
        >
          恢复默认
        </button>
      </div>

      <div className="studio-layout-samples">
        <div className="studio-page-sample">
          <BookPageView
            page={SAMPLE_WRITING_PAGE}
            project={preview}
            familyName={familyName}
            surname={surname}
          />
        </div>
      </div>
    </section>
  );
}

function PageDesignEditor({
  design,
  familyId,
  familyName,
  surname,
  onChange,
  onDelete,
  onDuplicate,
}: {
  design: PageDesign;
  familyId: string;
  familyName: string;
  surname: string;
  onChange: (design: PageDesign) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}) {
  const preview = useMemo(
    () =>
      previewBookForDesigns(familyId, familyName, surname, {
        page: design,
      }),
    [design, familyId, familyName, surname],
  );
  const patch = (next: Partial<PageDesign>) =>
    onChange({ ...design, ...next, updatedAt: designStamp() });
  const patchStyle = (next: Partial<PageDesign['style']>) =>
    onChange({
      ...design,
      style: { ...design.style, ...next },
      updatedAt: designStamp(),
    });

  return (
    <section className="design-editor">
      <div className="design-editor__head">
        <div>
          <span>EDITING PAGE STYLE</span>
          <h3>{design.name}</h3>
          <p>边框、花纹和页内结构独立保存，创建谱书时选择套用。</p>
        </div>
        <DesignEditorActions onDuplicate={onDuplicate} onDelete={onDelete} />
      </div>

      <div className="design-editor__form">
        <label>
          <span>设计名称</span>
          <Input value={design.name} onChange={(value) => patch({ name: value })} />
        </label>
        <label>
          <span>边框</span>
          <select
            value={design.style.border}
            onChange={(event) =>
              patchStyle({ border: event.target.value as PageBorderStyle })
            }
          >
            <option value="none">无边框</option>
            <option value="single">单线</option>
            <option value="double">双线</option>
            <option value="corner">角花</option>
          </select>
        </label>
        <label>
          <span>花纹</span>
          <select
            value={design.style.pattern}
            onChange={(event) =>
              patchStyle({ pattern: event.target.value as PagePatternStyle })
            }
          >
            <option value="none">无花纹</option>
            <option value="paper">宣纸</option>
            <option value="cloud">云纹</option>
            <option value="bamboo">竹影</option>
          </select>
        </label>
      </div>

      <div className="studio-page-toggles design-page-toggles">
        {(
          [
            ['titlePage', '扉页'],
            ['header', '页眉'],
            ['footer', '页脚'],
            ['pageNumber', '页码'],
            ['columnRules', '竖线'],
          ] as const
        ).map(([key, label]) => (
          <button
            type="button"
            key={key}
            className={design.style[key] ? 'is-active' : ''}
            onClick={() => patchStyle({ [key]: !design.style[key] })}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="design-page-samples">
        <div className="studio-page-sample">
          <BookPageView
            page={SAMPLE_WRITING_PAGE}
            project={preview}
            familyName={familyName}
            surname={surname}
          />
        </div>
        <div className="studio-page-sample">
          <BookPageView
            page={{ id: 'design-sample-title', kind: 'title' }}
            project={preview}
            familyName={familyName}
            surname={surname}
          />
        </div>
      </div>
    </section>
  );
}
