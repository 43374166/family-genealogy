import { Button, Input } from '@douyinfe/semi-ui';
import { IconArrowLeft, IconArrowRight, IconBook, IconClose } from '@douyinfe/semi-icons';
import { resolvedCover, type BookProject } from './bookModel';
import {
  applyCoverDesign,
  applyLayoutDesign,
  applyPageDesign,
  type DesignLibrary,
  type DesignKind,
} from './bookDesigns';
import { BookPageView } from './BookPageView';
import {
  CoverDesignCard,
  DesignLayoutOptions,
  PageDesignCard,
  SAMPLE_WRITING_PAGE,
} from './DesignPreviews';

const CREATE_STEPS = ['选择外观', '书名信息', '创建谱书'];

export function BookCreateDialog({
  book,
  step,
  familyName,
  surname,
  library,
  building,
  onStep,
  onChange,
  onClose,
  onFinish,
  onGoDesign,
}: {
  book: BookProject;
  step: number;
  familyName: string;
  surname: string;
  library: DesignLibrary;
  building: boolean;
  onStep: (step: number) => void;
  onChange: (patch: Partial<BookProject>) => void;
  onClose: () => void;
  onFinish: () => void;
  onGoDesign: (kind: DesignKind) => void;
}) {
  const coverDesign =
    library.covers.find((item) => item.id === book.coverDesignId) ?? null;
  const layoutDesign =
    library.layouts.find((item) => item.id === book.layoutDesignId) ?? null;
  const pageDesign =
    library.pages.find((item) => item.id === book.pageDesignId) ?? null;
  const canCreate = Boolean(
    coverDesign &&
      layoutDesign &&
      pageDesign &&
      book.title.trim(),
  );
  const missing = [
    !library.covers.length ? '封面' : '',
    !library.layouts.length ? '排版' : '',
    !library.pages.length ? '页内' : '',
  ].filter(Boolean);
  const cover = resolvedCover(book);

  return (
    <div className="book-editor" role="dialog" aria-modal="true" aria-label="创建谱书">
      <header className="book-editor__bar">
        <div>
          <span className="book-editor__eyebrow">NEW GENEALOGY BOOK</span>
          <h2>{book.title || '新建谱书'}</h2>
        </div>
        <div className="book-editor__bar-actions">
          <button type="button" className="book-editor__close" onClick={onClose} aria-label="关闭">
            <IconClose />
          </button>
        </div>
      </header>

      <ol className="book-editor__steps">
        {CREATE_STEPS.map((label, index) => (
          <li
            key={label}
            className={index === step ? 'is-active' : index < step ? 'is-done' : ''}
          >
            <button type="button" onClick={() => onStep(index)}>
              <span>{index < step ? '✓' : String(index + 1).padStart(2, '0')}</span>
              <strong>{label}</strong>
            </button>
          </li>
        ))}
      </ol>

      <div className="book-editor__body">
        {step === 0 ? (
          <div className="book-step book-step--appearance">
            <div className="book-step__heading">
              <span>STEP 01</span>
              <h3>选择设计资产</h3>
              <p>从独立设计库中选择封面、排版和页内样式；这里只负责选择，不会改动设计。</p>
            </div>

            {missing.length ? (
              <div className="book-design-warning">
                <span>还没准备好以下设计：{missing.join('、')}</span>
                <div>
                  {!library.covers.length ? (
                    <Button theme="borderless" onClick={() => onGoDesign('covers')}>
                      去设计封面
                    </Button>
                  ) : null}
                  {!library.layouts.length ? (
                    <Button theme="borderless" onClick={() => onGoDesign('layouts')}>
                      去设计排版
                    </Button>
                  ) : null}
                  {!library.pages.length ? (
                    <Button theme="borderless" onClick={() => onGoDesign('pages')}>
                      去设计页内样式
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}

            <section className="book-step__design-section">
              <div className="book-step__design-heading">
                <h4>封面设计</h4>
                <small>{library.covers.length} 个可选</small>
              </div>
              <div className="book-step__design-covers">
                {library.covers.map((design) => (
                  <CoverDesignCard
                    key={design.id}
                    design={design}
                    familyName={familyName}
                    surname={surname}
                    active={coverDesign?.id === design.id}
                    onSelect={() => onChange(applyCoverDesign(book, design))}
                  />
                ))}
              </div>
            </section>

            <section className="book-step__design-section">
              <div className="book-step__design-heading">
                <h4>排版设计</h4>
                <small>{library.layouts.length} 个可选</small>
              </div>
              {library.layouts.length ? (
                <DesignLayoutOptions
                  designs={library.layouts}
                  activeId={layoutDesign?.id}
                  onSelect={(design) => onChange(applyLayoutDesign(book, design))}
                />
              ) : (
                <p className="book-step__empty-design">尚无排版设计。</p>
              )}
            </section>

            <section className="book-step__design-section">
              <div className="book-step__design-heading">
                <h4>页内设计</h4>
                <small>{library.pages.length} 个可选</small>
              </div>
              <div className="book-step__design-pages">
                {library.pages.map((design) => (
                  <PageDesignCard
                    key={design.id}
                    design={design}
                    familyName={familyName}
                    surname={surname}
                    active={pageDesign?.id === design.id}
                    onSelect={() => onChange(applyPageDesign(book, design))}
                  />
                ))}
              </div>
            </section>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="book-step book-step--form">
            <div className="book-step__heading">
              <span>STEP 02</span>
              <h3>书名信息</h3>
              <p>封面、排版和页内设计已经选好；这里只填写谱书自身的信息。</p>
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
              <p className="book-form__note">
                页内结构来自「{pageDesign?.name ?? '未选择'}」，创建后仍可在
                「谱书书写」里继续写字；设计资产本身不会被这本书改动。
              </p>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="book-step book-step--finish">
            <div className="book-step__heading">
              <span>STEP 03</span>
              <h3>创建并开始书写</h3>
              <p>创作谱书只在这里发生。确认后立即进入书写，不会生成人物资料。</p>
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
                  <span>封面设计</span>
                  <strong>{coverDesign?.name ?? '未选择'}</strong>
                </div>
                <div>
                  <span>排版设计</span>
                  <strong>{layoutDesign?.name ?? '未选择'}</strong>
                </div>
                <div>
                  <span>页内设计</span>
                  <strong>{pageDesign?.name ?? '未选择'}</strong>
                </div>
                <div>
                  <span>书写方向</span>
                  <strong>{book.writingDirection === 'rtl' ? '右 → 左' : '左 → 右'}</strong>
                </div>
                <div>
                  <span>正文来源</span>
                  <strong>全部由你自己书写</strong>
                </div>
              </div>
            </div>
            <div className="book-finish__preview">
              <div className="book-create-preview-cover">
                <BookPageView
                  page={{ id: 'cover', kind: 'cover' }}
                  project={book}
                  familyName={familyName}
                  surname={surname}
                />
              </div>
              <div className="book-create-preview-page">
                <BookPageView
                  page={SAMPLE_WRITING_PAGE}
                  project={book}
                  familyName={familyName}
                  surname={surname}
                />
              </div>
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
        <span>
          {step + 1} / {CREATE_STEPS.length}
        </span>
        {step < CREATE_STEPS.length - 1 ? (
          <Button
            theme="light"
            type="primary"
            icon={<IconArrowRight />}
            disabled={step === 0 && !canCreate}
            onClick={() => onStep(step + 1)}
          >
            下一步
          </Button>
        ) : (
          <Button
            theme="solid"
            type="primary"
            loading={building}
            disabled={!canCreate}
            icon={<IconBook />}
            onClick={onFinish}
          >
            创建谱书并开始书写
          </Button>
        )}
      </footer>
    </div>
  );
}

export function BookInfoDialog({
  book,
  onChange,
  onClose,
  onSave,
}: {
  book: BookProject;
  onChange: (patch: Partial<BookProject>) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <div className="book-editor book-editor--info" role="dialog" aria-modal="true" aria-label="编辑谱书信息">
      <header className="book-editor__bar">
        <div>
          <span className="book-editor__eyebrow">BOOK INFORMATION</span>
          <h2>编辑谱书信息</h2>
        </div>
        <div className="book-editor__bar-actions">
          <button type="button" className="book-editor__close" onClick={onClose} aria-label="关闭">
            <IconClose />
          </button>
        </div>
      </header>
      <div className="book-editor__body">
        <div className="book-step book-step--form">
          <div className="book-step__heading">
            <span>BOOK INFO</span>
            <h3>书名与署名</h3>
            <p>这里只改谱书信息；封面、排版、页内设计请在独立设计库中维护。</p>
          </div>
          <div className="book-form">
            <label>
              <span>谱书名称</span>
              <Input value={book.title} onChange={(value) => onChange({ title: value })} />
            </label>
            <label>
              <span>副标题</span>
              <Input value={book.subtitle} onChange={(value) => onChange({ subtitle: value })} />
            </label>
            <label>
              <span>堂号 / 宗祠</span>
              <Input value={book.hallName} onChange={(value) => onChange({ hallName: value })} />
            </label>
            <label>
              <span>纂修署名</span>
              <Input value={book.compiler} onChange={(value) => onChange({ compiler: value })} />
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
          </div>
        </div>
      </div>
      <footer className="book-editor__footer">
        <Button theme="borderless" onClick={onClose}>
          取消
        </Button>
        <span />
        <Button theme="solid" type="primary" onClick={onSave} disabled={!book.title.trim()}>
          保存信息
        </Button>
      </footer>
    </div>
  );
}
