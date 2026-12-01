import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { LibraryItem } from '@markup/doc';
import { icons } from '../panels/icons';
import { useLibraryItems, useWorkspace } from './WorkspaceProvider';
import { isFreshFocus, keepEditingAcrossWindowBlur } from '../ui/windowFocus';
import { useDismiss } from '../ui/useDismiss';
import { SegmentThumb } from '../ui/SegmentThumb';
import { copyText } from '../export/clipboard';
import { searchContents, type ContentMatch } from './searchContents';
import { SNAPSHOT_ATTR, SNAPSHOT_MARKER, pasteIntoDoc } from '../clipboard/paste';
import { SnapshotDialog } from './SnapshotDialog';
import { fileUrl } from './Workspace';
import { SettingsButton } from '../ui/SettingsPage';
import { useLayoutPreference } from '../ui/preferences';
import { isMacPlatform } from '../commands/keyboard';
import { ConnectAgent } from '../panels/NoSelection';
import { LOCAL_USER } from '../App';
import { AccountCard } from '../cloud/AccountCard';
import { useCloudSync, type CloudFileStatus } from '../cloud/sync';

type View = { kind: 'folder'; id: string | null } | { kind: 'archive' } | { kind: 'recent' };

interface Menu {
  item: LibraryItem;
  x: number;
  y: number;
  moving: boolean;
  /** What opened the menu; Escape gives it focus back. */
  trigger: HTMLElement | null;
}

const byKindThenRecent = (a: LibraryItem, b: LibraryItem) => (a.type === b.type ? b.updatedAt - a.updatedAt : a.type === 'folder' ? -1 : 1);

/** Folders on the left, the files of the chosen folder (or search results, or the archive) on the right. */
export function Dashboard({ onOpened, onSettings }: { onOpened(target?: ContentMatch & { fileId: string }): void; onSettings(): void }) {
  const { workspace, bridgeStatus } = useWorkspace();
  const { library } = workspace;
  const items = useLibraryItems();
  // Cloud backup, while signed in; null otherwise (the cloud actions and badges stay hidden).
  const cloud = useCloudSync();
  const [view, setView] = useState<View>({ kind: 'folder', id: null });
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const mac = isMacPlatform();
  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(mac ? event.metaKey : event.ctrlKey) || event.altKey || event.shiftKey) return;
      event.preventDefault();
      search.current?.focus();
      search.current?.select();
    };
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, [mac]);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  // The file being read from storage: its card shimmers so a big file never looks like a dead click.
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [layout, setLayout] = useLayoutPreference();

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const folders = useMemo(() => items.filter((i) => i.type === 'folder' && !i.archived), [items]);

  // A folder that was archived elsewhere (an agent, another view) is no place to stay in.
  const currentFolder = view.kind === 'folder' && view.id ? byId.get(view.id) : undefined;
  useEffect(() => {
    if (view.kind === 'folder' && view.id && (!currentFolder || currentFolder.archived)) setView({ kind: 'folder', id: null });
  }, [view, currentFolder]);

  const q = query.trim().toLowerCase();
  const inArchive = view.kind === 'archive';
  const [content, setContent] = useState<{ query: string; archive: boolean; results: Array<ContentMatch & { file: LibraryItem }> }>();
  useEffect(() => {
    if (!q) return;
    let cancelled = false;
    const find = async () => {
      const files = items.filter((item) => item.type === 'file' && item.archived === inArchive).sort(byKindThenRecent);
      const results: Array<ContentMatch & { file: LibraryItem }> = [];
      for (let i = 0; i < files.length && results.length < 60 && !cancelled; i += 4) {
        const batch = await Promise.allSettled(files.slice(i, i + 4).map(async (file) =>
          (await searchContents(workspace, file.id, q)).map((match) => ({ ...match, file })),
        ));
        for (const group of batch) if (group.status === 'fulfilled') results.push(...group.value);
      }
      if (!cancelled) setContent({ query: q, archive: inArchive, results: results.slice(0, 60) });
    };
    const timer = window.setTimeout(() => void find(), 180);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [workspace, items, q, inArchive]);
  const contentReady = !!q && content?.query === q && content.archive === inArchive;
  const matches = contentReady ? content.results : [];
  const start = view.kind === 'folder' && view.id === null && !q && !showAll;
  const recent = useMemo(() => items.filter((i) => i.type === 'file' && !i.archived).sort(byKindThenRecent), [items]);
  const shown = useMemo(() => {
    const inArchive = view.kind === 'archive';
    let list: LibraryItem[];
    if (q) list = items.filter((i) => i.archived === inArchive && i.name.toLowerCase().includes(q));
    else if (inArchive) list = items.filter((i) => i.archived && !(i.parentId && byId.get(i.parentId)?.archived));
    else if (view.kind === 'recent') return recent;
    else list = items.filter((i) => !i.archived && i.parentId === view.id);
    return list.sort(byKindThenRecent);
  }, [items, byId, view, q, recent]);

  const run = async (action: () => unknown) => {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const openItem = (item: LibraryItem) => {
    setMenu(null);
    if (item.type === 'folder') {
      if (item.archived) return;
      setQuery('');
      setView({ kind: 'folder', id: item.id });
      return;
    }
    setOpeningId(item.id);
    void run(async () => {
      try {
        await workspace.open(item.id);
      } finally {
        setOpeningId((id) => (id === item.id ? null : id));
      }
      onOpened();
    });
  };

  const parentForNew = !q ? currentFolder?.id : undefined;

  const newFile = (preset?: 'desktop' | 'mobile') =>
    run(async () => {
      const created = await workspace.createFile({ parentId: parentForNew });
      const doc = await workspace.open(created.id);
      if (preset) {
        const page = doc.pages().find((entry) => entry.type === 'page');
        if (page?.type === 'page') {
          const desktop = preset === 'desktop';
          doc.insertNodes(LOCAL_USER, page.rootId, [{
            type: 'frame', name: desktop ? 'Desktop' : 'Mobile',
            styles: {
              position: 'absolute', left: '0px', top: '0px', display: 'flex', flexDirection: 'column',
              width: desktop ? '1440px' : '390px', height: desktop ? '1024px' : '844px', backgroundColor: '#ffffff',
            },
          }]);
        }
      }
      onOpened();
    });

  async function importSnapshot(html: string) {
    if (!html.includes(SNAPSHOT_MARKER) && !new DOMParser().parseFromString(html, 'text/html').body.querySelector(`[${SNAPSHOT_ATTR}]`)) {
      throw new Error('Capture a website with Markup Snapshot first, then paste it here.');
    }
    const created = await workspace.createFile({ name: 'Website snapshot', parentId: parentForNew });
    const doc = await workspace.open(created.id);
    await pasteIntoDoc(doc, LOCAL_USER, { html }, {
      rootId: doc.rootOf(workspace.activePageId(doc.fileId)),
      selection: [],
      viewportCenter: { x: 480, y: 320 },
    });
    onOpened();
  }

  const newFolder = () =>
    run(() => {
      const folder = library.createFolder({ parentId: parentForNew });
      setQuery('');
      setRenamingId(folder.id);
    });

  const path = useMemo(() => {
    const out: LibraryItem[] = [];
    for (let id = view.kind === 'folder' ? view.id : null; id; id = byId.get(id)?.parentId ?? null) {
      const f = byId.get(id);
      if (!f || out.includes(f)) break;
      out.unshift(f);
    }
    return out;
  }, [view, byId]);

  const title = q ? `Results for “${query.trim()}”` : view.kind === 'archive' ? 'Archive' : view.kind === 'recent' ? 'Recent' : (path.at(-1)?.name ?? 'All files');
  const empty = q
    ? `Nothing ${view.kind === 'archive' ? 'archived ' : ''}matches “${query.trim()}”.`
    : view.kind === 'archive'
      ? 'Nothing archived. Archived files and folders appear here.'
      : currentFolder
        ? 'This folder is empty. Create a file here, or move one in from its menu.'
        : 'No files yet. Create one with New file.';

  return (
    <div className="dashboard">
      <aside className="panel dashboard-nav" aria-label="Folders">
        <div className="dashboard-brand"><img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" />Markup</div>
        <button className={`row ${view.kind === 'recent' && !q ? 'is-active' : ''}`} onClick={() => (setQuery(''), setView({ kind: 'recent' }))}>
          <span className="row-icon">{icons.history}</span><span className="row-name">Recent</span>
        </button>
        <button className={`row ${view.kind === 'folder' && view.id === null && !q ? 'is-active' : ''}`} onClick={() => (setQuery(''), setView({ kind: 'folder', id: null }), setShowAll(false))}>
          <span className="row-icon">{icons.home}</span>
          <span className="row-name">All files</span><span className="row-meta">{recent.length}</span>
        </button>
        <button className={`row dashboard-archive ${view.kind === 'archive' && !q ? 'is-active' : ''}`} onClick={() => (setQuery(''), setView({ kind: 'archive' }))}>
          <span className="row-icon">{icons.archive}</span>
          <span className="row-name">Archive</span>
        </button>
        <div className="dashboard-folders">
          <div className="section-label">
            <span>Folders</span>
            <button className="icon-button" aria-label="Add folder" data-tip="New folder" onClick={() => {
              setShowAll(true);
              if (view.kind !== 'folder') setView({ kind: 'folder', id: null });
              void newFolder();
            }}>{icons.plus}</button>
          </div>
          <FolderTree folders={folders} items={items} parentId={null} depth={0} activeId={view.kind === 'folder' && !q ? view.id : null} onPick={(id) => (setQuery(''), setView({ kind: 'folder', id }))} />
        </div>
        <div className="dashboard-footer">
          <AccountCard sidebar />
          <div className="dashboard-utilities">
            <SettingsButton onClick={onSettings} />
            <span className={`dashboard-bridge is-${bridgeStatus}`} role="status" data-tip-side="top"
              data-tip={bridgeStatus === 'connected' ? 'Agents connected' : bridgeStatus === 'connecting' ? 'Connecting to agents' : 'Agents offline'}>
              <i aria-hidden />
              <span className="sr-only">{bridgeStatus === 'connected' ? 'Agents connected' : bridgeStatus === 'connecting' ? 'Connecting to agents' : 'Agents offline'}</span>
            </span>
          </div>
        </div>
      </aside>

      <section className="dashboard-main" aria-label={title}>
        <header className={start ? 'start' : 'dashboard-head'}>
          {start && <><h1 className="start-title">What are we designing?</h1><p className="start-sub">Open a file, start a new one, or let your agent begin.</p></>}
          <div className={start ? 'start-search' : 'dashboard-controls'}>
            {!start && <h1 className="dashboard-title">
              {!q && path.length > 1 ? (
                <>
                  {path.slice(0, -1).map((f) => (
                    <span key={f.id}>
                      <button className="crumb" onClick={() => setView({ kind: 'folder', id: f.id })}>
                        {f.name}
                      </button>
                      <span className="crumb-sep" aria-hidden>
                        /
                      </span>
                    </span>
                  ))}
                  {title}
                </>
              ) : (
                title
              )}
            </h1>}
            <label className="search">
              <span className="row-icon">{icons.search}</span>
              <span className="sr-only">Search files, pages and layers</span>
              <input ref={search} type="search" placeholder="Search files, pages and layers" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            {start && <kbd className="kbd">{mac ? '⌘ K' : 'Ctrl K'}</kbd>}
            {!start && <div className="segmented is-icons" role="radiogroup" aria-label="View as">
              <SegmentThumb />
              {(['grid', 'list'] as const).map((l) => (
                <button key={l} role="radio" aria-checked={layout === l} aria-label={l === 'grid' ? 'Grid' : 'List'} data-tip={l === 'grid' ? 'Grid' : 'List'} className={`segment is-icon ${layout === l ? 'is-active' : ''}`} onClick={() => setLayout(l)}>
                  {l === 'grid' ? icons.home : icons.list}
                </button>
              ))}
            </div>}
            {!start && <button className="text-button" onClick={() => void newFolder()}>
              New folder
            </button>}
            <button className="primary-button" onClick={() => void newFile()}>
              {icons.plus}
              New file
            </button>
          </div>
          {start && <div className="start-quick">
            <button className="chip" onClick={() => void newFile('desktop')}>{icons.monitor} Desktop 1440</button>
            <button className="chip" onClick={() => void newFile('mobile')}>{icons.mobile} Mobile 390</button>
            <SnapshotDialog onImport={importSnapshot} />
            <ConnectAgent variant="start" />
          </div>}
        </header>

        {error && (
          <p className="dashboard-error" role="alert">
            {error}
          </p>
        )}

        {start && recent.length > 0 && <div className="start-recent-head"><strong>Recent</strong><button className="text-button" onClick={() => setShowAll(true)}>See all</button></div>}
        {start && !recent.length ? null : (start ? recent : shown).length === 0 ? (
          q || view.kind === 'archive' ? (
            matches.length === 0 && <p className="empty-hint" role="status">{q && !contentReady ? 'Searching…' : empty}</p>
          ) : (
            <div className="dashboard-empty">
              <span className="panel-empty-icon">{currentFolder ? icons.folder : icons.file}</span>
              <p className="panel-empty-title">{currentFolder ? 'This folder is empty' : 'No files yet'}</p>
              <p className="panel-empty-text">{currentFolder ? 'Create a file here, or move one in from its menu.' : 'A file holds pages of artboards that you and connected agents edit together.'}</p>
              <button className="primary-button" onClick={() => void newFile()}>
                {icons.plus}
                New file
              </button>
            </div>
          )
        ) : (
          <ul className={start ? 'file-grid start-recent-grid' : layout === 'list' ? 'file-list' : 'file-grid'}>
            {(start ? recent.slice(0, 3) : shown).map((item, i) => (
              <li key={item.id} style={{ '--i': Math.min(i, 12) } as CSSProperties}>
                <Card
                  item={item}
                  location={q ? locationOf(item, byId) : null}
                  renaming={renamingId === item.id}
                  opening={openingId === item.id}
                  cloud={item.type === 'file' ? (cloud?.status(item.id) ?? null) : null}
                  onOpen={() => openItem(item)}
                  onRename={(name) => {
                    setRenamingId(null);
                    void run(() => workspace.rename(item.id, name));
                  }}
                  onCancelRename={() => setRenamingId(null)}
                  onStartRename={() => setRenamingId(item.id)}
                  onMenu={(x, y, trigger) => setMenu({ item, x, y, moving: false, trigger })}
                />
              </li>
            ))}
          </ul>
        )}
        {matches.length > 0 && <section className="dashboard-content-results" aria-label="Pages and layers">
          <h2 className="section-label">Pages and layers</h2>
          <ul>
            {matches.map(({ file, name, kind, pageId, nodeId }) => (
              <li key={`${file.id}:${nodeId ?? pageId}`}>
                <button className="row" onClick={() => void run(async () => {
                  await workspace.open(file.id, pageId);
                  onOpened({ fileId: file.id, name, kind, pageId, nodeId });
                })}>
                  <span className="row-icon">{kind === 'Page' ? icons.page : icons.frame}</span>
                  <span className="row-name">{name}</span>
                  <span className="row-meta">{kind} · {file.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>}
      </section>

      {menu && (
        <ContextMenu
          menu={menu}
          folders={folders.filter((f) => f.id !== menu.item.parentId && !isInside(f, menu.item.id, byId))}
          onClose={() => setMenu(null)}
          onOpen={() => openItem(menu.item)}
          onRename={() => {
            setMenu(null);
            setRenamingId(menu.item.id);
          }}
          onCopyLink={() => {
            setMenu(null);
            void run(async () => {
              await copyText(fileUrl(menu.item.id));
              setToast('Link copied');
            });
          }}
          onMoving={() => setMenu({ ...menu, moving: true })}
          onMove={(folderId) => {
            setMenu(null);
            void run(() => library.move([menu.item.id], folderId));
          }}
          onArchive={() => {
            setMenu(null);
            void run(() => (menu.item.archived ? library.unarchive([menu.item.id]) : library.archive([menu.item.id])));
          }}
          inCloud={cloud && menu.item.type === 'file' && !menu.item.archived ? cloud.isInCloud(menu.item.id) : null}
          onToggleCloud={() => {
            const { item } = menu;
            setMenu(null);
            if (!cloud) return;
            const keep = !cloud.isInCloud(item.id);
            void run(async () => {
              await (keep ? cloud.enable(item.id) : cloud.disable(item.id));
              setToast(keep ? 'Kept in the cloud' : 'Removed from the cloud. The copy on this device stays.');
            });
          }}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

/** True when folder is item itself or sits somewhere inside it. */
function isInside(folder: LibraryItem, itemId: string, byId: Map<string, LibraryItem>): boolean {
  const seen = new Set<string>();
  for (let id: string | null = folder.id; id && !seen.has(id); id = byId.get(id)?.parentId ?? null) {
    if (id === itemId) return true;
    seen.add(id);
  }
  return false;
}

function locationOf(item: LibraryItem, byId: Map<string, LibraryItem>): string {
  return item.parentId ? (byId.get(item.parentId)?.name ?? 'All files') : 'All files';
}

function FolderTree({ folders, items, parentId, depth, activeId, onPick }: { folders: LibraryItem[]; items: LibraryItem[]; parentId: string | null; depth: number; activeId: string | null; onPick(id: string): void }) {
  const children = folders.filter((f) => f.parentId === parentId).sort((a, b) => a.name.localeCompare(b.name));
  if (!children.length || depth > 32) return null;
  return (
    <ul className="folder-tree">
      {children.map((f) => (
        <li key={f.id}>
          <button className={`row ${activeId === f.id ? 'is-active' : ''}`} style={{ paddingLeft: 12 + depth * 14 }} onClick={() => onPick(f.id)}>
            <span className="row-icon">{icons.folder}</span>
            <span className="row-name">{f.name}</span><span className="row-meta">{items.filter((item) => item.parentId === f.id && !item.archived).length}</span>
          </button>
          <FolderTree folders={folders} items={items} parentId={f.id} depth={depth + 1} activeId={activeId} onPick={onPick} />
        </li>
      ))}
    </ul>
  );
}

function Card({
  item,
  location,
  renaming,
  opening = false,
  cloud = null,
  onOpen,
  onRename,
  onCancelRename,
  onStartRename,
  onMenu,
}: {
  item: LibraryItem;
  location: string | null;
  renaming: boolean;
  opening?: boolean;
  /** Cloud backup state of a file kept in the cloud, else null. */
  cloud?: CloudFileStatus | null;
  onOpen(): void;
  onRename(name: string): void;
  onCancelRename(): void;
  onStartRename(): void;
  onMenu(x: number, y: number, trigger: HTMLElement | null): void;
}) {
  const done = useRef(false);
  useEffect(() => {
    if (renaming) done.current = false;
  }, [renaming]);
  const commit = (value: string) => {
    if (done.current) return;
    done.current = true;
    onRename(value);
  };
  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'F2') {
      e.preventDefault();
      onStartRename();
    }
  };
  return (
    <div
      className={`file-card ${item.type === 'folder' ? 'is-folder' : ''} ${opening ? 'is-opening' : ''}`}
      aria-busy={opening || undefined}
      onContextMenu={(e) => {
        e.preventDefault();
        onMenu(e.clientX, e.clientY, e.currentTarget.querySelector<HTMLElement>('.file-card-open'));
      }}
    >
      <button className="file-card-open" onClick={onOpen} onKeyDown={onKey} aria-label={`Open ${item.name}`} disabled={item.type === 'folder' && item.archived}>
        <span className="file-thumb">{item.thumbnail ? <img src={item.thumbnail} alt="" /> : item.type === 'folder' ? icons.folder : icons.file}</span>
      </button>
      <div className="file-card-meta">
        {renaming ? (
          <input
            className="rename-input"
            defaultValue={item.name}
            aria-label="Name"
            autoFocus
            onFocus={(e) => isFreshFocus(e.currentTarget) && e.currentTarget.select()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit(e.currentTarget.value);
              if (e.key === 'Escape') {
                done.current = true;
                onCancelRename();
              }
            }}
            // Switching to another app keeps the rename open; only a blur inside the app commits it.
            onBlur={(e) => keepEditingAcrossWindowBlur(e.currentTarget) || commit(e.currentTarget.value)}
          />
        ) : (
          <span className="file-card-name">
            {item.name}
          </span>
        )}
        <span className="file-card-sub">
          {cloud && <CloudBadge status={cloud} />}
          {location ?? formatWhen(item.updatedAt)}
        </span>
      </div>
      <button
        className="icon-button file-card-more"
        aria-label={`More actions for ${item.name}`}
        aria-haspopup="menu"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onMenu(r.right, r.bottom, e.currentTarget);
        }}
      >
        {icons.more}
      </button>
    </div>
  );
}

const CLOUD_BADGE: Record<CloudFileStatus, { label: string; icon: keyof typeof icons }> = {
  synced: { label: 'Saved in the cloud', icon: 'cloudSynced' },
  syncing: { label: 'Saving to the cloud', icon: 'cloudSyncing' },
  offline: { label: 'Not saved to the cloud yet. Retries on the next change', icon: 'cloudOff' },
  full: { label: 'Cloud storage is full. Changes stay on this device', icon: 'cloudOff' },
  'too-large': { label: 'Too large for the cloud. Changes stay on this device', icon: 'cloudOff' },
};

function CloudBadge({ status }: { status: CloudFileStatus }) {
  const { label, icon } = CLOUD_BADGE[status];
  return (
    <span className={`file-card-cloud is-${status}`} aria-label={label} data-tip={label}>
      {icons[icon]}
    </span>
  );
}

function formatWhen(ms: number): string {
  const minutes = Math.round((Date.now() - ms) / 60000);
  if (minutes < 1) return 'Edited just now';
  if (minutes < 60) return `Edited ${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Edited ${hours} h ago`;
  return `Edited ${new Date(ms).toLocaleDateString()}`;
}

function ContextMenu({
  menu,
  folders,
  onClose,
  onOpen,
  onRename,
  onCopyLink,
  onMoving,
  onMove,
  onArchive,
  inCloud,
  onToggleCloud,
}: {
  menu: Menu;
  folders: LibraryItem[];
  onClose(): void;
  onOpen(): void;
  onRename(): void;
  onCopyLink(): void;
  onMoving(): void;
  onMove(folderId: string): void;
  onArchive(): void;
  /** Whether the file is kept in the cloud; null hides the action (signed out, folders, archive). */
  inCloud: boolean | null;
  onToggleCloud(): void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(onClose, { ref });
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [menu.moving]);
  const trigger = menu.trigger;
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    // Capture phase, so Escape closes only the menu and never reaches the dashboard or a shortcut.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        if (trigger?.isConnected) trigger.focus();
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const buttons = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
        const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
        buttons[(i + (e.key === 'ArrowDown' ? 1 : buttons.length - 1)) % buttons.length]?.focus();
        e.preventDefault();
      }
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [onClose, trigger]);

  const { item } = menu;
  const left = Math.min(menu.x || 240, window.innerWidth - 220);
  const top = Math.min(menu.y || 120, window.innerHeight - 240);
  return (
    <div ref={ref} className="context-menu" role="menu" aria-label={`${item.name} actions`} style={{ left, top }}>
      {menu.moving ? (
        <>
          <div className="context-menu-label">Move to</div>
          {folders.length === 0 ? (
            <p className="empty-hint">No other folders. Create one with New folder.</p>
          ) : (
            folders.map((f) => (
              <button key={f.id} role="menuitem" className="row" onClick={() => onMove(f.id)}>
                <span className="row-icon">{icons.folder}</span>
                <span className="row-name">{f.name}</span>
              </button>
            ))
          )}
        </>
      ) : (
        <>
          {!(item.type === 'folder' && item.archived) && (
            <button role="menuitem" className="row" onClick={onOpen}>
              Open
            </button>
          )}
          <button role="menuitem" className="row" onClick={onRename}>
            Rename
          </button>
          {item.type === 'file' && (
            <button role="menuitem" className="row" onClick={onCopyLink}>
              Copy link
            </button>
          )}
          {!item.archived && (
            <button role="menuitem" className="row" onClick={onMoving}>
              Move to…
            </button>
          )}
          {inCloud !== null && (
            <button role="menuitem" className="row" onClick={onToggleCloud}>
              {inCloud ? 'Remove from cloud' : 'Keep in cloud'}
            </button>
          )}
          <button role="menuitem" className="row" onClick={onArchive}>
            {item.archived ? 'Unarchive' : 'Archive'}
          </button>
        </>
      )}
    </div>
  );
}
