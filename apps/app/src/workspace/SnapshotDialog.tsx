import { useRef, useState } from 'react';
import { isMacPlatform } from '../commands/keyboard';
import { withNativeHtml } from '../clipboard/paste';
import { icons } from '../panels/icons';

export function SnapshotDialog({ onImport }: { onImport(html: string): Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const target = useRef<HTMLTextAreaElement>(null);
  const importing = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const shortcut = isMacPlatform() ? '⌘ V' : 'Ctrl V';

  const paste = async (html: string) => {
    if (importing.current) return;
    importing.current = true;
    setBusy(true);
    setMessage('');
    try {
      await onImport(html);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not import the snapshot.');
    } finally {
      importing.current = false;
      setBusy(false);
    }
  };

  return (
    <>
      <button ref={trigger} className="chip" type="button" aria-haspopup="dialog" onClick={() => {
        setMessage('');
        dialog.current?.showModal();
        target.current?.focus();
      }}>{icons.target} Snapshot a website</button>
      <dialog ref={dialog} className="snapshot-dialog" aria-label="Snapshot a website" onClose={() => trigger.current?.focus()}
        onPaste={(event) => {
          event.preventDefault();
          const html = event.clipboardData.getData('text/html');
          void withNativeHtml({ html }).then((data) => paste(data.html ?? html));
        }}
        onCancel={(event) => { if (busy) event.preventDefault(); }}
        onClick={(event) => { if (event.target === event.currentTarget && !busy) dialog.current?.close(); }}>
        <div className="snapshot-dialog-body">
          <div className="snapshot-dialog-head">
            <h2>Snapshot a website</h2>
            <button type="button" className="icon-button" aria-label="Close" disabled={busy} onClick={() => dialog.current?.close()}>{icons.close}</button>
          </div>
          <p>Capture a page or an element with Markup Snapshot. Return here and paste it into a new editable file.</p>
          <textarea
            ref={target}
            className="snapshot-paste-target"
            aria-label="Paste website snapshot"
            placeholder={busy ? 'Importing…' : `Press ${shortcut} to paste here`}
            value=""
            onChange={() => undefined}
            rows={2}
          />
          <button type="button" className="text-button snapshot-extension" onClick={() => window.open('https://markup.here/extension/', '_blank')}>{icons.external} Get the extension</button>
          {message && <p className="snapshot-dialog-error" role="alert">{message}</p>}
        </div>
      </dialog>
    </>
  );
}
