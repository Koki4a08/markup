import { MIXED, type FieldValue } from './fields/fields';
import { ColorField, TextField } from './previewFields';
import { splitTopLevel } from './effects';
import { icons } from './icons';

/** A two-stop linear gradient, the kind the editor can edit stop by stop. */
export interface Linear {
  angle: number;
  from: string;
  to: string;
}

const STOP = /^(.*?)(?:\s+(-?\d+(?:\.\d+)?%))?$/;

/** Reads `linear-gradient(135deg, a 0%, b 100%)`; anything richer (more stops, radial, layers) is null. */
export function parseLinear(value: string): Linear | null {
  const m = /^linear-gradient\((.*)\)$/i.exec(value.trim());
  if (!m) return null;
  const parts = splitTopLevel(m[1]!, ',').map((p) => p.trim());
  let angle = 180;
  if (parts[0] && /^-?\d+(\.\d+)?deg$/.test(parts[0])) angle = parseFloat(parts.shift()!);
  else if (parts[0]?.startsWith('to ')) {
    const dir: Record<string, number> = { 'to top': 0, 'to right': 90, 'to bottom': 180, 'to left': 270, 'to top right': 45, 'to bottom right': 135, 'to bottom left': 225, 'to top left': 315 };
    const a = dir[parts.shift()!];
    if (a === undefined) return null;
    angle = a;
  }
  if (parts.length !== 2) return null;
  const [from, to] = parts.map((p) => STOP.exec(p)![1]!.trim());
  return from && to ? { angle, from, to } : null;
}

export const writeLinear = (g: Linear) => `linear-gradient(${g.angle}deg, ${g.from} 0%, ${g.to} 100%)`;

const DEFAULT: Linear = { angle: 135, from: '#8b7dff', to: '#5b47ff' };

/**
 * The layer's gradient fill (background-image), under its background colour: a two-stop linear gradient edits as
 * angle and two colours; any other gradient as its CSS.
 */
export function GradientField({ value, onCommit }: { value: FieldValue; onCommit(value: string): void }) {
  if (value === undefined || value === '' || value === 'none') {
    return (
      <button type="button" className="text-button gradient-add is-wide" onClick={() => onCommit(writeLinear(DEFAULT))}>
        {icons.plus}
        Add gradient
      </button>
    );
  }
  const raw = value === MIXED ? '' : String(value);
  if (raw && !/gradient\(/i.test(raw)) return null;
  const linear = raw ? parseLinear(raw) : null;
  return (
    <div className="gradient-field is-wide">
      <div className="gradient-head">
        <span className="gradient-preview" style={{ backgroundImage: raw || undefined }} aria-hidden />
        {linear ? (
          <TextField label="Gradient angle" unit="deg" prefix="°" value={`${linear.angle}`} onCommit={(v) => onCommit(writeLinear({ ...linear, angle: parseFloat(v) || 0 }))} />
        ) : (
          <span className="gradient-kind">{value === MIXED ? 'Mixed' : 'Custom gradient'}</span>
        )}
        <button type="button" className="icon-button effect-remove" aria-label="Remove gradient" data-tip="Remove" onClick={() => onCommit('')}>
          {icons.minus}
        </button>
      </div>
      {linear ? (
        <>
          <ColorField label="Gradient start" value={linear.from} onCommit={(v) => v && onCommit(writeLinear({ ...linear, from: v }))} />
          <ColorField label="Gradient end" value={linear.to} onCommit={(v) => v && onCommit(writeLinear({ ...linear, to: v }))} />
        </>
      ) : (
        value !== MIXED && <TextField label="Gradient CSS" hideLabel value={raw} onCommit={(v) => onCommit(v)} />
      )}
    </div>
  );
}
