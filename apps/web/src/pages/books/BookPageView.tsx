import { resolvedCover, type BookPage, type BookProject } from './bookModel';

export function BookPageView({
  page,
  project,
  familyName,
  surname,
}: {
  page: BookPage;
  project: BookProject;
  familyName: string;
  surname: string;
}) {
  const cover = resolvedCover(project);
  const pageClass = `book-page book-page--${page.kind} book-layout--${project.layoutId}`;
  const pageStyle = project.design?.page;
  const showHeader = pageStyle?.header !== false;
  const showFooter = pageStyle?.footer !== false;
  const showPageNumber = pageStyle?.pageNumber !== false;
  const columnRules = pageStyle?.columnRules !== false;
  const layout = project.design?.layout;
  const border = pageStyle?.border ?? 'none';
  const pattern = pageStyle?.pattern ?? 'none';
  const artwork = project.design?.coverArtwork;

  if (page.kind === 'cover') {
    const fullArtwork = Boolean(artwork?.dataUrl && artwork.includeText);
    return (
      <div
        className={`${pageClass} book-cover book-cover--${cover.id} book-cover--pattern-${cover.pattern} ${
          artwork?.dataUrl ? 'book-cover--artwork' : ''
        } ${fullArtwork ? 'book-cover--artwork-full' : ''}`}
        style={
          {
            '--cover-bg': cover.background,
            '--cover-bg-dark': cover.backgroundDark,
            '--cover-accent': cover.accent,
            '--cover-ink': cover.ink,
          } as React.CSSProperties
        }
      >
        {artwork?.dataUrl ? (
          <img
            className={`book-cover__artwork ${
              artwork.fit === 'contain' ? 'is-contain' : ''
            }`}
            src={artwork.dataUrl}
            alt=""
            draggable={false}
            style={{ opacity: artwork.opacity ?? 1 }}
          />
        ) : null}
        {!fullArtwork ? (
          <>
            <div className="book-cover__grain" />
            <div className="book-cover__frame">
              <span className="book-cover__family">{familyName}</span>
              {project.hallName ? (
                <span className="book-cover__hall">{project.hallName}</span>
              ) : null}
              <div className="book-cover__rule" />
              <h1>{project.title}</h1>
              <p>{project.subtitle}</p>
              <div className="book-cover__seal">{surname || '家'}氏</div>
              <small>{project.compiler}</small>
            </div>
            <span className="book-cover__spine">FAMILY CHRONICLE</span>
          </>
        ) : null}
      </div>
    );
  }

  if (page.kind === 'blank') {
    return <div className={`${pageClass} book-page--blank`} />;
  }

  const decoratedClass = `${pageClass} book-page--border-${border} book-page--pattern-${pattern}`;

  return (
    <div
      className={`${decoratedClass} ${columnRules ? 'has-column-rules' : ''}`}
      style={
        {
          '--book-accent': cover.accent,
          '--book-margin': `${layout?.margin ?? 42}px`,
          '--book-font-scale': layout?.fontScale ?? 1,
          '--book-line-height': layout?.lineHeight ?? 1.9,
          '--book-column': `calc(9px * ${layout?.fontScale ?? 1} * ${layout?.lineHeight ?? 1.9})`,
        } as React.CSSProperties
      }
    >
      <span className="book-page__pattern" aria-hidden="true" />
      <span className="book-page__border" aria-hidden="true" />
      <div className="book-page__inner">
        {showHeader ? (
          <header className="book-page__header">
            <span>{familyName}谱书</span>
            <span>{project.subtitle}</span>
          </header>
        ) : null}

        {page.kind === 'title' ? (
          <div className="book-title-page">
            <span className="book-title-page__eyebrow">FAMILY GENEALOGY</span>
            <div className="book-title-page__seal">{surname || '家'}</div>
            <h2>{project.title}</h2>
            <p>{project.subtitle}</p>
            <div className="book-title-page__rule" />
            <small>{project.compiler}</small>
            <small>{new Date().getFullYear()} 年 · 家藏</small>
          </div>
        ) : null}

        {page.kind === 'writing' ? (
          <div
            className={`book-writing ${
              project.writingDirection === 'rtl' ? 'is-rtl' : 'is-ltr'
            }`}
          >
            <div className="book-writing__heading">
              <span>WRITING</span>
              <h3>{page.sectionTitle || '谱书正文'}</h3>
            </div>
            <div className="book-writing__body">{page.body}</div>
          </div>
        ) : null}

        {showFooter ? (
          <footer className="book-page__footer">
            <span>{project.title}</span>
            <span>
              {showPageNumber && page.pageNo
                ? String(page.pageNo).padStart(2, '0')
                : ''}
            </span>
          </footer>
        ) : null}
      </div>
    </div>
  );
}
