import { memo, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { announceLive, endPreview } from '../canvas/preview';
import { useDoc } from '../store/DocProvider';
import { useNode } from '../store/hooks';
import { ColorField, Section } from './fields/fields';
import { icons } from './icons';
import { McpPanel } from './McpPanel';

/** The canvas colour a page shows when it has no background of its own (the editor theme's). */
const themeCanvas = () => (typeof document === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim());

/** Design tab with nothing selected: the page's own settings and the way in for agents. */
export const NoSelection = memo(function NoSelection({ pageRootId }: { pageRootId: string }) {
  return (
    <div className="inspector-body">
      <PageSection rootId={pageRootId} />
    </div>
  );
});

function PageSection({ rootId }: { rootId: string }) {
  const { doc, actor } = useDoc();
  const root = useNode(rootId);
  const value = root?.styles.backgroundColor;
  return (
    <Section title="Page">
      <ColorField
        label="Page background"
        value={value}
        placeholder="Default"
        fallback={themeCanvas()}
        // The canvas draws the preview itself (see Canvas): the page root has no element of its own.
        onPreview={(v) => announceLive([rootId], { backgroundColor: v || null })}
        onCommit={(v) => {
          endPreview();
          if ((v || undefined) === value) return;
          doc.updateStyles(actor, [{ nodeIds: [rootId], styles: { backgroundColor: v || null } }], v ? 'Changed the page background' : 'Reset the page background');
        }}
      />
    </Section>
  );
}

export function ConnectAgent({ variant = 'inspector' }: { variant?: 'start' | 'inspector' }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CSSProperties>({ visibility: 'hidden' });

  useLayoutEffect(() => {
    const trigger = button.current;
    const element = popup.current;
    if (!open || !trigger || !element) return;
    const margin = 8;
    const place = () => {
      const anchor = trigger.getBoundingClientRect();
      const panel = trigger.closest('.panel')?.getBoundingClientRect();
      const { width, height } = element.getBoundingClientRect();
      const left = variant === 'inspector' && panel ? panel.left - width - margin : anchor.left;
      const top = variant === 'inspector' ? anchor.top - 12 : anchor.bottom + margin;
      setPos({
        left: Math.max(margin, Math.min(left, window.innerWidth - width - margin)),
        top: Math.max(margin, Math.min(top, window.innerHeight - height - margin)),
      });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(element);
    window.addEventListener('resize', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
    };
  }, [open, variant]);

  return (
    <>
      <button ref={button} type="button" className={variant === 'start' ? 'chip' : 'section-button is-wide'} data-mcp-toggle aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {variant === 'start' ? <>{icons.agent} Ask your agent</> : 'Connect your agent'}
      </button>
      {open &&
        createPortal(
          <div ref={popup} className="mcp-side" style={pos}>
            <McpPanel onClose={() => setOpen(false)} />
          </div>,
          button.current?.closest('.app-shell') ?? document.body,
        )}
    </>
  );
}
