import { useState, type CSSProperties } from 'react';
import type { MarkupNode, Styles, StyleValue } from '@markup/doc';
import { toCss } from '../canvas/NodeView';
import { endPreview, runPreview } from '../canvas/preview';
import { Section } from './fields/fields';
import { FRAME_GROUPS, presetApplied, TEXT_GROUPS, type Edit, type Preset, type PresetGroup, type PresetGroupId } from './presetLibrary';

/** The group last opened, per kind of layer, kept while the editor runs. */
const lastGroup: { frame: PresetGroupId; text: PresetGroupId } = { frame: 'fill', text: 'textFill' };

const cssOf = (styles: Edit): CSSProperties => toCss(Object.fromEntries(Object.entries(styles).filter(([, v]) => v !== null)) as Styles);

/** What a preset writes on this layer: "None" under Effects keeps a gradient text's transparent fill. */
function editFor(node: MarkupNode, group: PresetGroupId, preset: Preset): Edit {
  if (group === 'textEffect' && preset.id === 'none' && String(node.styles.backgroundClip ?? node.styles.WebkitBackgroundClip ?? '') === 'text') {
    return { WebkitTextStroke: null };
  }
  return preset.styles;
}

/** The tile's picture: the preset drawn on a sample of the right kind, so it reads before it is applied. */
function Sample({ group, preset }: { group: PresetGroup; preset: Preset }) {
  const css = cssOf(preset.styles);
  if (group.sample === 'text') {
    return (
      <span className="preset-sample is-text" aria-hidden>
        <span className="preset-glyph" style={css}>
          Aa
        </span>
      </span>
    );
  }
  return (
    <span className={`preset-sample ${group.sample === 'glass' ? 'is-colorful' : 'is-plain'}`} aria-hidden>
      {group.sample === 'glass' && <span className="preset-blob" />}
      <span className={`preset-shape is-${group.sample} ${preset.id === 'none' ? 'is-none' : ''}`} style={css} />
    </span>
  );
}

/**
 * Style library for the selection. Hovering (or focusing) a tile previews it on the canvas; leaving restores the
 * layer; a click applies it as one history entry.
 */
export function StylePresets({ nodes, write }: { nodes: MarkupNode[]; write: (targets: MarkupNode[], editFor: (n: MarkupNode) => Record<string, StyleValue | null>) => void }) {
  const text = nodes.every((n) => n.type === 'text');
  const groups = text ? TEXT_GROUPS : FRAME_GROUPS;
  const kind = text ? 'text' : 'frame';
  const [groupId, setGroupId] = useState<PresetGroupId>(lastGroup[kind]);
  const group = groups.find((g) => g.id === groupId) ?? groups[0]!;
  const single = nodes.length === 1 ? nodes[0]! : null;

  // One history entry for every selected layer; each may need its own variant (editFor).
  const apply = (preset: Preset) => write(nodes, (n) => editFor(n, group.id, preset));
  const preview = (preset: Preset) => {
    endPreview();
    runPreview(() => apply(preset));
  };

  return (
    <Section title="Styles">
      <div className="preset-tabs is-wide" role="tablist" aria-label="Style groups">
        {groups.map((g) => (
          <button
            key={g.id}
            type="button"
            role="tab"
            aria-selected={g.id === group.id}
            className={`preset-tab ${g.id === group.id ? 'is-on' : ''}`}
            onClick={() => {
              lastGroup[kind] = g.id;
              setGroupId(g.id);
            }}
          >
            {g.label}
          </button>
        ))}
      </div>
      <div className="preset-grid is-wide" role="tabpanel" aria-label={`${group.label} styles`} onPointerLeave={() => endPreview()}>
        {group.presets.map((p) => {
          const on = single ? presetApplied(single.styles, p) : false;
          return (
            <button
              key={p.id}
              type="button"
              className={`preset-tile ${on ? 'is-on' : ''}`}
              aria-label={`${group.label}: ${p.name}`}
              aria-pressed={on}
              onPointerEnter={() => preview(p)}
              onFocus={() => preview(p)}
              onBlur={() => endPreview()}
              onClick={() => {
                endPreview();
                apply(p);
              }}
            >
              <Sample group={group} preset={p} />
              <span className="preset-name">{p.name}</span>
            </button>
          );
        })}
      </div>
    </Section>
  );
}
