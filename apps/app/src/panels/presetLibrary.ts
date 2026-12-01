import type { Styles, StyleValue } from '@markup/doc';
import { BORDER_KEYS } from './effects';

/**
 * One-click looks for the selected layers, grouped like a design tool's style library: gradient fills, glass,
 * shadows and borders for frames; gradient, outline and shadow effects for text. Each preset is the
 * exact set of styles it writes (null clears a property), so hovering one can preview it on the canvas and a
 * click commits the same values.
 */

export type Edit = Record<string, StyleValue | null>;

export interface Preset {
  id: string;
  name: string;
  styles: Edit;
}

export type PresetGroupId = 'fill' | 'glass' | 'shadow' | 'border' | 'textFill' | 'textEffect' | 'textShadow';

export interface PresetGroup {
  id: PresetGroupId;
  label: string;
  /** How the tile draws its sample (see StylePresets). */
  sample: 'box' | 'glass' | 'lifted' | 'outline' | 'text';
  presets: Preset[];
}

/** A border on all four sides, clearing every other border property the layer stores. */
const border = (value: string | null): Edit => ({ ...Object.fromEntries(BORDER_KEYS.map((k) => [k, null])), border: value });

const fill = (id: string, name: string, image: string): Preset => ({ id, name, styles: { backgroundImage: image } });

const FILLS: Preset[] = [
  { id: 'none', name: 'None', styles: { backgroundImage: null } },
  fill('indigo', 'Indigo', 'linear-gradient(135deg, #8b7dff 0%, #5b47ff 100%)'),
  fill('sunset', 'Sunset', 'linear-gradient(135deg, #fb923c 0%, #db2777 100%)'),
  fill('ocean', 'Ocean', 'linear-gradient(135deg, #22d3ee 0%, #2563eb 100%)'),
  fill('mint', 'Mint', 'linear-gradient(135deg, #6ee7b7 0%, #059669 100%)'),
  fill('peach', 'Peach', 'linear-gradient(135deg, #fde68a 0%, #fca5a5 100%)'),
  fill('lavender', 'Lavender', 'linear-gradient(135deg, #e0e7ff 0%, #f5d0fe 100%)'),
  fill('silver', 'Silver', 'linear-gradient(180deg, #ffffff 0%, #e4e4e7 100%)'),
  fill('night', 'Night', 'linear-gradient(180deg, #27272a 0%, #09090b 100%)'),
  fill('aurora', 'Aurora', 'radial-gradient(at 20% 20%, #a78bfa 0, transparent 50%), radial-gradient(at 85% 30%, #f472b6 0, transparent 50%), radial-gradient(at 50% 95%, #38bdf8 0, transparent 55%), linear-gradient(#1e1b4b, #1e1b4b)'),
  fill('pastel', 'Pastel mesh', 'radial-gradient(at 15% 15%, #fbcfe8 0, transparent 55%), radial-gradient(at 85% 20%, #bfdbfe 0, transparent 55%), radial-gradient(at 50% 90%, #fef08a 0, transparent 60%), linear-gradient(#ffffff, #ffffff)'),
  fill('spotlight', 'Spotlight', 'radial-gradient(circle at 50% 0%, rgba(127, 112, 255, 0.55) 0%, transparent 65%), linear-gradient(#0a0a0b, #0a0a0b)'),
  fill('holo', 'Holographic', 'conic-gradient(from 210deg at 50% 50%, #f0abfc, #a5b4fc, #67e8f9, #fde68a, #f0abfc)'),
  fill('gold', 'Gold', 'linear-gradient(135deg, #fde68a 0%, #d97706 50%, #fef3c7 100%)'),
  fill('fade', 'Fade down', 'linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.6) 100%)'),
];

const glass = (id: string, name: string, bg: string, blur: string, line: string, shadow: string): Preset => ({
  id,
  name,
  styles: { backgroundColor: bg, backgroundImage: null, backdropFilter: blur, WebkitBackdropFilter: null, ...border(`1px solid ${line}`), boxShadow: shadow },
});

const GLASS: Preset[] = [
  { id: 'none', name: 'None', styles: { backdropFilter: null, WebkitBackdropFilter: null } },
  glass('frosted', 'Frosted', 'rgba(255, 255, 255, 0.18)', 'blur(20px) saturate(160%)', 'rgba(255, 255, 255, 0.3)', 'inset 0 1px 0 rgba(255, 255, 255, 0.4), 0 8px 32px rgba(0, 0, 0, 0.12)'),
  glass('liquid', 'Liquid', 'rgba(255, 255, 255, 0.08)', 'blur(10px) saturate(200%) brightness(1.1)', 'rgba(255, 255, 255, 0.35)', 'inset 0 1px 1px rgba(255, 255, 255, 0.6), inset 0 -1px 1px rgba(255, 255, 255, 0.15), 0 10px 30px rgba(0, 0, 0, 0.15)'),
  glass('smoke', 'Smoke', 'rgba(10, 10, 12, 0.45)', 'blur(24px) saturate(140%)', 'rgba(255, 255, 255, 0.08)', 'inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 12px 40px rgba(0, 0, 0, 0.35)'),
  glass('clear', 'Clear', 'rgba(255, 255, 255, 0.05)', 'blur(6px)', 'rgba(255, 255, 255, 0.18)', 'inset 0 1px 0 rgba(255, 255, 255, 0.2)'),
  glass('acrylic', 'Acrylic', 'rgba(255, 255, 255, 0.6)', 'blur(30px) saturate(180%)', 'rgba(255, 255, 255, 0.5)', '0 8px 24px rgba(0, 0, 0, 0.08)'),
  glass('tinted', 'Tinted', 'rgba(127, 112, 255, 0.22)', 'blur(18px) saturate(180%)', 'rgba(255, 255, 255, 0.25)', 'inset 0 1px 0 rgba(255, 255, 255, 0.3), 0 8px 32px rgba(91, 71, 255, 0.25)'),
  glass('rose', 'Rose', 'rgba(244, 114, 182, 0.2)', 'blur(18px) saturate(170%)', 'rgba(255, 255, 255, 0.25)', 'inset 0 1px 0 rgba(255, 255, 255, 0.3), 0 8px 32px rgba(219, 39, 119, 0.2)'),
];

const shadow = (id: string, name: string, value: string): Preset => ({ id, name, styles: { boxShadow: value } });

const SHADOWS: Preset[] = [
  { id: 'none', name: 'None', styles: { boxShadow: null } },
  shadow('xs', 'Subtle', '0 1px 2px rgba(0, 0, 0, 0.06)'),
  shadow('sm', 'Small', '0 1px 2px rgba(0, 0, 0, 0.06), 0 2px 6px rgba(0, 0, 0, 0.06)'),
  shadow('md', 'Medium', '0 2px 4px rgba(0, 0, 0, 0.04), 0 8px 20px -4px rgba(0, 0, 0, 0.12)'),
  shadow('lg', 'Large', '0 4px 8px rgba(0, 0, 0, 0.04), 0 20px 40px -12px rgba(0, 0, 0, 0.22)'),
  shadow('float', 'Floating', '0 1px 1px rgba(0, 0, 0, 0.03), 0 4px 8px rgba(0, 0, 0, 0.04), 0 16px 32px rgba(0, 0, 0, 0.06), 0 40px 80px -20px rgba(0, 0, 0, 0.2)'),
  shadow('glow', 'Glow', '0 0 0 1px rgba(127, 112, 255, 0.35), 0 8px 32px rgba(127, 112, 255, 0.45)'),
  shadow('neon', 'Neon', '0 0 6px rgba(34, 211, 238, 0.9), 0 0 24px rgba(34, 211, 238, 0.6), 0 0 64px rgba(34, 211, 238, 0.35)'),
  shadow('hard', 'Hard', '6px 6px 0 #0a0a0b'),
  shadow('inner', 'Inner', 'inset 0 2px 6px rgba(0, 0, 0, 0.15)'),
  shadow('bevel', 'Bevel', 'inset 0 1px 0 rgba(255, 255, 255, 0.5), inset 0 -2px 0 rgba(0, 0, 0, 0.12), 0 1px 2px rgba(0, 0, 0, 0.12)'),
  shadow('ring', 'Ring', '0 0 0 4px rgba(91, 71, 255, 0.25)'),
];

const BORDERS: Preset[] = [
  { id: 'none', name: 'None', styles: border(null) },
  { id: 'hairline', name: 'Hairline', styles: border('1px solid rgba(0, 0, 0, 0.08)') },
  { id: 'light', name: 'Light', styles: border('1px solid #e4e4e7') },
  { id: 'dark', name: 'Dark', styles: border('1px solid #18181b') },
  { id: 'accent', name: 'Accent', styles: border('2px solid #5b47ff') },
  { id: 'dashed', name: 'Dashed', styles: border('1.5px dashed #a1a1aa') },
  { id: 'dotted', name: 'Dotted', styles: border('2px dotted #71717a') },
  { id: 'white', name: 'White line', styles: border('1px solid rgba(255, 255, 255, 0.24)') },
  {
    id: 'gradient',
    name: 'Gradient',
    styles: { ...border('2px solid transparent'), background: 'linear-gradient(#ffffff, #ffffff) padding-box, linear-gradient(135deg, #7f70ff, #f472b6) border-box', backgroundColor: null, backgroundImage: null },
  },
];

/** Properties a text fill effect writes; "Solid" clears them all. */
const TEXT_FILL_CLEAR: Edit = { backgroundImage: null, backgroundClip: null, WebkitBackgroundClip: null, WebkitTextFillColor: null, WebkitTextStroke: null };

const textGradient = (id: string, name: string, image: string): Preset => ({
  id,
  name,
  styles: { ...TEXT_FILL_CLEAR, backgroundImage: image, backgroundClip: 'text', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' },
});

const TEXT_FILLS: Preset[] = [
  { id: 'solid', name: 'Solid', styles: TEXT_FILL_CLEAR },
  textGradient('indigo', 'Indigo', 'linear-gradient(90deg, #8b7dff 0%, #5b47ff 100%)'),
  textGradient('sunset', 'Sunset', 'linear-gradient(90deg, #f97316 0%, #db2777 100%)'),
  textGradient('ocean', 'Ocean', 'linear-gradient(90deg, #06b6d4 0%, #2563eb 100%)'),
  textGradient('rainbow', 'Spectrum', 'linear-gradient(90deg, #5b47ff 0%, #c026d3 50%, #f97316 100%)'),
  textGradient('gold', 'Gold', 'linear-gradient(180deg, #fde68a 0%, #b45309 100%)'),
  textGradient('chrome', 'Chrome', 'linear-gradient(180deg, #fafafa 0%, #71717a 50%, #e4e4e7 100%)'),
  textGradient('fade', 'Fade', 'linear-gradient(180deg, #18181b 30%, rgba(24, 24, 27, 0.25) 100%)'),
];

const TEXT_EFFECTS: Preset[] = [
  { id: 'none', name: 'None', styles: { WebkitTextStroke: null, WebkitTextFillColor: null } },
  { id: 'outline', name: 'Outline', styles: { ...TEXT_FILL_CLEAR, WebkitTextStroke: '1.5px currentcolor', WebkitTextFillColor: 'transparent' } },
  { id: 'thick', name: 'Thick stroke', styles: { WebkitTextStroke: '3px #0a0a0b' } },
  { id: 'underline', name: 'Underline', styles: { textDecorationLine: 'underline', textDecorationThickness: '2px', textUnderlineOffset: '4px' } },
  { id: 'upper', name: 'Uppercase', styles: { textTransform: 'uppercase', letterSpacing: '0.08em' } },
  { id: 'tight', name: 'Tight', styles: { letterSpacing: '-0.035em' } },
];

const textShadow = (id: string, name: string, value: string): Preset => ({ id, name, styles: { textShadow: value } });

const TEXT_SHADOWS: Preset[] = [
  { id: 'none', name: 'None', styles: { textShadow: null } },
  textShadow('soft', 'Soft', '0 2px 8px rgba(0, 0, 0, 0.25)'),
  textShadow('glow', 'Glow', '0 0 12px rgba(127, 112, 255, 0.9), 0 0 32px rgba(127, 112, 255, 0.5)'),
  textShadow('neon', 'Neon', '0 0 4px #ffffff, 0 0 12px #22d3ee, 0 0 28px #22d3ee, 0 0 48px #0891b2'),
  textShadow('retro', 'Retro', '3px 3px 0 #f472b6, 6px 6px 0 #22d3ee'),
  textShadow('long', 'Long', Array.from({ length: 8 }, (_, i) => `${i + 1}px ${i + 1}px 0 rgba(0, 0, 0, ${(0.22 - i * 0.02).toFixed(2)})`).join(', ')),
  textShadow('emboss', 'Emboss', '0 1px 0 rgba(255, 255, 255, 0.8), 0 -1px 0 rgba(0, 0, 0, 0.3)'),
  textShadow('lift', 'Lifted', '0 1px 0 #d4d4d8, 0 2px 0 #c4c4c8, 0 3px 0 #b4b4b8, 0 6px 10px rgba(0, 0, 0, 0.2)'),
];

export const FRAME_GROUPS: PresetGroup[] = [
  { id: 'fill', label: 'Gradient', sample: 'box', presets: FILLS },
  { id: 'glass', label: 'Glass', sample: 'glass', presets: GLASS },
  { id: 'shadow', label: 'Shadow', sample: 'lifted', presets: SHADOWS },
  { id: 'border', label: 'Border', sample: 'outline', presets: BORDERS },
];

export const TEXT_GROUPS: PresetGroup[] = [
  { id: 'textFill', label: 'Gradient', sample: 'text', presets: TEXT_FILLS },
  { id: 'textEffect', label: 'Effects', sample: 'text', presets: TEXT_EFFECTS },
  { id: 'textShadow', label: 'Shadow', sample: 'text', presets: TEXT_SHADOWS },
];

const norm = (v: StyleValue | null | undefined) => (v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim().toLowerCase());

/**
 * True when the layer already shows this preset: every property it sets has the same value. "None" presets
 * (all nulls) count only when the layer has none of those properties.
 */
export function presetApplied(styles: Styles, preset: Preset): boolean {
  const entries = Object.entries(preset.styles);
  const set = entries.filter(([, v]) => v !== null);
  if (!set.length) return entries.every(([k]) => styles[k] === undefined);
  return set.every(([k, v]) => norm(styles[k]) === norm(v));
}
