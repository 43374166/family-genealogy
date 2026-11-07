import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button, Input, Toast } from '@douyinfe/semi-ui';
import {
  IconArrowLeft,
  IconArrowRight,
  IconBook,
  IconClose,
  IconDelete,
  IconEdit,
  IconEyeOpened,
  IconPlus,
  IconSave,
} from '@douyinfe/semi-icons';
import { PageHeader } from '@/components/PageHeader';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAppSelector } from '@/store/hooks';
import {
  COVER_OPTIONS,
  DEFAULT_BOOK_DESIGN,
  LAYOUT_OPTIONS,
  formBookPages,
  layoutOption,
  loadBooks,
  newBook,
  resolvedCover,
  saveBooks,
  type CoverPattern,
  type BookProject,
  type BookWritingSection,
} from './bookModel';
import { BookPreview } from './BookPreview';
import { BookCoverSpread } from './BookCoverSpread';
import { BookPageView } from './BookPageView';
import { BookWritingEditor } from './BookWritingEditor';
import './BooksPage.scss';

type StudioSection = 'cover' | 'layout' | 'pages' | 'write';

const SECTION_META: Record<StudioSection, { title: string; eyebrow: string; description: string }> = {
  cover: {
    title: '封面设计',
    eyebrow: 'BOOK COVER',
    description: '先确定封面气质、堂号与书名，再查看封底、书脊和封面展开图。',
  },
  layout: {
    title: '排版设计',
    eyebrow: 'BOOK LAYOUT',
    description: '选择内页母版，自己调字号、行距和页边距，只排你写的正文。',
  },
  pages: {
    title: '页内设计',
    eyebrow: 'PAGE DESIGN',
    description: '设置扉页、页眉页脚、页码和竖线；只排版你自己写的内容。',
  },
  write: {
    title: '谱书书写',
    eyebrow: 'BOOK WRITING',
    description: '完全由你自己书写，不自动带入族谱树或人物资料。竖排时从左往右成列。',
  },
};

const STEPS = ['封面选择', '版式设计', '书名信息', '制作成谱书'];

export default function BooksPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const section: StudioSection = pathname.endsWith('/cover')
    ? 'cover'
    : pathname.endsWith('/layout')
      ? 'layout'
      : pathname.endsWith('/pages')
        ? 'pages'
        : 'write';
  const meta = SECTION_META[section];
  useDocumentTitle(meta.title);
  const auth = useAppSelector((state) => state.auth);
  const familyId = auth.family?.id ?? '';
  const familyName = auth.family?.name ?? '家族';
  const surname = auth.family?.surname ?? '';
  const [books, setBooks] = useState<BookProject[]>(() =>
    familyId ? loadBooks(familyId) : [],
  );
  const [editor, setEditor] = useState<BookProject | null>(null);
  const [step, setStep] = useState(0);
  const [preview, setPreview] = useState<BookProject | null>(null);
  const [building, setBuilding] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [activeSectionId, setActiveSectionId] = useState('');

  useEffect(() => {
    if (familyId) setBooks(loadBooks(familyId));
  }, [familyId]);

  useEffect(() => {
    if (familyId) saveBooks(familyId, books);
  }, [books, familyId]);

  const selected = useMemo(
    () => books.find((book) => book.id === selectedId) ?? books[0] ?? null,
    [books, selectedId],
  );
  const currentCover = selected ? resolvedCover(selected) : null;
  const pages = useMemo(
    () => (selected ? formBookPages(selected) : []),
    [selected],
  );
  const activeSection = useMemo(
    () =>
      selected?.writing.find((item) => item.id === activeSectionId) ??
      selected?.writing[0] ??
      null,
    [activeSectionId, selected],
  );

  useEffect(() => {
    if (!books.length) {
      setSelectedId('');
      return;
    }
    if (!books.some((book) => book.id === selectedId)) {
      setSelectedId(books[0].id);
    }
  }, [books, selectedId]);

  useEffect(() => {
    if (!selected?.writing.length) {
      setActiveSectionId('');
      return;
    }
    if (!selected.writing.some((item) => item.id === activeSectionId)) {
      setActiveSectionId(selected.writing[0].id);
    }
  }, [activeSectionId, selected]);

  const startCreate = () => {
    const draft = newBook(familyId, familyName, surname);
    setEditor(draft);
    setStep(0);
  };

  const startEdit = (book: BookProject) => {
    setEditor({ ...book });
    setStep(0);
  };

  const updateEditor = (patch: Partial<BookProject>) => {
    setEditor((current) => (current ? { ...current, ...patch } : current));
  };

  const persist = (book: BookProject): BookProject => {
    const saved = { ...book, updatedAt: new Date().toISOString() };
    setBooks((current) => {
      const exists = current.some((item) => item.id === saved.id);
      return exists
        ? current.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...current];
    });
    return saved;
  };

  const finish = () => {
    if (!editor) return;
    if (!editor.title.trim()) {
      Toast.warning('请先填写谱书名称');
      setStep(2);
      return;
    }
    setBuilding(true);
    window.setTimeout(() => {
      const saved = persist({ ...editor, builtAt: new Date().toISOString() });
      setBuilding(false);
      setEditor(null);
      setSelectedId(saved.id);
      setPreview(saved);
      Toast.success('谱书已制作完成');
    }, 700);
  };

  const removeBook = (book: BookProject) => {
    if (!window.confirm(`确定删除《${book.title}》吗？`)) return;
    setBooks((current) => current.filter((item) => item.id !== book.id));
    Toast.success('已删除谱书');
  };

  const updateSelected = (patch: Partial<BookProject>) => {
    if (!selected) return;
    persist({ ...selected, ...patch });
  };

  const updateCoverPalette = (patch: Partial<BookProject['design']['coverPalette']>) => {
    if (!selected) return;
    updateSelected({
      design: {
        ...selected.design,
        coverPalette: { ...selected.design.coverPalette, ...patch },
      },
    });
  };

  const updateLayoutStyle = (patch: Partial<BookProject['design']['layout']>) => {
    if (!selected) return;
    updateSelected({
      design: {
        ...selected.design,
        layout: { ...selected.design.layout, ...patch },
      },
    });
  };

  const updatePageStyle = (patch: Partial<BookProject['design']['page']>) => {
    if (!selected) return;
    updateSelected({
      design: {
        ...selected.design,
        page: { ...selected.design.page, ...patch },
      },
    });
  };

  const updateWriting = (next: BookWritingSection[]) => {
    updateSelected({ writing: next });
  };

  const addWritingSection = () => {
    if (!selected) return;
    const section: BookWritingSection = {
      id: `section-${Date.now()}`,
      title: '新章节',
      body: '',
    };
    updateWriting([...selected.writing, section]);
    setActiveSectionId(section.id);
  };

  const removeWritingSection = (id: string) => {
    if (!selected) return;
    updateWriting(selected.writing.filter((item) => item.id !== id));
  };

  const patchWritingSection = (id: string, patch: Partial<BookWritingSection>) => {
    if (!selected) return;
    updateWriting(
      selected.writing.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };

  return (
    <div className="app-page books-page">
      <PageHeader
        eyebrow={meta.eyebrow}
        title={meta.title}
        description={meta.description}
        actions={
          <>
            {selected ? (
              <Button
                theme="borderless"
                icon={<IconEyeOpened />}
                onClick={() => setPreview(selected)}
              >
                翻书预览
              </Button>
            ) : null}
            {section === 'write' ? (
              <Button theme="solid" type="primary" icon={<IconPlus />} onClick={startCreate}>
                新建谱书
              </Button>
            ) : null}
          </>
        }
      />

      {!books.length ? (
        <section className="books-empty surface-card">
          <div className="books-empty__icon">
            <IconBook />
          </div>
          <h2>还没有谱书</h2>
          <p>
            {section === 'write'
              ? '先创建一部谱书，再选择封面、版式并开始书写。'
              : '封面、排版和页内设计只针对已有谱书。请先到「谱书书写」创建谱书。'}
          </p>
          <Button
            theme="solid"
            type="primary"
            icon={section === 'write' ? <IconPlus /> : <IconArrowRight />}
            onClick={() =>
              section === 'write' ? startCreate() : navigate('/books')
            }
          >
            {section === 'write' ? '新建第一部谱书' : '去创建谱书'}
          </Button>
        </section>
      ) : (
        <>
          <section className="studio-bookbar" aria-label="我的谱书">
            <div className="studio-bookbar__list">
              {books.map((book) => {
                const cover = resolvedCover(book);
                return (
                  <button
                    type="button"
                    key={book.id}
                    className={`studio-book ${selected?.id === book.id ? 'is-active' : ''}`}
                    onClick={() => setSelectedId(book.id)}
                    title={book.title}
                  >
                    <span
                      className="studio-book__cover"
                      style={
                        {
                          '--cover-bg': cover.background,
                          '--cover-bg-dark': cover.backgroundDark,
                          '--cover-accent': cover.accent,
                          '--cover-ink': cover.ink,
                        } as React.CSSProperties
                      }
                    >
                      <i>{surname || '家'}氏</i>
                      <strong>{book.title}</strong>
                    </span>
                    <span className="studio-book__title">{book.title}</span>
                  </button>
                );
              })}
            </div>
            {section === 'write' ? (
              <Button theme="light" icon={<IconPlus />} onClick={startCreate}>
                新建
              </Button>
            ) : null}
          </section>

          {selected ? (
            <div className="book-studio">
              <div className="book-studio__heading">
                <div>
                  <span className="book-studio__kicker">{layoutOption(selected.layoutId).name}</span>
                  <h2>{selected.title}</h2>
                  <p>
                    {selected.hallName || '未填写堂号'} · 内页 {Math.max(0, pages.length - 1)} 页
                    · {selected.builtAt ? '已制作' : '草稿'}
                  </p>
                </div>
                <div className="book-studio__heading-actions">
                  <Button theme="borderless" icon={<IconEdit />} onClick={() => startEdit(selected)}>
                    编辑信息
                  </Button>
                  <Button
                    theme="borderless"
                    icon={<IconDelete />}
                    onClick={() => removeBook(selected)}
                  >
                    删除
                  </Button>
                </div>
              </div>

              {section === 'cover' ? (
                <section className="studio-panel">
                  <div className="studio-panel__head">
                    <div>
                      <span>STEP 01</span>
                      <h3>封面模板</h3>
                      <p>选择封面材质与颜色，堂号和书名会同步到封面展开图。</p>
                    </div>
                    <label className="studio-inline-field">
                      <span>堂号 / 宗祠</span>
                      <Input
                        value={selected.hallName}
                        onChange={(value) => updateSelected({ hallName: value })}
                        placeholder="例如：四知堂"
                      />
                    </label>
                  </div>
                  <div className="book-cover-options">
                    {COVER_OPTIONS.map((option) => (
                      <button
                        type="button"
                        key={option.id}
                        className={selected.coverId === option.id ? 'is-active' : ''}
                        onClick={() =>
                          updateSelected({
                            coverId: option.id,
                            design: { ...selected.design, coverPalette: {} },
                          })
                        }
                      >
                        <span
                          className="book-cover-swatch"
                          style={
                            {
                              '--cover-bg': option.background,
                              '--cover-bg-dark': option.backgroundDark,
                              '--cover-accent': option.accent,
                              '--cover-ink': option.ink,
                            } as React.CSSProperties
                          }
                        >
                          <i>{surname || '家'}氏</i>
                          <strong>{selected.title}</strong>
                          <small>{selected.hallName || familyName}</small>
                        </span>
                        <b>{option.name}</b>
                        <small>{option.description}</small>
                      </button>
                    ))}
                  </div>
                  <div className="studio-design-controls studio-design-controls--cover">
                    <label>
                      <span>封面底色</span>
                      <input
                        type="color"
                        value={currentCover?.background ?? '#f1ead8'}
                        onChange={(event) => updateCoverPalette({ background: event.target.value })}
                      />
                    </label>
                    <label>
                      <span>题字颜色</span>
                      <input
                        type="color"
                        value={currentCover?.ink ?? '#3b342a'}
                        onChange={(event) => updateCoverPalette({ ink: event.target.value })}
                      />
                    </label>
                    <label>
                      <span>印章/线条</span>
                      <input
                        type="color"
                        value={currentCover?.accent ?? '#9d3e32'}
                        onChange={(event) => updateCoverPalette({ accent: event.target.value })}
                      />
                    </label>
                    <label>
                      <span>底纹</span>
                      <select
                        value={
                          selected.design.coverPalette.pattern ??
                          currentCover?.pattern ??
                          'none'
                        }
                        onChange={(event) =>
                          updateCoverPalette({
                            pattern: event.target.value as CoverPattern,
                          })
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
                      onClick={() =>
                        updateSelected({
                          design: { ...selected.design, coverPalette: {} },
                        })
                      }
                    >
                      使用模板原色
                    </button>
                  </div>
                  <div className="studio-cover-stage">
                    <div className="studio-cover-stage__label">封面展开图 · 封底 / 书脊 / 封面</div>
                    <BookCoverSpread
                      project={selected}
                      pageCount={Math.max(0, pages.length - 1)}
                      familyName={familyName}
                      surname={surname}
                    />
                  </div>
                </section>
              ) : null}

              {section === 'layout' ? (
                <section className="studio-panel">
                  <div className="studio-panel__head">
                    <div>
                      <span>STEP 02</span>
                      <h3>内页排版</h3>
                      <p>只排版你自己写的正文。字号、行距、页边距都可以直接调整。</p>
                    </div>
                  </div>
                  <div className="book-layout-options">
                    {LAYOUT_OPTIONS.map((option) => (
                      <button
                        type="button"
                        key={option.id}
                        className={selected.layoutId === option.id ? 'is-active' : ''}
                        onClick={() => updateSelected({ layoutId: option.id })}
                      >
                        <span className={`book-layout-preview book-layout-preview--${option.id}`}>
                          <i />
                          <i />
                          <i />
                          <i />
                        </span>
                        <b>{option.name}</b>
                        <small>{option.description}</small>
                      </button>
                    ))}
                  </div>
                  <div className="studio-design-controls">
                    <label>
                      <span>字号 {Math.round(selected.design.layout.fontScale * 100)}%</span>
                      <input
                        type="range"
                        min="0.8"
                        max="1.3"
                        step="0.05"
                        value={selected.design.layout.fontScale}
                        onChange={(event) =>
                          updateLayoutStyle({ fontScale: Number(event.target.value) })
                        }
                      />
                    </label>
                    <label>
                      <span>行距 {selected.design.layout.lineHeight.toFixed(1)}</span>
                      <input
                        type="range"
                        min="1.5"
                        max="2.4"
                        step="0.1"
                        value={selected.design.layout.lineHeight}
                        onChange={(event) =>
                          updateLayoutStyle({ lineHeight: Number(event.target.value) })
                        }
                      />
                    </label>
                    <label>
                      <span>页边距 {selected.design.layout.margin}px</span>
                      <input
                        type="range"
                        min="24"
                        max="64"
                        step="2"
                        value={selected.design.layout.margin}
                        onChange={(event) =>
                          updateLayoutStyle({ margin: Number(event.target.value) })
                        }
                      />
                    </label>
                    <button
                      type="button"
                      className="studio-reset"
                      onClick={() => updateLayoutStyle({ ...DEFAULT_BOOK_DESIGN.layout })}
                    >
                      恢复默认
                    </button>
                  </div>
                  <div className="studio-layout-samples">
                    <div className="studio-page-sample">
                      <BookPageView
                        page={{
                          id: 'layout-sample',
                          kind: 'writing',
                          sectionTitle: '正文示例',
                          body: '这是你自己写的正文排版示例。\n换列、字号、行距和页边距都会随设计变化。',
                        }}
                        project={selected}
                        familyName={familyName}
                        surname={surname}
                        />
                    </div>
                  </div>
                </section>
              ) : null}

              {section === 'pages' ? (
                <section className="studio-panel">
                  <div className="studio-panel__head">
                    <div>
                      <span>STEP 03</span>
                      <h3>页内结构</h3>
                      <p>
                        只包含你自己写的内容。内页共 {Math.max(0, pages.length - 1)} 页，
                        已按双面装订补足偶数页。
                      </p>
                    </div>
                    <div className="studio-page-toggles">
                      <button
                        type="button"
                        className={selected.design.page.titlePage ? 'is-active' : ''}
                        onClick={() => updatePageStyle({ titlePage: !selected.design.page.titlePage })}
                      >
                        扉页
                      </button>
                      <button
                        type="button"
                        className={selected.design.page.header ? 'is-active' : ''}
                        onClick={() => updatePageStyle({ header: !selected.design.page.header })}
                      >
                        页眉
                      </button>
                      <button
                        type="button"
                        className={selected.design.page.footer ? 'is-active' : ''}
                        onClick={() => updatePageStyle({ footer: !selected.design.page.footer })}
                      >
                        页脚
                      </button>
                      <button
                        type="button"
                        className={selected.design.page.pageNumber ? 'is-active' : ''}
                        onClick={() => updatePageStyle({ pageNumber: !selected.design.page.pageNumber })}
                      >
                        页码
                      </button>
                      <button
                        type="button"
                        className={selected.design.page.columnRules ? 'is-active' : ''}
                        onClick={() => updatePageStyle({ columnRules: !selected.design.page.columnRules })}
                      >
                        竖线
                      </button>
                    </div>
                  </div>
                  <div className="studio-page-grid">
                    {pages.map((page, index) => (
                      <div className="studio-page-thumb" key={page.id}>
                        <BookPageView
                          page={page}
                          project={selected}
                          familyName={familyName}
                          surname={surname}
                            />
                        <span>
                          {String(index + 1).padStart(2, '0')} ·{' '}
                          {page.kind === 'writing'
                            ? '书写页'
                            : page.kind === 'title'
                              ? '扉页'
                              : page.kind === 'blank'
                                ? '装订空白页'
                                : page.kind}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {section === 'write' ? (
                <section className="studio-write">
                  <aside className="studio-write__sections">
                    <div className="studio-write__sections-head">
                      <span>书写章节</span>
                      <button type="button" onClick={addWritingSection} aria-label="新增章节">
                        <IconPlus />
                      </button>
                    </div>
                    {selected.writing.map((item) => (
                      <button
                        type="button"
                        key={item.id}
                        className={`studio-writing-tab ${activeSection?.id === item.id ? 'is-active' : ''}`}
                        onClick={() => setActiveSectionId(item.id)}
                      >
                        <span>{item.title || '未命名章节'}</span>
                        <small>{item.body.length} 字</small>
                        {selected.writing.length > 1 ? (
                          <i
                            role="button"
                            tabIndex={0}
                            aria-label={`删除${item.title}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              removeWritingSection(item.id);
                            }}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') removeWritingSection(item.id);
                            }}
                          >
                            <IconDelete />
                          </i>
                        ) : null}
                      </button>
                    ))}
                    <p className="studio-write__auto">
                      <IconSave /> 自动保存到本机
                    </p>
                  </aside>

                  <div className="studio-write__editor">
                    {activeSection ? (
                      <>
                        <div className="studio-write__toolbar">
                          <Input
                            value={activeSection.title}
                            onChange={(value) =>
                              patchWritingSection(activeSection.id, { title: value })
                            }
                            placeholder="章节标题"
                          />
                          <span className="studio-write__only">全文由你自己书写</span>
                        </div>
                        <div className="writing-editor__controls">
                          <span>
                            {activeSection.body.length} 字 · 约{' '}
                            {Math.max(1, Math.ceil(activeSection.body.length / 420))} 页
                          </span>
                          <div>
                            <button
                              type="button"
                              className={selected.writingDirection !== 'rtl' ? 'is-active' : ''}
                              onClick={() => updateSelected({ writingDirection: 'ltr' })}
                            >
                              从左往右
                            </button>
                            <button
                              type="button"
                              className={selected.writingDirection === 'rtl' ? 'is-active' : ''}
                              onClick={() => updateSelected({ writingDirection: 'rtl' })}
                            >
                              从右往左
                            </button>
                          </div>
                        </div>
                        <BookWritingEditor
                          key={activeSection.id}
                          project={selected}
                          familyName={familyName}
                          surname={surname}
                          sectionTitle={activeSection.title}
                          value={activeSection.body}
                          pageCount={Math.max(1, Math.ceil(activeSection.body.length / 420))}
                          onChange={(value) =>
                            patchWritingSection(activeSection.id, { body: value })
                          }
                        />
                      </>
                    ) : (
                      <div className="studio-write__empty">
                        <p>还没有书写章节。</p>
                        <Button theme="light" icon={<IconPlus />} onClick={addWritingSection}>
                          新增章节
                        </Button>
                      </div>
                    )}
                  </div>
                </section>
              ) : null}
            </div>
          ) : null}
        </>
      )}

      {editor ? (
        <BookEditor
          book={editor}
          step={step}
          familyName={familyName}
          surname={surname}
          building={building}
          onStep={setStep}
          onChange={updateEditor}
          onClose={() => setEditor(null)}
          onSave={() => {
            const saved = persist(editor);
            setEditor(saved);
            Toast.success('谱书草稿已保存');
          }}
          onFinish={finish}
        />
      ) : null}

      {preview ? (
        <BookPreview
          project={preview}
          familyName={familyName}
          surname={surname}
          onClose={() => setPreview(null)}
        />
      ) : null}
    </div>
  );
}

function BookEditor({
  book,
  step,
  familyName,
  surname,
  building,
  onStep,
  onChange,
  onClose,
  onSave,
  onFinish,
}: {
  book: BookProject;
  step: number;
  familyName: string;
  surname: string;
  building: boolean;
  onStep: (step: number) => void;
  onChange: (patch: Partial<BookProject>) => void;
  onClose: () => void;
  onSave: () => void;
  onFinish: () => void;
}) {
  const cover = resolvedCover(book);
  const layout = layoutOption(book.layoutId);

  return (
    <div className="book-editor" role="dialog" aria-modal="true" aria-label="谱书制作">
      <header className="book-editor__bar">
        <div>
          <span className="book-editor__eyebrow">BOOK WORKSHOP</span>
          <h2>{book.title || '未命名谱书'}</h2>
        </div>
        <div className="book-editor__bar-actions">
          <Button theme="borderless" onClick={onSave}>
            保存草稿
          </Button>
          <button type="button" className="book-editor__close" onClick={onClose} aria-label="关闭">
            <IconClose />
          </button>
        </div>
      </header>

      <ol className="book-editor__steps">
        {STEPS.map((label, index) => (
          <li key={label} className={index === step ? 'is-active' : index < step ? 'is-done' : ''}>
            <button type="button" onClick={() => onStep(index)}>
              <span>{index < step ? '✓' : String(index + 1).padStart(2, '0')}</span>
              <strong>{label}</strong>
            </button>
          </li>
        ))}
      </ol>

      <div className="book-editor__body">
        {step === 0 ? (
          <div className="book-step">
            <div className="book-step__heading">
              <span>STEP 01</span>
              <h3>选择封面</h3>
              <p>封面颜色会贯穿整本谱书的章节页与细节。</p>
            </div>
            <div className="book-cover-options">
              {COVER_OPTIONS.map((option) => (
                <button
                  type="button"
                  key={option.id}
                  className={book.coverId === option.id ? 'is-active' : ''}
                  onClick={() =>
                    onChange({
                      coverId: option.id,
                      design: { ...book.design, coverPalette: {} },
                    })
                  }
                >
                  <span
                    className="book-cover-swatch"
                    style={
                      {
                        '--cover-bg': option.background,
                        '--cover-bg-dark': option.backgroundDark,
                        '--cover-accent': option.accent,
                        '--cover-ink': option.ink,
                      } as React.CSSProperties
                    }
                  >
                    <i>{surname || '家'}氏</i>
                    <strong>{book.title || '家族谱书'}</strong>
                    <small>{familyName}</small>
                  </span>
                  <b>{option.name}</b>
                  <small>{option.description}</small>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="book-step">
            <div className="book-step__heading">
              <span>STEP 02</span>
              <h3>版式设计</h3>
              <p>决定内页的字体、留白和信息密度。</p>
            </div>
            <div className="book-layout-options">
              {LAYOUT_OPTIONS.map((option) => (
                <button
                  type="button"
                  key={option.id}
                  className={book.layoutId === option.id ? 'is-active' : ''}
                  onClick={() => onChange({ layoutId: option.id })}
                >
                  <span className={`book-layout-preview book-layout-preview--${option.id}`}>
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                  <b>{option.name}</b>
                  <small>{option.description}</small>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="book-step book-step--form">
            <div className="book-step__heading">
              <span>STEP 03</span>
              <h3>书名信息</h3>
              <p>创建后到封面设计、排版设计、页内设计继续调整；正文全部由你自己书写。</p>
            </div>
            <div className="book-form">
              <label>
                <span>谱书名称</span>
                <Input
                  value={book.title}
                  onChange={(value) => onChange({ title: value })}
                  placeholder="例如：凌氏家谱"
                />
              </label>
              <label>
                <span>副标题</span>
                <Input
                  value={book.subtitle}
                  onChange={(value) => onChange({ subtitle: value })}
                  placeholder="例如：家族记忆与家风"
                />
              </label>
              <label>
                <span>堂号 / 宗祠</span>
                <Input
                  value={book.hallName}
                  onChange={(value) => onChange({ hallName: value })}
                  placeholder="例如：四知堂"
                />
              </label>
              <label>
                <span>纂修署名</span>
                <Input
                  value={book.compiler}
                  onChange={(value) => onChange({ compiler: value })}
                  placeholder="例如：凌氏修谱委员会"
                />
              </label>
              <div className="book-form__direction">
                <span>书写方向</span>
                <button
                  type="button"
                  className={book.writingDirection !== 'rtl' ? 'is-active' : ''}
                  onClick={() => onChange({ writingDirection: 'ltr' })}
                >
                  左 → 右
                </button>
                <button
                  type="button"
                  className={book.writingDirection === 'rtl' ? 'is-active' : ''}
                  onClick={() => onChange({ writingDirection: 'rtl' })}
                >
                  右 → 左
                </button>
              </div>
              <div className="book-form__page-options">
                <span>页内设计</span>
                <div>
                  <button
                    type="button"
                    className={book.design.page.titlePage ? 'is-active' : ''}
                    onClick={() =>
                      onChange({
                        design: {
                          ...book.design,
                          page: {
                            ...book.design.page,
                            titlePage: !book.design.page.titlePage,
                          },
                        },
                      })
                    }
                  >
                    扉页
                  </button>
                  <button
                    type="button"
                    className={book.design.page.header ? 'is-active' : ''}
                    onClick={() =>
                      onChange({
                        design: {
                          ...book.design,
                          page: { ...book.design.page, header: !book.design.page.header },
                        },
                      })
                    }
                  >
                    页眉
                  </button>
                  <button
                    type="button"
                    className={book.design.page.footer ? 'is-active' : ''}
                    onClick={() =>
                      onChange({
                        design: {
                          ...book.design,
                          page: { ...book.design.page, footer: !book.design.page.footer },
                        },
                      })
                    }
                  >
                    页脚
                  </button>
                  <button
                    type="button"
                    className={book.design.page.pageNumber ? 'is-active' : ''}
                    onClick={() =>
                      onChange({
                        design: {
                          ...book.design,
                          page: { ...book.design.page, pageNumber: !book.design.page.pageNumber },
                        },
                      })
                    }
                  >
                    页码
                  </button>
                  <button
                    type="button"
                    className={book.design.page.columnRules ? 'is-active' : ''}
                    onClick={() =>
                      onChange({
                        design: {
                          ...book.design,
                          page: { ...book.design.page, columnRules: !book.design.page.columnRules },
                        },
                      })
                    }
                  >
                    竖线
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="book-step book-step--finish">
            <div className="book-step__heading">
              <span>STEP 04</span>
              <h3>制作成谱书</h3>
              <p>确认封面和版式后生成可翻页的谱书，预览满意即可导出印刷文件。</p>
            </div>
            <div className="book-finish">
              <div
                className="book-finish__cover"
                style={
                  {
                    '--cover-bg': cover.background,
                    '--cover-bg-dark': cover.backgroundDark,
                    '--cover-accent': cover.accent,
                    '--cover-ink': cover.ink,
                  } as React.CSSProperties
                }
              >
                <span>{familyName}</span>
                {book.hallName ? <em>{book.hallName}</em> : null}
                <strong>{book.title || '家族谱书'}</strong>
                <small>{book.subtitle}</small>
                <i>{surname || '家'}氏</i>
              </div>
              <div className="book-finish__summary">
                <div>
                  <span>封面</span>
                  <strong>{cover.name}</strong>
                </div>
                <div>
                  <span>堂号</span>
                  <strong>{book.hallName || '未填写'}</strong>
                </div>
                <div>
                  <span>版式</span>
                  <strong>{layout.name}</strong>
                </div>
                <div>
                  <span>内页</span>
                  <strong>全部自己书写</strong>
                </div>
                <div>
                  <span>输出</span>
                  <strong>5x PNG / A5 矢量 PDF / A4 快速 PDF</strong>
                </div>
              </div>
            </div>
            <div className="book-finish__actions">
              <Button
                theme="solid"
                type="primary"
                size="large"
                loading={building}
                icon={<IconBook />}
                onClick={onFinish}
              >
                {building ? '正在装订…' : '制作并预览谱书'}
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <footer className="book-editor__footer">
        <Button
          theme="borderless"
          icon={<IconArrowLeft />}
          disabled={step === 0}
          onClick={() => onStep(step - 1)}
        >
          上一步
        </Button>
        <span>{step + 1} / {STEPS.length}</span>
        {step < STEPS.length - 1 ? (
          <Button
            theme="light"
            type="primary"
            icon={<IconArrowRight />}
            onClick={() => onStep(step + 1)}
          >
            下一步
          </Button>
        ) : (
          <Button
            theme="solid"
            type="primary"
            loading={building}
            icon={<IconBook />}
            onClick={onFinish}
          >
            制作谱书
          </Button>
        )}
      </footer>
    </div>
  );
}
