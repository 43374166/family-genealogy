import { useEffect, useRef } from 'react';
import {
  resolvedCover,
  splitBookWriting,
  type BookProject,
} from './bookModel';
import { BookPageView } from './BookPageView';

/**
 * A real page you type into. The body uses vertical writing: Enter starts a new
 * column, and each column is separated by a printed rule.
 */
export function BookWritingEditor({
  project,
  familyName,
  surname,
  sectionTitle,
  value,
  pageCount,
  onChange,
}: {
  project: BookProject;
  familyName: string;
  surname: string;
  sectionTitle: string;
  value: string;
  pageCount: number;
  onChange: (value: string) => void;
}) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const cover = resolvedCover(project);
  const isRtl = project.writingDirection === 'rtl';
  const continuation = splitBookWriting(value).slice(1).join('\n');
  const pageStyle = project.design?.page;
  const layout = project.design?.layout;
  const showHeader = pageStyle?.header !== false;
  const showFooter = pageStyle?.footer !== false;
  const showPageNumber = pageStyle?.pageNumber !== false;
  const columnRules = pageStyle?.columnRules !== false;

  useEffect(() => {
    const node = canvasRef.current;
    if (!node) return;
    if (document.activeElement !== node && node.innerText !== value) {
      node.textContent = value;
    }
  }, [value]);

  const handleInput = () => {
    onChange(canvasRef.current?.innerText ?? '');
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    document.execCommand('insertText', false, '\n');
    handleInput();
  };

  return (
    <div className="writing-editor__spread">
      <div
        className={`writing-editor__page book-page book-page--writing ${
          isRtl ? 'is-rtl' : 'is-ltr'
        } ${columnRules ? 'has-column-rules' : ''}`}
        style={
          {
            '--writing-accent': cover.accent,
            '--writing-bg': cover.background,
            '--book-margin': `${layout?.margin ?? 42}px`,
            '--book-font-scale': layout?.fontScale ?? 1,
            '--book-line-height': layout?.lineHeight ?? 1.9,
            '--book-column': `calc(11px * ${layout?.fontScale ?? 1} * ${layout?.lineHeight ?? 1.9})`,
          } as React.CSSProperties
        }
      >
        <div className="book-page__inner">
          {showHeader ? (
            <header className="book-page__header">
              <span>{familyName}谱书</span>
              <span>谱书书写 · 第 1 页</span>
            </header>
          ) : null}
          <div className="writing-editor__heading">
            <span>WRITING</span>
            <h3>{sectionTitle || '未命名章节'}</h3>
            <small>回车换列 · 自动保存</small>
          </div>
          <div
            ref={canvasRef}
            className="writing-editor__canvas"
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-label={`${sectionTitle}正文`}
            data-placeholder="从这里开始写……回车会换到下一列，文字从上往下，列向左右展开。"
            onInput={handleInput}
            onKeyDown={handleKeyDown}
            onPaste={(event) => {
              event.preventDefault();
              const text = event.clipboardData.getData('text/plain');
              document.execCommand('insertText', false, text);
              handleInput();
            }}
          />
          {showFooter ? (
            <footer className="book-page__footer">
              <span>
                {surname || '家'}氏 · {familyName}
              </span>
              <span>{showPageNumber ? (pageCount > 1 ? `共 ${pageCount} 页` : '01') : ''}</span>
            </footer>
          ) : null}
        </div>
        <span className="writing-editor__frame" aria-hidden />
      </div>

      <span className="writing-editor__gutter" aria-hidden />

      <div className="writing-editor__page writing-editor__page--continuation">
        <BookPageView
          page={{
            id: 'writing-continuation',
            kind: 'writing',
            sectionTitle: continuation
              ? `${sectionTitle || '正文'}（续）`
              : '续页',
            body: continuation,
          }}
          project={project}
          familyName={familyName}
          surname={surname}
        />
        <span className="writing-editor__page-tag">
          {continuation ? '续页自动排版' : '续页 · 继续写会自动接续'}
        </span>
      </div>
    </div>
  );
}
