import { useMemo } from 'react';
import { BookPageView } from './BookPageView';
import {
  previewBookForCover,
  previewBookForDesigns,
  type CoverDesign,
  type LayoutDesign,
  type PageDesign,
} from './bookDesigns';
import type { BookPage } from './bookModel';

const SAMPLE_WRITING_PAGE: BookPage = {
  id: 'design-sample-writing',
  kind: 'writing',
  pageNo: 1,
  sectionTitle: '谱序',
  body:
    '水有源，木有本，家有谱。谱者，所以记世系、序昭穆、别亲疏、明劝诫也。\n\n' +
    '凡我族人，当念祖德，勤勉向学，和睦乡里。',
};

export function CoverDesignCard({
  design,
  familyName,
  surname,
  active,
  onSelect,
}: {
  design: CoverDesign;
  familyName: string;
  surname: string;
  active: boolean;
  onSelect: () => void;
}) {
  const preview = useMemo(
    () => previewBookForCover(design, familyName, surname),
    [design, familyName, surname],
  );
  return (
    <button
      type="button"
      className={`design-card design-card--cover ${active ? 'is-active' : ''}`}
      onClick={onSelect}
      aria-pressed={active}
      title={design.name}
    >
      <span className="design-card__preview design-card__preview--cover">
        <span className="design-card__scaled design-card__scaled--cover">
          <BookPageView
            page={{ id: 'cover', kind: 'cover' }}
            project={preview}
            familyName={familyName}
            surname={surname}
          />
        </span>
      </span>
      <span className="design-card__name">{design.name}</span>
      <small>{design.artwork ? 'PNG 封面' : '模板封面'}</small>
    </button>
  );
}

export function PageDesignCard({
  design,
  familyName,
  surname,
  active,
  onSelect,
}: {
  design: PageDesign;
  familyName: string;
  surname: string;
  active: boolean;
  onSelect: () => void;
}) {
  const preview = useMemo(
    () =>
      previewBookForDesigns(design.familyId, familyName, surname, {
        page: design,
      }),
    [design, familyName, surname],
  );
  return (
    <button
      type="button"
      className={`design-card design-card--page ${active ? 'is-active' : ''}`}
      onClick={onSelect}
      aria-pressed={active}
      title={design.name}
    >
      <span className="design-card__preview design-card__preview--page">
        <span className="design-card__scaled design-card__scaled--page">
          <BookPageView
            page={SAMPLE_WRITING_PAGE}
            project={preview}
            familyName={familyName}
            surname={surname}
          />
        </span>
      </span>
      <span className="design-card__name">{design.name}</span>
      <small>
        {design.style.border === 'none' ? '无边框' : '有边框'} ·{' '}
        {design.style.pattern === 'none' ? '无花纹' : '有花纹'}
      </small>
    </button>
  );
}

export function DesignLayoutOptions({
  designs,
  activeId,
  onSelect,
}: {
  designs: LayoutDesign[];
  activeId?: string;
  onSelect: (design: LayoutDesign) => void;
}) {
  return (
    <div className="book-layout-options design-layout-options">
      {designs.map((design) => (
        <button
          type="button"
          key={design.id}
          className={activeId === design.id ? 'is-active' : ''}
          onClick={() => onSelect(design)}
        >
          <span className={`book-layout-preview book-layout-preview--${design.layoutId}`}>
            <i />
            <i />
            <i />
            <i />
          </span>
          <b>{design.name}</b>
          <small>
            {design.style.fontScale.toFixed(2)}x 字 · 行距{' '}
            {design.style.lineHeight.toFixed(1)}
          </small>
        </button>
      ))}
    </div>
  );
}

export { SAMPLE_WRITING_PAGE };
