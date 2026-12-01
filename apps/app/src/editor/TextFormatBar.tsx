import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ColorPicker } from '../panels/ColorPicker';
import { icons } from '../panels/icons';
import { clearRun, markState, rangeInside, runColor, styleRun, toggleMark, type Mark } from './textFormat';

/**
 * One text edit in progress. `hold` is true while a control of the format bar has focus (the colour picker's
 * fields), so the text's blur then does not end the edit; `range` is the last selection inside the text.
 */
export interface TextEditSession {
  id: string;
  el: HTMLElement;
  hold: boolean;
  range: Range | null;
}

/** Elements that belong to a text edit: pressing on them keeps it open. */
export const TEXT_EDIT_CHROME = '.text-format, .color-picker';

const MARKS: { mark: Mark; label: string; key: string; icon: ReactNode }[] = [
  { mark: 'bold', label: 'Bold', key: 'Ctrl+B', icon: icons.bold },
  { mark: 'italic', label: 'Italic', key: 'Ctrl+I', icon: icons.italic },
  { mark: 'underline', label: 'Underline', key: 'Ctrl+U', icon: icons.underline },
  { mark: 'strikeThrough', label: 'Strikethrough', key: '', icon: icons.strike },
];

type Paint = 'color' | 'background-color';

/**
 * Floating bar over a text layer being edited: colour and highlight for the selected words, bold, italic,
 * underline, strikethrough, and clear formatting. Buttons keep the text focused (mousedown is prevented), so
 * the selection stays where the user put it.
 */
export function TextFormatBar({ session }: { session: TextEditSession }) {
  const { el } = session;
  const bar = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const [marks, setMarks] = useState<Record<Mark, boolean>>({ bold: false, italic: false, underline: false, strikeThrough: false });
  const [color, setColor] = useState(() => runColor(el, null));
  const [picking, setPicking] = useState<{ paint: Paint; anchor: HTMLElement; before: string; committed: boolean } | null>(null);

  // The selection inside the text is kept for the colour picker, which takes focus away from it.
  useEffect(() => {
    const onChange = () => {
      const sel = document.getSelection();
      const range = rangeInside(el, sel && sel.rangeCount ? sel.getRangeAt(0) : null);
      if (!range) return;
      session.range = range.cloneRange();
      setMarks({ bold: markState('bold'), italic: markState('italic'), underline: markState('underline'), strikeThrough: markState('strikeThrough') });
      setColor(runColor(el, range));
    };
    document.addEventListener('selectionchange', onChange);
    onChange();
    return () => document.removeEventListener('selectionchange', onChange);
  }, [el, session]);

  // Above the text (below it when there is no room), following it as the canvas pans and zooms.
  useLayoutEffect(() => {
    let frame = 0;
    let last = '';
    const place = () => {
      const r = el.getBoundingClientRect();
      const b = bar.current?.getBoundingClientRect();
      const w = b?.width ?? 260;
      const h = b?.height ?? 36;
      let top = r.top - h - 10;
      if (top < 8) top = r.bottom + 10;
      const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8);
      const key = `${Math.round(left)},${Math.round(top)}`;
      if (key !== last) {
        last = key;
        setPos({ left: Math.round(left), top: Math.round(top) });
      }
      frame = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(frame);
  }, [el]);

  const reselect = (range: Range | null) => {
    if (!range) return;
    const sel = document.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  };

  const paint = (prop: Paint, value: string | null) => {
    session.range = styleRun(el, rangeInside(el, session.range), prop, value);
    if (prop === 'color') setColor(value ?? runColor(el, session.range));
  };

  /** Focus back in the text with the run selected, once the picker's own focus handling is done. */
  const resume = () => {
    setTimeout(() => {
      if (!el.isContentEditable) return;
      el.focus({ preventScroll: true });
      reselect(session.range);
      session.hold = false;
    }, 0);
  };

  const openPicker = (p: Paint, anchor: HTMLElement) => {
    if (picking) {
      setPicking(null);
      resume();
      return;
    }
    session.hold = true;
    // A collapsed caret formats the whole text: select it now so the picker shows what it will change.
    if (!session.range || session.range.collapsed) {
      const all = document.createRange();
      all.selectNodeContents(el);
      session.range = all;
      reselect(all);
    }
    setPicking({ paint: p, anchor, before: el.innerHTML, committed: false });
  };

  const button = (label: string, icon: ReactNode, onPress: () => void, opts: { on?: boolean; tip?: string; key?: string } = {}) => (
    <button
      type="button"
      className={`text-format-button ${opts.on ? 'is-on' : ''}`}
      aria-label={label}
      aria-pressed={opts.on}
      data-tip={opts.tip ?? label}
      data-tip-key={opts.key || undefined}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPress}
    >
      {icon}
    </button>
  );

  const host = el.closest('.app-shell') ?? document.body;
  return createPortal(
    <>
    <div
      ref={bar}
      className="text-format"
      role="toolbar"
      aria-label="Text formatting"
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? 0, visibility: pos ? undefined : 'hidden' }}
      onMouseDown={(e) => e.preventDefault()}
    >
      <button
        type="button"
        className={`text-format-color ${picking?.paint === 'color' ? 'is-open' : ''}`}
        aria-label="Text color of the selection"
        aria-haspopup="dialog"
        data-tip="Text color"
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => openPicker('color', e.currentTarget)}
      >
        <span className="text-format-a" aria-hidden>
          A
        </span>
        <span className="text-format-bar" style={{ background: color }} aria-hidden />
      </button>
      <button
        type="button"
        className={`text-format-button ${picking?.paint === 'background-color' ? 'is-on' : ''}`}
        aria-label="Highlight the selection"
        aria-haspopup="dialog"
        data-tip="Highlight"
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => openPicker('background-color', e.currentTarget)}
      >
        {icons.highlight}
      </button>
      <span className="text-format-sep" aria-hidden />
      {MARKS.map((m) => (
        <span key={m.mark} style={{ display: 'contents' }}>
          {button(m.label, m.icon, () => toggleMark(m.mark), { on: marks[m.mark], key: m.key })}
        </span>
      ))}
      <span className="text-format-sep" aria-hidden />
      {button('Clear formatting', icons.eraser, () => {
        session.range = clearRun(el, rangeInside(el, session.range));
        setColor(runColor(el, session.range));
      })}
    </div>
      {/* Outside the bar: its mousedown guard would keep the picker's own fields from taking focus. */}
      {picking && (
        <ColorPicker
          anchor={picking.anchor}
          label={picking.paint === 'color' ? 'Text' : 'Highlight'}
          value={picking.paint === 'color' ? color : null}
          p3={false}
          onPreview={(v) => paint(picking.paint, v)}
          onCommit={(v) => {
            picking.committed = true;
            paint(picking.paint, v);
          }}
          onClose={() => {
            // Closed without a finished pick (Escape mid-drag): the text goes back to how it was.
            if (!picking.committed && el.innerHTML !== picking.before) {
              el.innerHTML = picking.before;
              session.range = null;
            }
            setPicking(null);
            resume();
          }}
        />
      )}
    </>,
    host,
  );
}
