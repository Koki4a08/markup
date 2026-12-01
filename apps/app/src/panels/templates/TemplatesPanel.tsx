import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { ensureFontsLoaded } from '../../fonts/fontLoader';
import { useDismiss } from '../../ui/useDismiss';
import { icons } from '../icons';
import { GROUPS, TEMPLATES, type Template, type TemplateGroup } from './templates';

const THUMB_W = 132;
const THUMB_H = 92;

/** A template drawn at thumbnail scale: its real HTML, so the tile is exactly what gets inserted. */
const Thumb = memo(function Thumb({ template }: { template: Template }) {
  const scale = Math.min((THUMB_W * 0.84) / template.w, (THUMB_H * 0.78) / Math.max(template.h, 1), 1);
  return (
    <span className="tpl-thumb" style={template.backdrop ? { background: template.backdrop } : undefined} aria-hidden>
      <span className="tpl-stage" style={{ width: template.w, height: template.h, transform: `translate(-50%, -50%) scale(${scale})` }} dangerouslySetInnerHTML={{ __html: template.html }} />
    </span>
  );
});

/** Dock button that opens the template library above the canvas. */
export function TemplatesButton({ onInsert }: { onInsert(template: Template): void }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={button}
        type="button"
        className={`tool-button ${open ? 'is-active' : ''}`}
        aria-label="Templates"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-tip={open ? undefined : 'Templates'}
        data-tip-side="top"
        onClick={() => setOpen((o) => !o)}
      >
        {icons.templates}
      </button>
      {open && button.current && (
        <TemplatesPanel
          anchor={button.current}
          onClose={() => setOpen(false)}
          onPick={(t) => {
            onInsert(t);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

function TemplatesPanel({ anchor, onClose, onPick }: { anchor: HTMLElement; onClose(): void; onPick(t: Template): void }) {
  const [group, setGroup] = useState<TemplateGroup | 'all'>('all');
  const [query, setQuery] = useState('');
  const [hover, setHover] = useState<Template | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [pos, setPos] = useState<CSSProperties>({ visibility: 'hidden' });

  // The thumbnails use the templates' own typeface.
  useEffect(() => void ensureFontsLoaded(['Inter']), []);
  useEffect(() => search.current?.focus(), []);

  useLayoutEffect(() => {
    const place = () => {
      const dock = anchor.closest('.tool-dock')?.getBoundingClientRect() ?? anchor.getBoundingClientRect();
      const width = Math.min(468, window.innerWidth - 16);
      const bottom = window.innerHeight - dock.top + 8;
      setPos({ left: Math.max(8, Math.min(dock.left + (dock.width - width) / 2, window.innerWidth - width - 8)),
        bottom, width, height: Math.max(0, Math.min(620, window.innerHeight - bottom - 8)) });
    };
    place();
    const observer = new ResizeObserver(place);
    const cell = anchor.closest('.canvas-cell');
    if (cell) observer.observe(cell);
    window.addEventListener('resize', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
    };
  }, [anchor]);

  useDismiss(onClose, { ref });
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !anchor.contains(t)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
      anchor.focus();
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [anchor, onClose]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TEMPLATES.filter((t) => (group === 'all' || t.group === group) && (!q || t.name.toLowerCase().includes(q) || t.group.includes(q)));
  }, [group, query]);
  const sections = GROUPS.map((g) => ({ ...g, items: shown.filter((t) => t.group === g.id) })).filter((g) => g.items.length);

  return createPortal(
    <div ref={ref} className="tpl-panel" role="dialog" aria-label="Templates" style={pos} onKeyDown={(e) => e.stopPropagation()}>
      <div className="tpl-head">
        <div className="tpl-search">
          {icons.search}
          <input ref={search} className="tpl-search-input" placeholder="Search templates" value={query} spellCheck={false} onChange={(e) => setQuery(e.target.value)} aria-label="Search templates" />
        </div>
        <div className="tpl-chips" role="tablist" aria-label="Template groups">
          {[{ id: 'all' as const, label: 'All' }, ...GROUPS].map((g) => (
            <button key={g.id} type="button" role="tab" aria-selected={group === g.id} className={`tpl-chip ${group === g.id ? 'is-on' : ''}`} onClick={() => setGroup(g.id)}>
              {g.label}
            </button>
          ))}
        </div>
      </div>
      <div className="tpl-body">
        {sections.length === 0 && <p className="tpl-empty">No templates match “{query}”.</p>}
        {sections.map((g) => (
          <section key={g.id} className="tpl-section" aria-label={g.label}>
            {group === 'all' && <h3 className="tpl-section-title">{g.label}</h3>}
            <div className="tpl-grid">
              {g.items.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="tpl-tile"
                  aria-label={`Insert ${t.name}${t.meta ? `, ${t.meta}` : ''}`}
                  onPointerEnter={() => setHover(t)}
                  onPointerLeave={() => setHover((h) => (h === t ? null : h))}
                  onFocus={() => setHover(t)}
                  onClick={() => onPick(t)}
                >
                  <Thumb template={t} />
                  <span className="tpl-name">{t.name}</span>
                  {t.meta && <span className="tpl-meta">{t.meta}</span>}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="tpl-foot" aria-live="polite">
        {hover ? (
          <>
            <span className="tpl-foot-name">{hover.name}</span>
            <span className="tpl-foot-hint">{hover.artboard ? 'Adds a new frame to the page' : 'Adds to the selected frame, or to the page'}</span>
          </>
        ) : (
          <span className="tpl-foot-hint">Click a template to add it. Every layer stays editable.</span>
        )}
      </div>
    </div>,
    anchor.closest('.app-shell') ?? document.body,
  );
}
