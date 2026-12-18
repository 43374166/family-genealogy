import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button, Input, Toast } from '@douyinfe/semi-ui';
import {
  IconBook,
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
  formBookPages,
  loadBooks,
  newBook,
  resolvedCover,
  saveBooks,
  writingCharacterCount,
  writingPages,
  type BookProject,
  type BookWritingSection,
} from './bookModel';
import {
  applyCoverDesign,
  applyLayoutDesign,
  applyPageDesign,
  loadDesignLibrary,
  saveDesignLibrary,
  type DesignLibrary,
  type DesignKind,
} from './bookDesigns';
import { BookPreview } from './BookPreview';
import { BookWritingEditor } from './BookWritingEditor';
import { BookDesigner } from './BookDesigner';
import { BookCreateDialog, BookInfoDialog } from './BookCreateDialog';
import {
  buildExportTestBook,
  EXPORT_TEST_BOOK_ID,
} from './exportTestBook';
import './BooksPage.scss';

type StudioSection = 'cover' | 'layout' | 'pages' | 'write';
type EditorMode = 'create' | 'info';

const SECTION_META: Record<
  StudioSection,
  { title: string; eyebrow: string; description: string }
> = {
  cover: {
    title: '封面设计',
    eyebrow: 'COVER DESIGN',
    description:
      '独立的封面设计库：设计、导入或导出 PNG 封面，保存后到创建谱书时选择。',
  },
  layout: {
    title: '排版设计',
    eyebrow: 'BOOK LAYOUT',
    description:
      '独立的排版设计库：字号、行距、页边距保存成方案，创建谱书时选择套用。',
  },
  pages: {
    title: '页内设计',
    eyebrow: 'PAGE DESIGN',
    description:
      '独立的页内设计库：边框、花纹、页眉页脚、页码和竖线保存成方案，创建谱书时选择。',
  },
  write: {
    title: '谱书书写',
    eyebrow: 'BOOK WRITING',
    description:
      '只有这里创建谱书；新建时从封面、排版、页内设计库中选择外观，然后开始书写。',
  },
};

const DESIGN_ROUTES: Record<DesignKind, string> = {
  covers: '/books/cover',
  layouts: '/books/layout',
  pages: '/books/pages',
};

function emptyLibrary(): DesignLibrary {
  return { covers: [], layouts: [], pages: [] };
}

export default function BooksPage() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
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
  const [library, setLibrary] = useState<DesignLibrary>(() =>
    familyId ? loadDesignLibrary(familyId, familyName, surname) : emptyLibrary(),
  );
  const [editor, setEditor] = useState<BookProject | null>(null);
  const [editorMode, setEditorMode] = useState<EditorMode>('create');
  const [step, setStep] = useState(0);
  const [preview, setPreview] = useState<BookProject | null>(null);
  const [building, setBuilding] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [activeSectionId, setActiveSectionId] = useState('');
  const libraryRef = useRef(library);
  const librarySaveTimer = useRef<number | null>(null);
  libraryRef.current = library;

  useEffect(() => {
    if (!familyId) {
      setBooks([]);
      setLibrary(emptyLibrary());
      return;
    }
    setBooks(loadBooks(familyId));
    const next = loadDesignLibrary(familyId, familyName, surname);
    setLibrary(next);
    const result = saveDesignLibrary(familyId, next);
    if (!result.ok && result.message) Toast.error(result.message);
  }, [familyId, familyName, surname]);

  useEffect(() => {
    if (familyId) saveBooks(familyId, books);
  }, [books, familyId]);

  useEffect(() => {
    if (!familyId) return;
    const params = new URLSearchParams(search);
    if (params.get('exportTest') !== '1') return;
    const testBook = buildExportTestBook(familyId, familyName, surname);
    setBooks((current) => [
      testBook,
      ...current.filter((book) => book.id !== EXPORT_TEST_BOOK_ID),
    ]);
    setSelectedId(EXPORT_TEST_BOOK_ID);
    setActiveSectionId(testBook.writing[0]?.id ?? '');
    Toast.success('已生成独立的导出测试谱书');
    navigate(pathname, { replace: true });
  }, [familyId, familyName, navigate, pathname, search, surname]);

  useEffect(() => {
    if (!familyId) return;
    return () => {
      if (librarySaveTimer.current !== null) {
        window.clearTimeout(librarySaveTimer.current);
        librarySaveTimer.current = null;
      }
      saveDesignLibrary(familyId, libraryRef.current);
    };
  }, [familyId]);

  const selected = useMemo(
    () => books.find((book) => book.id === selectedId) ?? books[0] ?? null,
    [books, selectedId],
  );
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

  const updateLibrary = (next: DesignLibrary) => {
    setLibrary(next);
    if (!familyId) return;
    if (librarySaveTimer.current !== null) {
      window.clearTimeout(librarySaveTimer.current);
    }
    librarySaveTimer.current = window.setTimeout(() => {
      librarySaveTimer.current = null;
      const result = saveDesignLibrary(familyId, next);
      if (!result.ok && result.message) Toast.error(result.message);
    }, 260);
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

  const startCreate = () => {
    let draft = newBook(familyId, familyName, surname);
    if (library.covers[0]) draft = applyCoverDesign(draft, library.covers[0]);
    if (library.layouts[0]) draft = applyLayoutDesign(draft, library.layouts[0]);
    if (library.pages[0]) draft = applyPageDesign(draft, library.pages[0]);
    setEditor(draft);
    setEditorMode('create');
    setStep(0);
  };

  const startEditInfo = (book: BookProject) => {
    setEditor({ ...book });
    setEditorMode('info');
    setStep(0);
  };

  const updateEditor = (patch: Partial<BookProject>) => {
    setEditor((current) => (current ? { ...current, ...patch } : current));
  };

  const finishCreate = () => {
    if (!editor) return;
    if (!editor.title.trim()) {
      Toast.warning('请先填写谱书名称');
      setStep(1);
      return;
    }
    if (
      !editor.coverDesignId ||
      !editor.layoutDesignId ||
      !editor.pageDesignId
    ) {
      Toast.warning('请先选择封面、排版和页内设计');
      setStep(0);
      return;
    }
    setBuilding(true);
    window.setTimeout(() => {
      const saved = persist({ ...editor, builtAt: new Date().toISOString() });
      setBuilding(false);
      setEditor(null);
      setSelectedId(saved.id);
      setActiveSectionId(saved.writing[0]?.id ?? '');
      Toast.success('谱书已创建，可以开始书写');
    }, 420);
  };

  const saveInfo = () => {
    if (!editor) return;
    if (!editor.title.trim()) {
      Toast.warning('谱书名称不能为空');
      return;
    }
    const saved = persist(editor);
    setEditor(null);
    setSelectedId(saved.id);
    Toast.success('谱书信息已保存');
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

  const updateWriting = (next: BookWritingSection[]) => {
    updateSelected({ writing: next });
  };

  const addWritingSection = () => {
    if (!selected) return;
    const writingSection: BookWritingSection = {
      id: `section-${Date.now()}`,
      title: '新章节',
      body: '',
    };
    updateWriting([...selected.writing, writingSection]);
    setActiveSectionId(writingSection.id);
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

  const goDesign = (kind: DesignKind) => {
    setEditor(null);
    navigate(DESIGN_ROUTES[kind]);
  };

  if (section !== 'write') {
    return (
      <div className="app-page books-page">
        <PageHeader
          eyebrow={meta.eyebrow}
          title={meta.title}
          description={meta.description}
          actions={
            <Button
              theme="light"
              icon={<IconBook />}
              onClick={() => navigate('/books')}
            >
              去谱书书写
            </Button>
          }
        />
        <BookDesigner
          section={section}
          familyId={familyId}
          familyName={familyName}
          surname={surname}
          library={library}
          onChange={updateLibrary}
        />
      </div>
    );
  }

  return (
    <div className="app-page books-page books-page--write">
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
            <Button theme="solid" type="primary" icon={<IconPlus />} onClick={startCreate}>
              新建谱书
            </Button>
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
            封面、排版和页内设计可以先在各自的设计库中做好；新建谱书时再选择它们。
            只有在这里才开始创建和书写谱书。
          </p>
          <Button theme="solid" type="primary" icon={<IconPlus />} onClick={startCreate}>
            新建第一部谱书
          </Button>
        </section>
      ) : (
        <>
          <section className="studio-bookbar" aria-label="我的谱书">
            <div className="studio-bookbar__list">
              {books.map((book) => {
                const cover = resolvedCover(book);
                const artwork = book.design.coverArtwork;
                const fullArtwork = Boolean(artwork?.dataUrl && artwork.includeText);
                return (
                  <button
                    type="button"
                    key={book.id}
                    className={`studio-book ${selected?.id === book.id ? 'is-active' : ''}`}
                    onClick={() => setSelectedId(book.id)}
                    title={book.title}
                  >
                    <span
                      className={`studio-book__cover ${
                        artwork?.dataUrl ? 'has-artwork' : ''
                      } ${fullArtwork ? 'is-full-artwork' : ''}`}
                      style={
                        {
                          '--cover-bg': cover.background,
                          '--cover-bg-dark': cover.backgroundDark,
                          '--cover-accent': cover.accent,
                          '--cover-ink': cover.ink,
                          ...(artwork?.dataUrl
                            ? {
                                backgroundImage: `url(${artwork.dataUrl})`,
                                backgroundSize:
                                  artwork.fit === 'contain' ? 'contain' : 'cover',
                                backgroundPosition: 'center',
                                backgroundRepeat: 'no-repeat',
                              }
                            : {}),
                        } as React.CSSProperties
                      }
                    >
                      {!fullArtwork ? (
                        <>
                          <i>{surname || '家'}氏</i>
                          <strong>{book.title}</strong>
                        </>
                      ) : null}
                    </span>
                    <span className="studio-book__title">{book.title}</span>
                  </button>
                );
              })}
            </div>
            <Button theme="light" icon={<IconPlus />} onClick={startCreate}>
              新建
            </Button>
          </section>

          {selected ? (
            <div className="book-studio">
              <div className="book-studio__heading">
                <div>
                  <span className="book-studio__kicker">
                    外观来自创建时选择的独立设计
                  </span>
                  <h2>{selected.title}</h2>
                  <p>
                    {selected.hallName || '未填写堂号'} · 内页{' '}
                    {Math.max(0, pages.length - 1)} 页 ·{' '}
                    {selected.builtAt ? '已创建' : '草稿'}
                  </p>
                </div>
                <div className="book-studio__heading-actions">
                  <Button
                    theme="borderless"
                    icon={<IconEdit />}
                    onClick={() => startEditInfo(selected)}
                  >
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
                      className={`studio-writing-tab ${
                        activeSection?.id === item.id ? 'is-active' : ''
                      }`}
                      onClick={() => setActiveSectionId(item.id)}
                    >
                      <span>{item.title || '未命名章节'}</span>
                      <small>{writingCharacterCount(item.body)} 字</small>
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
                          {writingCharacterCount(activeSection.body)} 字 ·{' '}
                          {Math.max(2, writingPages(activeSection.body).length)} 页（已建页）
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
                        key={`${selected.id}:${activeSection.id}`}
                        project={selected}
                        familyName={familyName}
                        surname={surname}
                        sectionTitle={activeSection.title}
                        value={activeSection.body}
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
            </div>
          ) : null}
        </>
      )}

      {editor && editorMode === 'create' ? (
        <BookCreateDialog
          book={editor}
          step={step}
          familyName={familyName}
          surname={surname}
          library={library}
          building={building}
          onStep={setStep}
          onChange={updateEditor}
          onClose={() => setEditor(null)}
          onFinish={finishCreate}
          onGoDesign={goDesign}
        />
      ) : null}

      {editor && editorMode === 'info' ? (
        <BookInfoDialog
          book={editor}
          onChange={updateEditor}
          onClose={() => setEditor(null)}
          onSave={saveInfo}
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
