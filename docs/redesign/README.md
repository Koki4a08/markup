# Editor + Start screen redesign (handoff)

Status: **shipped in 0.8.0** (2026-12-01). Kept as the record of what changed and why; check the code before trusting details.

- Editor: the "Proposed" variant (floating tool dock, agent presence in the title bar, full inspector).
- Files screen: variant "E Start screen" (centered search, quick starts, recent files).
- Dark shade: **option 3, Soft charcoal** (section 2.3). Same shade goes to the website.
- Source designs (live, editable): Markup file `markup://file/g6c_-M0Nio/page/o5vNhaYRMk`
  (artboards `Editor / Proposed`, `Editor / Proposed (light)`, `Files / E Start screen`, `Files / E Start screen (light)`; the B, C and I variants there are rejected alternatives).

Nothing here changes the document model, MCP tools or the bridge. It is CSS, three or four React components, and the vault fix.

---

## 0. Before you start

1. `git status` in `markup-design`. Other work is in flight in the same files you will touch:
   `apps/app/src/editor/Editor.tsx`, `apps/app/src/styles.css`, `apps/app/src/panels/Inspector.tsx`, plus new untracked
   `editor/TextFormatBar.tsx`, `panels/StylePresets.tsx`, `panels/templates/`. Do not revert or reformat them. The tool rail
   already holds a `<TemplatesButton>` from that work: it moves into the dock (section 4.2), it does not get dropped.
2. Run the editor: `pnpm --filter app dev` (5173). For desktop-only parts (title bar, account): `pnpm --filter app desktop:dev`.
3. Work in this order: tokens (2), then start screen (5), then editor (4), then profiles (6). Each step ships on its own.

---

## 1. Before and after

### Editor

| Now | After |
|---|---|
| ![](img/before-editor.png) | ![](img/editor-dark.png) |

Light theme:

![](img/editor-light.png)

### Files (start screen)

| Now | After |
|---|---|
| ![](img/before-start.png) | ![](img/start-dark.png) |

Light theme:

![](img/start-light.png)

### What changes, in one table

| Area | Now | After | File |
|---|---|---|---|
| Tools | 44px vertical `.tool-rail` column between layers and canvas | Floating dock centered at the bottom of the canvas | `editor/Editor.tsx`, `styles.css` |
| Agent status | Small green text "Agents connected" at the top of the right panel | Violet pill in the title bar: avatar orb, "Claude Code is editing", live dot | `panels/PanelTop.tsx` → title bar |
| Zoom, Share | Top of the right panel | Title bar, right side, next to a new Export button | `PanelTop.tsx`, `workspace/FileTabs.tsx` |
| Section titles | Every title 12px bold white ("Pages", "Layers", "Page", "MCP") | Muted 11.5px labels with a count on the right | `panels/LayersPanel.tsx`, `styles.css` |
| Layer rows | Text only | Icon + name + mono meta (width, agent name) | `panels/LayersPanel.tsx` |
| Inspector, nothing selected | "Page / Default" + "Connect your agent" | Same sections, but when an artboard is selected: Artboard (W H X Y, device presets), Layout, Fill, Stroke, Effects | `panels/Inspector.tsx`, `panels/NoSelection.tsx` |
| Agent activity | Only in History | Card at the bottom of the right panel while an agent works | new `panels/AgentCard.tsx` |
| Files screen | Dashed empty box | Heading, big search, 4 quick starts, recent cards | `workspace/Dashboard.tsx` |
| Account | Card in the files sidebar | Same card, bottom of the sidebar; avatar also in the editor title bar | `cloud/AccountCard.tsx` |

---

## 2. Tokens

All colours live in `apps/app/src/styles.css` (`:root` is dark, `:root[data-theme='light']` is light). Change tokens first;
most of the "dry" look goes away with this step alone.

### 2.1 New and changed tokens (both themes)

Add to `:root` (dark):

```css
  /* Raised surfaces: 1px top highlight instead of an outline. */
  --hi: inset 0 1px 0 rgb(255 255 255 / 0.05);
  /* Neutral tile for buttons and key hints. */
  --tile: linear-gradient(180deg, rgb(255 255 255 / 0.07), rgb(255 255 255 / 0.03));
  /* Inputs: a faint fill + inset ring, no outline box. */
  --field-bg: rgb(var(--ink) / 0.04);
  --field-ring: inset 0 0 0 1px rgb(var(--ink) / 0.07);
  /* Floating dock and menus over the canvas. */
  --dock-bg: rgb(24 24 28 / 0.82);
  --dock-shadow: inset 0 1px 0 rgb(255 255 255 / 0.07), 0 0 0 1px rgb(255 255 255 / 0.08), 0 12px 32px -6px rgb(0 0 0 / 0.6);
  /* Primary button: indigo with depth. */
  --primary-bg: linear-gradient(180deg, #6a58ff, #5442f5);
  --primary-shadow: inset 0 1px 0 rgb(255 255 255 / 0.22), 0 0 0 1px rgb(60 40 220 / 0.6), 0 2px 8px -2px rgb(91 71 255 / 0.55);
```

Add to `:root[data-theme='light']`:

```css
  --hi: inset 0 1px 0 rgb(255 255 255 / 0.9);
  --tile: linear-gradient(180deg, #ffffff, #f4f4f6);
  --field-bg: #f4f4f5;
  --field-ring: none;
  --dock-bg: rgb(255 255 255 / 0.9);
  --dock-shadow: inset 0 1px 0 #fff, 0 0 0 1px rgb(0 0 0 / 0.08), 0 12px 32px -8px rgb(0 0 0 / 0.2);
  --primary-shadow: inset 0 1px 0 rgb(255 255 255 / 0.22), 0 0 0 1px rgb(60 40 220 / 0.5), 0 2px 8px -2px rgb(91 71 255 / 0.45);
  --text-3: #8a8a93;
```

Keep: `--accent*` indigo, `--agent*` violet (only for agents), `--r*` radii, motion tokens.

### 2.2 Grounds (dark)

Current values, for reference:

| Token | Now | Role |
|---|---|---|
| `--chrome` | `#0e0e11` | title bar, window ground |
| `--panel` | `#121215` | left and right panels |
| `--raised` | `#1f1f23` | active tab, selected segment |
| `--canvas` | `#1e1e22` | canvas |

### 2.3 Lighter black: **chosen = 3 · Soft charcoal** (app AND website)

The user asked for a clearly lighter black and picked option 3 (close to Figma / VS Code dark). The other columns are kept
for reference only. Text, lines and the accent stay the same; only the greys move. `--text-3` goes up a step so muted
text keeps its contrast. The screenshots in this doc still show the old near-black; the layout is the same.

**Apply exactly this (dark only, light theme unchanged):**

App, `apps/app/src/styles.css` `:root`:

```css
  --chrome: #202023;
  --panel: #26262a;
  --popover: #2c2c30;
  --menu-bg: rgb(44 44 48 / 0.82);
  --raised: #303035;
  --raised-hover: #38383e;
  --raised-active: #404046;
  --canvas: #2c2c30;
  --ground: #222225;
  --tooltip-bg: #303035;
  --text-3: #95959f;
  --dock-bg: rgb(48 48 53 / 0.86);
```

Website, `markup-website/src/styles/globals.css`, in **both** `:root[data-theme='dark']` and the
`@media (prefers-color-scheme: dark)` copy:

```css
  --paper: #202023;
  --paper-2: #232326;
  --surface: #29292d;
  --surface-2: #303035;
  --ink-3: #8b8b95;
  --tile: linear-gradient(180deg, #38383e 0%, #29292d 100%);
  --field-bg: linear-gradient(180deg, #1c1c1f 0%, #212124 100%);
  --field-bg-focus: #242427;
  --btn-secondary-bg: linear-gradient(180deg, #333338 0%, #2a2a2e 60%, #262629 100%);
  --btn-secondary-bg-hover: linear-gradient(180deg, #3a3a3f 0%, #2f2f33 60%, #2a2a2d 100%);
  --btn-secondary-bg-active: linear-gradient(180deg, #232326 0%, #28282b 60%, #2d2d31 100%);
  --on-primary: #202023;
```

Then search both repos for leftover hard-coded near-blacks (`#09090b`, `#0c0c0e`, `#0e0e11`, `#111114`, `#121215`,
`#151518`) in dark-only CSS, OG images and `tauri.conf.json` `backgroundColor`, and move them to the matching value above.
Shadows stay black; on the lighter ground they can drop ~20% opacity if they look heavy.

All four options:

| Token | Now | 1 · Graphite | 2 · Charcoal | 3 · Soft charcoal |
|---|---|---|---|---|
| app `--chrome` | `#0e0e11` | `#141416` | `#1a1a1d` | `#202023` |
| app `--panel` | `#121215` | `#18181b` | `#1f1f22` | `#26262a` |
| app `--raised` | `#1f1f23` | `#222226` | `#29292d` | `#303035` |
| app `--raised-hover` | `#27272a` | `#2a2a2f` | `#313136` | `#38383e` |
| app `--canvas` | `#1e1e22` | `#1f1f22` | `#26262a` | `#2c2c30` |
| app `--text-3` | `#8b8b94` | `#8b8b94` | `#8e8e98` | `#95959f` |
| site `--paper` | `#09090b` | `#141416` | `#1a1a1d` | `#202023` |
| site `--paper-2` | `#0e0e11` | `#17171a` | `#1d1d20` | `#232326` |
| site `--surface` | `#121215` | `#1b1b1e` | `#222226` | `#29292d` |
| site `--surface-2` | `#18181c` | `#222226` | `#29292d` | `#303035` |

Where to change on the website (`markup-website/src/styles/globals.css`): the block `:root[data-theme='dark']` (line ~66)
**and** the copy under `@media (prefers-color-scheme: dark)` (line ~126). Both must match. Also shift the hard-coded
darks that sit on top of the ground, or they will look like holes:
`--field-bg` (`#0c0c0e → #111114` gradient), `--field-bg-focus`, `--btn-secondary-bg*` gradients, `--tile`. Rule: add the
same delta as the ground moved (option 2 moves ~`+0x10`).

`CLAUDE.md` says app and site colours change together: do both in one piece of work and check the site in dark at 375px.
The desktop window background in `src-tauri/tauri.conf.json` (`backgroundColor`, if set) and `setBackgroundColor` calls
should match `--chrome` so there is no dark flash on start.

---

## 3. Shared primitives (CSS)

Add these once in `styles.css` and reuse them; the screens below use them.

```css
/* Section label: muted, with an optional count or action on the right. */
.section-label { display: flex; align-items: center; justify-content: space-between; height: 28px; padding: 0 8px;
  font-size: 11.5px; font-weight: 500; color: var(--text-3); }
.section-label .count { font: 500 10.5px var(--mono-font); color: var(--text-3); }

/* Row meta on the right of a layer/page row (width, agent name). */
.row-meta { margin-left: auto; font: 500 10.5px var(--mono-font); color: var(--text-3); }
.row-meta.is-agent { color: var(--agent-text); }

/* Key hint. */
.kbd { font: 500 10.5px var(--mono-font); color: var(--text-3); padding: 1px 5px; border-radius: 4px;
  background: var(--tile); box-shadow: inset 0 0 0 1px var(--border-strong); }

/* Fields: fill + ring instead of an outline box. */
.field { display: flex; align-items: center; gap: 8px; height: 28px; padding: 0 8px; border-radius: 7px;
  background: var(--field-bg); box-shadow: var(--field-ring); font: 500 12px var(--mono-font); }
.field .field-key { color: var(--text-3); font-size: 11px; }

/* Primary button. */
.primary-button { background: var(--primary-bg); box-shadow: var(--primary-shadow); color: #fff;
  transition: box-shadow var(--dur) ease, filter var(--dur) ease; }
.primary-button:hover { filter: brightness(1.06); }
```

Hover/active/focus: transition the existing ring/shadow/fill (~180ms). No sheen sweeps, lifts or icon nudges.

---

## 4. Editor

![](img/editor-dark.png)

### 4.1 Title bar

![](img/detail-titlebar.png)

Now the title bar (`workspace/FileTabs.tsx`, rendered from `App.tsx:184`) holds only tabs. The agent status, Share and Zoom
sit in `PanelTop` (`panels/PanelTop.tsx`) at the top of the right panel.

After, left to right: home button, tabs (active tab = raised tile with `--hi`), flexible drag area, **agent pill**, avatar,
zoom, Export, Share.

Steps:

1. Give `FileTabs` a slot for right-side content: `right?: ReactNode`, rendered after `.title-bar-drag`.
2. In `App.tsx`, when a document is open, pass `right={<EditorActions …/>}`. Move from `PanelTop` into a new
   `editor/EditorActions.tsx`: the bridge status (as the pill below), `<ShareButton />`, `<ZoomMenu />`. Add an Export button
   that opens the existing export panel (`export/`), and the account avatar (section 6.2).
   Zoom needs the editor's `viewport` and `runCommand`; lift them through a small context or keep `ZoomMenu` in
   `Editor.tsx` and portal it into the title bar slot. Pick the portal if lifting state is messy.
3. Delete `PanelTop` from the right panel (it becomes empty).

Agent pill (replaces `.bridge-status`):

```tsx
// editor/AgentPill.tsx
export function AgentPill({ status, agentName, busy }: { status: 'connected' | 'connecting' | 'offline'; agentName?: string; busy: boolean }) {
  if (status !== 'connected') {
    return <span className="agent-pill is-idle" data-tip="Run markup mcp from an agent to connect">{status === 'connecting' ? 'Connecting' : 'Agents offline'}</span>;
  }
  return (
    <span className="agent-pill" data-tip="Agents can reach this file through markup mcp">
      <span className="agent-orb" aria-hidden />
      {busy ? `${agentName ?? 'Agent'} is editing` : agentName ?? 'Agent connected'}
      {busy && <span className="agent-live" aria-hidden />}
    </span>
  );
}
```

```css
.agent-pill { display: inline-flex; align-items: center; gap: 8px; height: 30px; padding: 0 10px 0 6px; border-radius: 99px;
  font-size: 12px; font-weight: 500; color: var(--text); background: var(--agent-soft); box-shadow: inset 0 0 0 1px rgb(139 92 246 / 0.28); }
.agent-pill.is-idle { padding: 0 10px; background: transparent; box-shadow: inset 0 0 0 1px var(--border-strong); color: var(--text-2); }
.agent-orb { width: 18px; height: 18px; border-radius: 99px; background: radial-gradient(circle at 30% 30%, #c4b5fd, #7c3aed); }
.agent-live { width: 6px; height: 6px; border-radius: 9px; background: var(--agent); box-shadow: 0 0 0 3px rgb(139 92 246 / 0.25);
  animation: agent-pulse 1.6s var(--ease-in-out) infinite; }
@media (prefers-reduced-motion: reduce) { .agent-live { animation: none; } }
```

`busy` and `agentName`: the agent presence already exists for the canvas (agents working on nodes show a working
indicator; see `finish_working_on_nodes` handling in `bridge/`). Use the same source; do not invent a new one.

### 4.2 Floating tool dock (replaces `.tool-rail`)

![](img/detail-dock.png)

Now: `Editor.tsx:414` sets the grid to `left | RAIL_WIDTH(44) | canvas | right`, and `.tool-rail` (line ~425) renders
`RAIL_TOOLS` vertically with `data-tip-side="right"`.

After: three columns, the dock is absolutely positioned inside the canvas cell.

```tsx
// Editor.tsx
<main className="workspace" style={{ gridTemplateColumns: `${widths.left}px minmax(0, 1fr) ${widths.right}px` }}>
  <LayersPanel … />
  <div className="canvas-cell">
    <Canvas … />
    <div className="tool-dock" role="toolbar" aria-label="Tools">
      {RAIL_TOOLS.map((t) => (
        <Fragment key={t.id}>
          <button className={`tool-button ${tool === t.id ? 'is-active' : ''}`} aria-pressed={tool === t.id}
            aria-label={`${t.label} (${t.shortcut})`} aria-keyshortcuts={t.shortcut}
            data-tip={t.label} data-tip-key={t.shortcut} data-tip-side="top" onClick={() => setTool(t.id)}>
            {icons[t.id]}
          </button>
          {TOOL_GROUP_ENDS.has(t.id) && <span className="tool-dock-sep" aria-hidden />}
        </Fragment>
      ))}
      <span className="tool-dock-sep" aria-hidden />
      <TemplatesButton onInsert={insertTemplate} />
    </div>
  </div>
  {/* right panel */}
</main>
```

Remove `RAIL_WIDTH` and any code that subtracts it (search `RAIL_WIDTH`, and the zoom-to-fit / viewport maths that
assumes the rail; the canvas is now 44px wider).

```css
.canvas-cell { position: relative; min-width: 0; }
.tool-dock { position: absolute; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 5;
  display: flex; align-items: center; gap: 2px; padding: 5px; border-radius: 12px;
  background: var(--dock-bg); backdrop-filter: blur(14px); box-shadow: var(--dock-shadow); }
.tool-dock .tool-button { width: 34px; height: 34px; border-radius: 8px; color: var(--text-2); }
.tool-dock .tool-button:hover { background: var(--hover-strong); color: var(--text); }
.tool-dock .tool-button.is-active { color: #fff; background: var(--accent-fill);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.2), 0 2px 8px -2px rgb(91 71 255 / 0.6); }
.tool-dock-sep { width: 1px; height: 20px; background: var(--border-strong); margin: 0 4px; }
```

Check: the tooltip component (`ui/Tooltip.tsx`) supports `data-tip-side="top"`; if not, add it. Popovers opened from the
dock (templates) must open upward. The canvas must not pan/zoom when the pointer is over the dock
(stop `pointerdown`/`wheel` propagation on `.tool-dock`).

### 4.3 Left panel: pages and layers

![](img/detail-sidebar.png)

- Replace the bold titles with `.section-label`: "Pages" with a `+` action, "Layers" with the layer count.
- Rows: icon (15px, `--text-3`), name, `.row-meta` on the right. Artboards show their width in mono (`1440`).
  A layer an agent is working on shows the agent name with `.row-meta.is-agent` (same presence source as 4.1).
- Current page row: `background: var(--hover)`. Selected layer: `background: var(--accent-soft)` and the icon in `--accent`.
- One hairline divider between pages and layers, full panel width.
- Bottom: Settings row with a `.kbd` hint (`Ctrl ,` / `⌘ ,` from `isMacPlatform()`).

### 4.4 Right panel (inspector)

![](img/detail-inspector.png)

- Top: segmented `Design | Theme` + Comments and History icon buttons (already exist; restyle only). Segmented control:
  track `--chrome` with `--field-ring`, active segment `--raised-2`/`--raised` with `--hi` and a 1px shadow.
- Groups: title 12px/600 in `--text`, `+` action in `--text-3`, padding `12px 12px 14px`, hairline between groups.
- Fields: `.field` with a key letter (`W`, `H`, `X`, `Y`, `Gap`, `Pad`) in `--text-3`. Two per row via `display:flex; gap:6px`.
- Artboard group shows device preset icons (desktop 1440, tablet 768, mobile 390) on the right of its title. Clicking
  one resizes the selected artboard through the existing resize op.
- With nothing selected (`NoSelection.tsx`): keep Page background, and move "Connect your agent" into the agent card's
  empty state (4.5) instead of its own MCP section.

### 4.5 Agent card (new)

At the bottom of the right panel while an agent is working; hidden otherwise. Data comes from the history log
(`useLog()` in `store/hooks`, the same one `panels/AgentLog.tsx` uses): count the current agent session's entries.
"Undo reverts all of them" maps to the existing per-actor revert (`doc.revertEntry`), applied to the session's entries.
If session grouping does not exist yet, ship the card without the progress bar and without "Undo all"; do not fake numbers.

```css
.agent-card { margin: auto 12px 12px; padding: 12px; border-radius: 10px;
  background: linear-gradient(180deg, rgb(139 92 246 / 0.1), rgb(139 92 246 / 0.04));
  box-shadow: inset 0 0 0 1px rgb(139 92 246 / 0.22), var(--hi); }
```

### 4.6 Canvas

- `--canvas` one step lighter than `--panel` (already true; keep it after the shade change).
- Artboards: `box-shadow: 0 1px 2px rgb(0 0 0 / .3), 0 12px 32px -10px rgb(0 0 0 / .5)` (dark),
  `0 0 0 1px rgb(0 0 0 / .06), 0 18px 40px -18px rgb(0 0 0 / .25)` (light). Token: `--shadow-artboard`.
- Size badge under the selection: indigo pill, mono 10.5px (exists in `SelectionOverlay`; restyle only).
- Agent-touched layer: dashed violet ring + cursor label "Claude · rewriting Hero" (already drawn for agent presence;
  check it uses `--agent`, not `--accent`).

---

## 5. Start screen (files)

![](img/detail-start-center.png)

Now `workspace/Dashboard.tsx` renders: sidebar (Files: All files, Archive, `<AccountCard />`), header (title, search,
grid/list toggle, New folder, New file), and the grid or the dashed `.dashboard-empty` box.

After:

**Sidebar** (232px): brand row (logo tile + "Markup"), Recent, All files (count), Archive, divider, "Folders" label with
`+`, the folder tree with counts, flexible space, `<AccountCard />`, agent connection row (green dot + "Claude Code
connected", from the bridge status).

**Main**, only for the root "All files" view without a search query:

```tsx
<section className="start">
  <h1 className="start-title">What are we designing?</h1>
  <p className="start-sub">Open a file, start a new one, or let your agent begin.</p>
  <label className="start-search">
    <span className="row-icon">{icons.search}</span>
    <input placeholder="Search files, pages and layers" value={query} onChange={…} />
    <span className="kbd">{mac ? '⌘ K' : 'Ctrl K'}</span>
    <button className="primary-button" onClick={() => void newFile()}>{icons.plus} New file</button>
  </label>
  <div className="start-quick">
    <button className="chip" onClick={() => void newFile({ preset: 'desktop' })}>{icons.desktop} Desktop 1440</button>
    <button className="chip" onClick={() => void newFile({ preset: 'mobile' })}>{icons.mobile} Mobile 390</button>
    <a className="chip" href="https://markup.here/extension/">{icons.snapshot} Snapshot a website</a>
    <button className="chip" onClick={openConnectAgent}>{icons.agent} Ask your agent</button>
  </div>
  <div className="start-recent">
    <div className="start-recent-head"><b>Recent</b><button className="text-button" onClick={showAll}>See all</button></div>
    <div className="start-recent-grid">{recent.slice(0, 3).map((item) => <Card key={item.id} item={item} … />)}</div>
  </div>
</section>
```

```css
.start { width: min(780px, 100%); margin: 0 auto; padding-top: 110px; display: flex; flex-direction: column; align-items: center; }
.start-title { font-size: 28px; font-weight: 600; letter-spacing: -0.03em; margin: 0; }
.start-sub { margin: 8px 0 26px; color: var(--text-3); font-size: 14px; }
.start-search { width: 100%; display: flex; align-items: center; gap: 10px; height: 54px; padding: 0 8px 0 16px; border-radius: 14px;
  background: var(--panel); box-shadow: inset 0 0 0 1px var(--border-strong), var(--hi), 0 16px 40px -16px rgb(0 0 0 / 0.6); }
.start-search input { flex: 1; background: none; border: 0; font-size: 14px; color: var(--text); }
.start-quick { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; margin-top: 16px; }
.chip { display: inline-flex; align-items: center; gap: 7px; height: 32px; padding: 0 13px; border-radius: 99px;
  font-size: 12.5px; font-weight: 500; color: var(--text-2); box-shadow: inset 0 0 0 1px var(--border-strong); }
.chip:hover { color: var(--text); background: var(--hover); }
.start-recent { width: 100%; margin-top: 56px; }
.start-recent-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
@media (max-width: 720px) { .start { padding-top: 48px; } .start-recent-grid { grid-template-columns: 1fr; } }
```

Notes:
- Ctrl/⌘ K focuses the search from anywhere on the files screen. Typing switches to the existing search results view.
- "Desktop 1440" / "Mobile 390" create a file with one artboard of that size. If `newFile` has no preset option, add one
  that creates the artboard through the existing doc op after creation.
- Agent pill on file cards ("Claude", "Cursor"): **not possible yet**. `LibraryItem` (`packages/doc/src/library.ts`) has
  no last-editor field. Either add `lastActor?: { kind: 'agent' | 'user'; name: string }` written on save, or ship the
  cards without the pill. Do not show a hard-coded one.
- Empty library: keep the heading, search and quick starts; replace "Recent" with nothing (no dashed box).
- Folder views and Archive keep today's grid with the restyled header.

---

## 6. Profiles (accounts)

Account logic lives in `apps/app/src/cloud/` and stays as is: `account.ts` (state machine), `handoff.ts` (sign-in on the
website, PKCE + `markup://auth/callback`), `vault.ts` (encrypted session), `AccountCard.tsx` (UI). Accounts exist only in
the desktop build with cloud settings (`readCloudConfig`); on the web build `useAccount()` returns `{ status: 'off' }` and
nothing account-related renders.

### 6.1 States and what the UI shows

| `AccountState.status` | Files sidebar (`AccountCard`) | Editor title bar |
|---|---|---|
| `off` | nothing | nothing |
| `loading` | nothing (avoid a flash) | nothing |
| `signedOut` | "Sign in" primary + "Create account" link; `error` shown under it | "Sign in" ghost pill |
| `waiting` | "Finish signing in in your browser" + "Open again" + "Cancel" | spinner pill "Signing in" |
| `finishing` | spinner row | spinner pill |
| `signedIn` | identity row (avatar, name, email), menu: storage, usage switch, Sign out | avatar (photo or orb) opening the same menu |

### 6.2 Avatar in the title bar

Neutral pill with the first name and a small accent-gradient orb, or the real photo when `user.avatar` is set. No stock
person icon. Reuse `Avatar` from `AccountCard.tsx` (the `account-orb` fallback already exists).

```tsx
// cloud/AccountButton.tsx
export function AccountButton() {
  const state = useAccount();
  if (state.status === 'off' || state.status === 'loading') return null;
  if (state.status !== 'signedIn') {
    const busy = state.status === 'waiting' || state.status === 'finishing';
    return <button className="account-pill" disabled={busy} onClick={() => void sharedAccount()?.signIn('login')}>{busy ? 'Signing in' : 'Sign in'}</button>;
  }
  const first = state.user.name?.split(' ')[0] ?? state.user.email.split('@')[0];
  return <button className="account-pill" onClick={openAccountMenu}><Avatar user={state.user} />{first}</button>;
}
```

The menu is the same `account-pop` the card uses; extract it from `AccountCard.tsx` into `AccountMenu.tsx` so both places
share it.

### 6.3 Start screen placement

`<AccountCard />` moves to the bottom of the new sidebar, above the agent connection row. Its styles in
`cloud/account.css` follow the new tokens (`--tile`, `--hi`, `--primary-*`).

---

## 7. Sessions getting lost: fixed (done in this change)

### Cause

The session (access + refresh token) was encrypted and stored only in the webview's **localStorage**. Two things lost it:

1. **WebView2 flushes localStorage to disk lazily.** supabase-js refreshes the token about every hour and the server
   rotates the refresh token. If the app closed soon after a refresh, the new value never reached disk. Next launch sent
   the old refresh token; Supabase saw a reused token and revoked the whole session, so the user was signed out.
2. **One keychain hiccup disabled saving for the whole run.** If the OS credential store failed once (common right after
   boot or wake on Windows), `vault.ts` switched to "memory only" until restart: the startup read returned no session
   (signed out), and every later token refresh stayed in memory only.

Also fixed: two quick writes could finish out of order (encryption is async), so an older token could overwrite a newer one.

### What changed

| File | Change |
|---|---|
| `apps/app/src-tauri/src/vault.rs` | New commands `vault_blob_get / vault_blob_set / vault_blob_remove`: one file per storage name under `<app local data>/vault/`, written to a temp file, `fsync`, then renamed. Names and values are validated (only `v1.` ciphertext, max 64 KB, no path characters). |
| `apps/app/src-tauri/src/lib.rs` | Registers the three commands. |
| `apps/app/src/cloud/vault.ts` | `durableBacking(files, localStorage)`: reads the file first, falls back to localStorage (so existing sessions keep working), writes both. `createVault`: retries keychain calls (150 / 500 / 1500 ms), no more permanent memory-only mode (each later write tries again), newest value per name kept in memory, writes per name run in order, a read racing a remove cannot bring the value back. |
| `apps/app/src/cloud/account.ts` | `tauriBlobStore(invoke)` and the wiring: `createVault(tauriKeyStore(invoke), durableBacking(tauriBlobStore(invoke), localStorage))`. |
| `apps/app/test/cloud.test.ts` | 6 new tests (retry, re-persist after the store recovers, write order, remove race, file-first read, file store failure), 1 adjusted. |

The encryption model is unchanged: the key stays in the OS credential store, files and localStorage hold only ciphertext
bound to its name.

### Verified

- `pnpm vitest run test/cloud.test.ts test/accountCard.test.tsx`: 43 passed.
- `tsc --noEmit -p apps/app`: no errors.
- `cargo test --lib vault` in `src-tauri`: 3 passed (including the atomic write test).

### Not verified yet (do this before release)

End to end in the desktop app with the real Supabase project:

1. `pnpm --filter app desktop:dev`, sign in.
2. Check `%LOCALAPPDATA%\<identifier>\vault\markup.session.txt` exists and starts with `v1.`.
3. Wait for a token refresh (access tokens last 1 h by default; supabase-js refreshes shortly before). The file's
   modified time changes when it happens. Close the app right away (Alt+F4).
4. Start again: still signed in. Repeat 5 times.
5. Sleep/wake the machine, start the app: still signed in.

Server side (Supabase dashboard, Authentication → Sessions), worth checking once: refresh token rotation on, reuse
interval 10 s (default), no inactivity timeout or time-box unless you want one. A short time-box would also sign users
out and looks like the same bug.

### Release note draft (when it ships)

Changelog `fixed`: "You stay signed in after closing the app right after it refreshed your session."

---

## 8. Checklist

- [ ] Apply Soft charcoal (2.3) to `styles.css` and `markup-website/src/styles/globals.css` (both dark blocks); check the site in dark at 375px.
- [ ] Tokens and primitives (2.1, 3).
- [ ] Start screen (5). Light + dark, 375px wide, empty library, search, Ctrl/⌘ K.
- [ ] Title bar actions + agent pill (4.1). Desktop and web build.
- [ ] Tool dock (4.2). Keyboard shortcuts unchanged, tooltips on top, templates popover opens upward, no canvas pan over the dock.
- [ ] Left panel labels and rows (4.3).
- [ ] Inspector restyle (4.4), agent card (4.5) only with real data.
- [ ] Account pill + shared menu (6).
- [ ] Session fix: manual desktop check (7).
- [ ] `pnpm --filter app test`, `pnpm -r typecheck`, screenshots of both screens in both themes.
- [ ] Version bump → changelog entry in `markup-website/src/content/changelog.ts` (see CLAUDE.md, Releases).
