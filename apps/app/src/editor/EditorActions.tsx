import { useEffect, useRef, useState } from 'react';
import { useSelection } from '../canvas/selection';
import type { ViewportStore } from '../canvas/store';
import { AccountButton } from '../cloud/AccountCard';
import { ShareButton } from '../cloud/ShareButton';
import { ExportSection } from '../export/ExportSection';
import { ConnectAgent } from '../panels/NoSelection';
import { icons } from '../panels/icons';
import { useNodes, useWorking } from '../store/hooks';
import { useDismiss } from '../ui/useDismiss';
import { ZoomMenu, type ZoomCommand } from './ZoomMenu';

export function EditorActions({ bridgeStatus, viewport, onZoom }: {
  bridgeStatus: string;
  viewport: ViewportStore;
  onZoom(command: ZoomCommand): void;
}) {
  const agent = Object.values(useWorking())[0];
  const connected = bridgeStatus === 'connected';
  return (
    <>
      <span className={`agent-pill ${connected ? '' : 'is-idle'}`} role="status" data-tip={connected ? 'Agents can reach this file through markup mcp' : 'Run markup mcp from an agent to connect'}>
        {connected && <span className="agent-orb" aria-hidden />}
        <span className="agent-pill-label">{connected ? (agent ? `${agent.name} is editing` : 'Agents connected') : bridgeStatus === 'connecting' ? 'Connecting' : 'Agents offline'}</span>
        {connected && agent && <span className="agent-live" aria-hidden />}
      </span>
      <AccountButton />
      <ZoomMenu viewport={viewport} onZoom={onZoom} />
      <ExportButton />
      <ShareButton />
    </>
  );
}

function ExportButton() {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const { ids } = useSelection();
  const nodes = useNodes(ids);
  useDismiss(() => setOpen(false), { ref: anchor, enabled: open });
  useEffect(() => {
    if (!open) return;
    const onOutside = (event: PointerEvent) => {
      if (!anchor.current?.contains(event.target as Node)) setOpen(false);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener('pointerdown', onOutside);
    window.addEventListener('keydown', onEscape, true);
    anchor.current?.querySelector<HTMLButtonElement>('.title-export-pop button')?.focus();
    return () => {
      window.removeEventListener('pointerdown', onOutside);
      window.removeEventListener('keydown', onEscape, true);
    };
  }, [open]);
  return (
    <div className="export-anchor" ref={anchor}>
      <button ref={button} className="title-export" type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>
        {icons.download}<span>Export</span>
      </button>
      {open && <div className="title-export-pop" role="dialog" aria-label="Export">
        {nodes.length ? <ExportSection nodes={nodes} /> : <p className="empty-hint">Select a layer or artboard to export.</p>}
      </div>}
    </div>
  );
}

export function AgentCard({ bridgeStatus, offerConnection }: { bridgeStatus: string; offerConnection: boolean }) {
  const working = useWorking();
  const agents = [...new Map(Object.values(working).map((actor) => [actor.id, actor])).values()];
  if (!agents.length) {
    return offerConnection && bridgeStatus !== 'connected' ? <div className="agent-card"><ConnectAgent /></div> : null;
  }
  return (
    <div className="agent-card" role="status">
      {agents.map((agent) => (
        <div className="agent-card-row" key={agent.id}>
          <span className="agent-orb" aria-hidden />
          <strong>{agent.name}</strong><span className="agent-card-live">Live</span>
        </div>
      ))}
    </div>
  );
}
