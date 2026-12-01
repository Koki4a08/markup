import { parseHtml, type Actor, type MarkupDoc, type NodeSpec } from '@markup/doc';
import type { Point } from '../../canvas/viewport';

/**
 * Ready-made layers for the rail's template library: device and social frames, layout blocks, cards, buttons,
 * text styles, form controls and small UI pieces. Each is plain HTML in Markup's layout dialect (flex, absolute,
 * simple block; text properties only on text), so it lands as ordinary editable layers.
 */

export type TemplateGroup = 'frames' | 'layout' | 'cards' | 'buttons' | 'text' | 'forms' | 'elements';

export interface Template {
  id: string;
  name: string;
  group: TemplateGroup;
  /** Root size in px, for the thumbnail's scale and for centring a new layer in the view. */
  w: number;
  h: number;
  html: string;
  /** Device and social frames: always a new artboard on the page, never nested in the selection. */
  artboard?: boolean;
  /** Shown under the name (frame sizes). */
  meta?: string;
  /** What the thumbnail sits on, for templates made to sit on colour (glass). */
  backdrop?: string;
}

export const GROUPS: { id: TemplateGroup; label: string }[] = [
  { id: 'frames', label: 'Frames' },
  { id: 'layout', label: 'Sections' },
  { id: 'cards', label: 'Cards' },
  { id: 'buttons', label: 'Buttons' },
  { id: 'text', label: 'Text' },
  { id: 'forms', label: 'Forms' },
  { id: 'elements', label: 'UI' },
];

const FONT = "font-family: Inter, system-ui, sans-serif;";
const INK = '#0a0a0b';
const MUTED = '#71717a';
const ACCENT = '#5b47ff';

/** A text layer. */
const t = (text: string, style: string, name?: string) => `<p ${name ? `layer-name="${name}" ` : ''}style="${FONT} ${style}">${text}</p>`;

const frame = (id: string, name: string, w: number, h: number, meta: string): Template => ({
  id,
  name,
  group: 'frames',
  w,
  h,
  meta,
  artboard: true,
  html: `<div layer-name="${name}" style="display: flex; flex-direction: column; width: ${w}px; height: ${h}px; background-color: #ffffff;"></div>`,
});

const button = (id: string, name: string, box: string, label: string, text: string): Template => ({
  id,
  name,
  group: 'buttons',
  w: 160,
  h: 44,
  html: `<div layer-name="${name}" style="display: flex; align-items: center; justify-content: center; gap: 8px; width: fit-content; height: 44px; padding: 0 20px; ${box}">${t(label, `font-size: 14px; font-weight: 600; line-height: 20px; ${text}`, 'Label')}</div>`,
});

const text = (id: string, name: string, w: number, h: number, value: string, style: string): Template => ({
  id,
  name,
  group: 'text',
  w,
  h,
  html: t(value, `width: ${w}px; ${style}`, name),
});

export const TEMPLATES: Template[] = [
  // Frames: sizes people start a design from.
  frame('iphone', 'iPhone 16', 393, 852, '393 × 852'),
  frame('iphone-max', 'iPhone 16 Pro Max', 440, 956, '440 × 956'),
  frame('android', 'Android', 412, 917, '412 × 917'),
  frame('ipad', 'iPad', 820, 1180, '820 × 1180'),
  frame('laptop', 'Laptop', 1440, 900, '1440 × 900'),
  frame('desktop', 'Desktop', 1920, 1080, '1920 × 1080'),
  frame('ig-post', 'Instagram post', 1080, 1350, '1080 × 1350'),
  frame('ig-story', 'Story', 1080, 1920, '1080 × 1920'),
  frame('square', 'Square post', 1080, 1080, '1080 × 1080'),
  frame('linkedin', 'LinkedIn post', 1200, 627, '1200 × 627'),
  frame('x-post', 'X post', 1600, 900, '1600 × 900'),
  frame('youtube', 'YouTube thumbnail', 1280, 720, '1280 × 720'),
  frame('slide', 'Slide 16:9', 1920, 1080, '1920 × 1080'),
  frame('a4', 'A4', 595, 842, '595 × 842'),

  // Sections
  {
    id: 'navbar',
    name: 'Navbar',
    group: 'layout',
    w: 1200,
    h: 72,
    html: `<div layer-name="Navbar" style="display: flex; align-items: center; justify-content: space-between; width: 1200px; height: 72px; padding: 0 32px; background-color: #ffffff; border-bottom: 1px solid #ececef;">
      <div layer-name="Brand" style="display: flex; align-items: center; gap: 10px;"><div layer-name="Logo" style="width: 24px; height: 24px; border-radius: 7px; background-image: linear-gradient(135deg, #7f70ff, #5b47ff);"></div>${t('Brand', `font-size: 16px; font-weight: 700; color: ${INK};`)}</div>
      <div layer-name="Links" style="display: flex; align-items: center; gap: 28px;">${t('Product', `font-size: 14px; color: ${MUTED};`)}${t('Pricing', `font-size: 14px; color: ${MUTED};`)}${t('Docs', `font-size: 14px; color: ${MUTED};`)}${t('Blog', `font-size: 14px; color: ${MUTED};`)}</div>
      <div layer-name="Button" style="display: flex; align-items: center; height: 36px; padding: 0 16px; border-radius: 8px; background-color: ${INK};">${t('Get started', 'font-size: 13px; font-weight: 600; color: #ffffff;')}</div>
    </div>`,
  },
  {
    id: 'hero',
    name: 'Hero',
    group: 'layout',
    w: 1200,
    h: 520,
    html: `<div layer-name="Hero" style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px; width: 1200px; height: 520px; padding: 64px; background-color: #fafafa;">
      <div layer-name="Badge" style="display: flex; align-items: center; height: 28px; padding: 0 12px; border-radius: 999px; background-color: #ffffff; border: 1px solid #e4e4e7;">${t('New: version 2.0', `font-size: 12px; font-weight: 500; color: ${MUTED};`)}</div>
      ${t('Design that ships as real code', `width: 760px; font-size: 64px; font-weight: 700; line-height: 68px; letter-spacing: -0.03em; text-align: center; color: ${INK};`, 'Headline')}
      ${t('A short line that says what the product does and who it is for.', `width: 560px; font-size: 18px; line-height: 28px; text-align: center; color: ${MUTED};`, 'Subhead')}
      <div layer-name="Actions" style="display: flex; gap: 12px;">
        <div layer-name="Primary" style="display: flex; align-items: center; height: 48px; padding: 0 24px; border-radius: 10px; background-color: ${INK};">${t('Start free', 'font-size: 15px; font-weight: 600; color: #ffffff;')}</div>
        <div layer-name="Secondary" style="display: flex; align-items: center; height: 48px; padding: 0 24px; border-radius: 10px; background-color: #ffffff; border: 1px solid #e4e4e7;">${t('See how it works', `font-size: 15px; font-weight: 600; color: ${INK};`)}</div>
      </div>
    </div>`,
  },
  {
    id: 'features',
    name: 'Feature row',
    group: 'layout',
    w: 1200,
    h: 300,
    html: `<div layer-name="Features" style="display: flex; gap: 24px; width: 1200px; padding: 48px; background-color: #ffffff;">
      ${['Fast', 'Private', 'Open'].map((title) => `<div layer-name="Feature" style="display: flex; flex-direction: column; gap: 12px; flex: 1; padding: 28px; border-radius: 16px; background-color: #fafafa; border: 1px solid #f0f0f2;"><div layer-name="Icon" style="width: 40px; height: 40px; border-radius: 10px; background-color: #eeebff;"></div>${t(title, `font-size: 18px; font-weight: 600; color: ${INK};`)}${t('One or two sentences about this feature and why it matters.', `font-size: 14px; line-height: 22px; color: ${MUTED};`)}</div>`).join('')}
    </div>`,
  },
  {
    id: 'cta',
    name: 'Call to action',
    group: 'layout',
    w: 1100,
    h: 260,
    html: `<div layer-name="CTA" style="display: flex; align-items: center; justify-content: space-between; width: 1100px; height: 260px; padding: 56px; border-radius: 24px; background-image: linear-gradient(135deg, #18181b 0%, #27272a 100%);">
      <div layer-name="Copy" style="display: flex; flex-direction: column; gap: 10px;">${t('Ready to start?', 'font-size: 36px; font-weight: 700; letter-spacing: -0.02em; color: #ffffff;')}${t('Set up in a minute. No card needed.', 'font-size: 16px; color: #a1a1aa;')}</div>
      <div layer-name="Button" style="display: flex; align-items: center; height: 48px; padding: 0 24px; border-radius: 10px; background-color: #ffffff;">${t('Get started', `font-size: 15px; font-weight: 600; color: ${INK};`)}</div>
    </div>`,
  },
  {
    id: 'footer',
    name: 'Footer',
    group: 'layout',
    w: 1200,
    h: 120,
    html: `<div layer-name="Footer" style="display: flex; align-items: center; justify-content: space-between; width: 1200px; height: 120px; padding: 0 48px; background-color: #ffffff; border-top: 1px solid #ececef;">
      ${t('© 2026 Brand', `font-size: 13px; color: ${MUTED};`)}
      <div layer-name="Links" style="display: flex; gap: 24px;">${t('Privacy', `font-size: 13px; color: ${MUTED};`)}${t('Terms', `font-size: 13px; color: ${MUTED};`)}${t('Contact', `font-size: 13px; color: ${MUTED};`)}</div>
    </div>`,
  },

  // Cards
  {
    id: 'card',
    name: 'Card',
    group: 'cards',
    w: 320,
    h: 180,
    html: `<div layer-name="Card" style="display: flex; flex-direction: column; gap: 8px; width: 320px; padding: 24px; border-radius: 16px; background-color: #ffffff; border: 1px solid #ececef; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 24px -8px rgba(0, 0, 0, 0.08);">
      ${t('Card title', `font-size: 18px; font-weight: 600; color: ${INK};`)}${t('Supporting text that explains the content of this card in a line or two.', `font-size: 14px; line-height: 22px; color: ${MUTED};`)}
    </div>`,
  },
  {
    id: 'image-card',
    name: 'Image card',
    group: 'cards',
    w: 320,
    h: 340,
    html: `<div layer-name="Image card" style="display: flex; flex-direction: column; width: 320px; overflow: hidden; border-radius: 16px; background-color: #ffffff; border: 1px solid #ececef;">
      <div layer-name="Image" style="height: 180px; background-image: linear-gradient(135deg, #c7d2fe 0%, #fbcfe8 100%);"></div>
      <div layer-name="Body" style="display: flex; flex-direction: column; gap: 6px; padding: 20px;">${t('Article', `font-size: 12px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: ${ACCENT};`)}${t('A clear title for this story', `font-size: 18px; font-weight: 600; color: ${INK};`)}${t('5 min read', `font-size: 13px; color: ${MUTED};`)}</div>
    </div>`,
  },
  {
    id: 'pricing',
    name: 'Pricing',
    group: 'cards',
    w: 300,
    h: 400,
    html: `<div layer-name="Pricing" style="display: flex; flex-direction: column; gap: 20px; width: 300px; padding: 28px; border-radius: 20px; background-color: #ffffff; border: 1px solid #ececef; box-shadow: 0 12px 32px -12px rgba(0, 0, 0, 0.12);">
      ${t('Pro', `font-size: 14px; font-weight: 600; color: ${ACCENT};`)}
      <div layer-name="Price" style="display: flex; align-items: flex-end; gap: 4px;">${t('€12', `font-size: 44px; font-weight: 700; letter-spacing: -0.03em; color: ${INK};`)}${t('/ month', `font-size: 14px; line-height: 40px; color: ${MUTED};`)}</div>
      <div layer-name="List" style="display: flex; flex-direction: column; gap: 10px;">${['Unlimited files', 'Cloud sync', 'Priority support'].map((x) => t(x, `font-size: 14px; color: ${INK};`)).join('')}</div>
      <div layer-name="Button" style="display: flex; align-items: center; justify-content: center; height: 44px; border-radius: 10px; background-color: ${ACCENT};">${t('Choose Pro', 'font-size: 14px; font-weight: 600; color: #ffffff;')}</div>
    </div>`,
  },
  {
    id: 'stat',
    name: 'Stat',
    group: 'cards',
    w: 240,
    h: 130,
    html: `<div layer-name="Stat" style="display: flex; flex-direction: column; gap: 6px; width: 240px; padding: 20px; border-radius: 14px; background-color: #ffffff; border: 1px solid #ececef;">
      ${t('Revenue', `font-size: 13px; color: ${MUTED};`)}${t('€48.2K', `font-size: 32px; font-weight: 700; letter-spacing: -0.02em; color: ${INK};`)}${t('+12.5% this month', 'font-size: 12px; font-weight: 500; color: #12805a;')}
    </div>`,
  },
  {
    id: 'profile',
    name: 'Profile',
    group: 'cards',
    w: 280,
    h: 220,
    html: `<div layer-name="Profile" style="display: flex; flex-direction: column; align-items: center; gap: 10px; width: 280px; padding: 28px; border-radius: 18px; background-color: #ffffff; border: 1px solid #ececef;">
      <div layer-name="Avatar" style="width: 64px; height: 64px; border-radius: 999px; background-image: linear-gradient(135deg, #a5b4fc, #f0abfc);"></div>
      ${t('Full name', `font-size: 17px; font-weight: 600; color: ${INK};`)}${t('Role at Company', `font-size: 13px; color: ${MUTED};`)}
    </div>`,
  },
  {
    id: 'glass-card',
    name: 'Glass card',
    group: 'cards',
    backdrop: 'radial-gradient(circle at 25% 30%, #f472b6 0, transparent 45%), radial-gradient(circle at 75% 70%, #60a5fa 0, transparent 50%), #6d5dfc',
    w: 320,
    h: 180,
    html: `<div layer-name="Glass card" style="display: flex; flex-direction: column; gap: 8px; width: 320px; padding: 24px; border-radius: 20px; background-color: rgba(255, 255, 255, 0.14); border: 1px solid rgba(255, 255, 255, 0.28); backdrop-filter: blur(20px) saturate(160%); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35), 0 12px 40px -12px rgba(0, 0, 0, 0.35);">
      ${t('Frosted glass', 'font-size: 18px; font-weight: 600; color: #ffffff;')}${t('Place it over an image or a gradient to see the blur.', 'font-size: 14px; line-height: 22px; color: rgba(255, 255, 255, 0.78);')}
    </div>`,
  },
  {
    id: 'dark-card',
    name: 'Dark card',
    group: 'cards',
    w: 320,
    h: 180,
    html: `<div layer-name="Dark card" style="display: flex; flex-direction: column; gap: 8px; width: 320px; padding: 24px; border-radius: 16px; background-color: #18181b; border: 1px solid #27272a; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);">
      ${t('Card title', 'font-size: 18px; font-weight: 600; color: #fafafa;')}${t('Supporting text that explains the content of this card in a line or two.', 'font-size: 14px; line-height: 22px; color: #a1a1aa;')}
    </div>`,
  },

  // Buttons
  button('btn-primary', 'Primary button', `border-radius: 10px; background-color: ${INK};`, 'Get started', 'color: #ffffff;'),
  button('btn-accent', 'Accent button', `border-radius: 10px; background-color: ${ACCENT}; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 1px 2px rgba(91, 71, 255, 0.4);`, 'Continue', 'color: #ffffff;'),
  button('btn-secondary', 'Secondary button', 'border-radius: 10px; background-color: #ffffff; border: 1px solid #e4e4e7; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);', 'Learn more', `color: ${INK};`),
  button('btn-ghost', 'Ghost button', 'border-radius: 10px; background-color: rgba(0, 0, 0, 0.04);', 'Cancel', `color: ${INK};`),
  button('btn-pill', 'Gradient pill', 'border-radius: 999px; background-image: linear-gradient(135deg, #7f70ff 0%, #c026d3 100%); box-shadow: 0 8px 24px -8px rgba(127, 112, 255, 0.6);', 'Try it now', 'color: #ffffff;'),
  button('btn-danger', 'Destructive', 'border-radius: 10px; background-color: #ef4444;', 'Delete', 'color: #ffffff;'),
  button('btn-outline', 'Outline', `border-radius: 10px; border: 1.5px solid ${INK};`, 'Outline', `color: ${INK};`),
  button('btn-link', 'Text link', 'padding: 0 4px;', 'Read more', `color: ${ACCENT}; text-decoration: underline;`),

  // Text styles
  text('display', 'Display', 640, 76, 'Display headline', `font-size: 72px; font-weight: 700; line-height: 76px; letter-spacing: -0.035em; color: ${INK};`),
  text('h1', 'Heading 1', 520, 56, 'Heading one', `font-size: 48px; font-weight: 700; line-height: 56px; letter-spacing: -0.025em; color: ${INK};`),
  text('h2', 'Heading 2', 420, 44, 'Heading two', `font-size: 36px; font-weight: 600; line-height: 44px; letter-spacing: -0.02em; color: ${INK};`),
  text('h3', 'Heading 3', 360, 32, 'Heading three', `font-size: 24px; font-weight: 600; line-height: 32px; letter-spacing: -0.01em; color: ${INK};`),
  text('body', 'Body', 420, 52, 'Body text reads well at 16 pixels with a line height of 26 for longer paragraphs.', `font-size: 16px; line-height: 26px; color: #3f3f46;`),
  text('small', 'Caption', 300, 20, 'Caption or helper text', `font-size: 13px; line-height: 20px; color: ${MUTED};`),
  text('overline', 'Overline', 240, 16, 'Section label', `font-size: 12px; font-weight: 600; line-height: 16px; letter-spacing: 0.12em; text-transform: uppercase; color: ${ACCENT};`),
  text('quote', 'Quote', 460, 72, '“A short quote that stands out from the rest of the page.”', `font-size: 24px; font-style: italic; line-height: 36px; color: ${INK}; border-left: 3px solid ${ACCENT}; padding-left: 20px;`),
  text(
    'gradient-text',
    'Gradient headline',
    560,
    64,
    'Gradient headline',
    'font-size: 56px; font-weight: 800; line-height: 64px; letter-spacing: -0.03em; color: #5b47ff; background-image: linear-gradient(90deg, #5b47ff 0%, #c026d3 50%, #f97316 100%); background-clip: text; -webkit-background-clip: text; -webkit-text-fill-color: transparent;',
  ),
  text('mono', 'Code', 320, 22, 'npm install markup', `font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 14px; line-height: 22px; color: ${INK}; background-color: #f4f4f5; padding: 4px 8px; border-radius: 6px;`),

  // Forms
  {
    id: 'input',
    name: 'Input',
    group: 'forms',
    w: 320,
    h: 70,
    html: `<div layer-name="Input" style="display: flex; flex-direction: column; gap: 6px; width: 320px;">
      ${t('Email', `font-size: 13px; font-weight: 500; color: ${INK};`)}
      <div layer-name="Field" style="display: flex; align-items: center; height: 42px; padding: 0 14px; border-radius: 10px; background-color: #ffffff; border: 1px solid #e4e4e7; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);">${t('you@example.com', 'font-size: 14px; color: #a1a1aa;')}</div>
    </div>`,
  },
  {
    id: 'search',
    name: 'Search',
    group: 'forms',
    w: 320,
    h: 42,
    html: `<div layer-name="Search" style="display: flex; align-items: center; gap: 10px; width: 320px; height: 42px; padding: 0 14px; border-radius: 999px; background-color: #f4f4f5;">
      <div layer-name="Icon" style="width: 14px; height: 14px; border-radius: 999px; border: 2px solid #a1a1aa;"></div>${t('Search', 'font-size: 14px; color: #a1a1aa;')}
    </div>`,
  },
  {
    id: 'toggle',
    name: 'Toggle',
    group: 'forms',
    w: 220,
    h: 28,
    html: `<div layer-name="Toggle row" style="display: flex; align-items: center; justify-content: space-between; width: 220px;">
      ${t('Notifications', `font-size: 14px; color: ${INK};`)}
      <div layer-name="Toggle" style="display: flex; align-items: center; justify-content: flex-end; width: 44px; height: 26px; padding: 3px; border-radius: 999px; background-color: ${ACCENT};"><div layer-name="Knob" style="width: 20px; height: 20px; border-radius: 999px; background-color: #ffffff; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);"></div></div>
    </div>`,
  },
  {
    id: 'checkbox',
    name: 'Checkbox',
    group: 'forms',
    w: 220,
    h: 22,
    html: `<div layer-name="Checkbox" style="display: flex; align-items: center; gap: 10px; width: 220px;">
      <div layer-name="Box" style="display: flex; align-items: center; justify-content: center; width: 18px; height: 18px; border-radius: 5px; background-color: ${ACCENT};"><div layer-name="Check" style="width: 8px; height: 4px; border-left: 2px solid #ffffff; border-bottom: 2px solid #ffffff; transform: rotate(-45deg) translate(1px, -1px);"></div></div>
      ${t('Remember me', `font-size: 14px; color: ${INK};`)}
    </div>`,
  },
  {
    id: 'sign-in',
    name: 'Sign in form',
    group: 'forms',
    w: 360,
    h: 360,
    html: `<div layer-name="Sign in" style="display: flex; flex-direction: column; gap: 16px; width: 360px; padding: 32px; border-radius: 20px; background-color: #ffffff; border: 1px solid #ececef; box-shadow: 0 16px 40px -16px rgba(0, 0, 0, 0.15);">
      ${t('Welcome back', `font-size: 24px; font-weight: 700; letter-spacing: -0.02em; color: ${INK};`)}
      ${t('Sign in to continue.', `font-size: 14px; color: ${MUTED};`)}
      <div layer-name="Email" style="display: flex; align-items: center; height: 42px; padding: 0 14px; border-radius: 10px; border: 1px solid #e4e4e7;">${t('Email', 'font-size: 14px; color: #a1a1aa;')}</div>
      <div layer-name="Password" style="display: flex; align-items: center; height: 42px; padding: 0 14px; border-radius: 10px; border: 1px solid #e4e4e7;">${t('Password', 'font-size: 14px; color: #a1a1aa;')}</div>
      <div layer-name="Button" style="display: flex; align-items: center; justify-content: center; height: 44px; border-radius: 10px; background-color: ${INK};">${t('Sign in', 'font-size: 14px; font-weight: 600; color: #ffffff;')}</div>
    </div>`,
  },

  // Elements
  {
    id: 'badge',
    name: 'Badge',
    group: 'elements',
    w: 90,
    h: 24,
    html: `<div layer-name="Badge" style="display: flex; align-items: center; width: fit-content; height: 24px; padding: 0 10px; border-radius: 999px; background-color: #eeebff;">${t('New', `font-size: 12px; font-weight: 600; color: ${ACCENT};`)}</div>`,
  },
  {
    id: 'status',
    name: 'Status',
    group: 'elements',
    w: 110,
    h: 26,
    html: `<div layer-name="Status" style="display: flex; align-items: center; gap: 6px; width: fit-content; height: 26px; padding: 0 10px; border-radius: 999px; background-color: #ecfdf5; border: 1px solid #a7f3d0;"><div layer-name="Dot" style="width: 6px; height: 6px; border-radius: 999px; background-color: #10b981;"></div>${t('Active', 'font-size: 12px; font-weight: 500; color: #047857;')}</div>`,
  },
  {
    id: 'avatar',
    name: 'Avatar',
    group: 'elements',
    w: 48,
    h: 48,
    html: `<div layer-name="Avatar" style="display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 999px; background-image: linear-gradient(135deg, #a5b4fc, #f0abfc);">${t('AB', 'font-size: 16px; font-weight: 600; color: #ffffff;')}</div>`,
  },
  {
    id: 'avatar-stack',
    name: 'Avatar stack',
    group: 'elements',
    w: 120,
    h: 40,
    html: `<div layer-name="Avatars" style="display: flex; width: fit-content;">${['#a5b4fc, #818cf8', '#f9a8d4, #f472b6', '#fcd34d, #fb923c', '#6ee7b7, #34d399']
      .map((g, i) => `<div layer-name="Avatar" style="width: 36px; height: 36px; border-radius: 999px; border: 2px solid #ffffff; background-image: linear-gradient(135deg, ${g});${i ? ' transform: translateX(-' + i * 10 + 'px);' : ''}"></div>`)
      .join('')}</div>`,
  },
  {
    id: 'progress',
    name: 'Progress',
    group: 'elements',
    w: 240,
    h: 8,
    html: `<div layer-name="Progress" style="display: flex; width: 240px; height: 8px; overflow: hidden; border-radius: 999px; background-color: #f4f4f5;"><div layer-name="Value" style="width: 62%; height: 8px; border-radius: 999px; background-image: linear-gradient(90deg, #7f70ff, #5b47ff);"></div></div>`,
  },
  {
    id: 'divider',
    name: 'Divider',
    group: 'elements',
    w: 320,
    h: 1,
    html: `<div layer-name="Divider" style="width: 320px; height: 1px; background-color: #e4e4e7;"></div>`,
  },
  {
    id: 'tooltip',
    name: 'Tooltip',
    group: 'elements',
    w: 140,
    h: 32,
    html: `<div layer-name="Tooltip" style="display: flex; align-items: center; width: fit-content; height: 32px; padding: 0 12px; border-radius: 8px; background-color: #18181b; box-shadow: 0 8px 24px -8px rgba(0, 0, 0, 0.4);">${t('Copied to clipboard', 'font-size: 12px; font-weight: 500; color: #fafafa;')}</div>`,
  },
  {
    id: 'tabs',
    name: 'Tabs',
    group: 'elements',
    w: 280,
    h: 40,
    html: `<div layer-name="Tabs" style="display: flex; gap: 4px; width: fit-content; padding: 4px; border-radius: 10px; background-color: #f4f4f5;">
      <div layer-name="Tab" style="display: flex; align-items: center; height: 32px; padding: 0 14px; border-radius: 7px; background-color: #ffffff; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);">${t('Overview', `font-size: 13px; font-weight: 600; color: ${INK};`)}</div>
      <div layer-name="Tab" style="display: flex; align-items: center; height: 32px; padding: 0 14px;">${t('Activity', `font-size: 13px; font-weight: 500; color: ${MUTED};`)}</div>
      <div layer-name="Tab" style="display: flex; align-items: center; height: 32px; padding: 0 14px;">${t('Settings', `font-size: 13px; font-weight: 500; color: ${MUTED};`)}</div>
    </div>`,
  },
  {
    id: 'alert',
    name: 'Alert',
    group: 'elements',
    w: 360,
    h: 72,
    html: `<div layer-name="Alert" style="display: flex; gap: 12px; width: 360px; padding: 14px 16px; border-radius: 12px; background-color: #fffbeb; border: 1px solid #fde68a;">
      <div layer-name="Icon" style="width: 18px; height: 18px; border-radius: 999px; background-color: #f59e0b;"></div>
      <div layer-name="Copy" style="display: flex; flex-direction: column; gap: 2px; flex: 1;">${t('Heads up', 'font-size: 14px; font-weight: 600; color: #78350f;')}${t('Your trial ends in 3 days.', 'font-size: 13px; color: #92400e;')}</div>
    </div>`,
  },
];

/** The template's layers, parsed once. */
const specCache = new Map<string, NodeSpec[]>();
export function templateSpecs(template: Template): NodeSpec[] {
  let specs = specCache.get(template.id);
  if (!specs) specCache.set(template.id, (specs = parseHtml(template.html).specs));
  return structuredClone(specs);
}

export interface InsertTarget {
  selection: string[];
  rootId: string;
  /** The middle of the view in canvas coordinates. */
  center: Point;
}

/**
 * Adds a template as one history entry and returns the new top-level layer ids. Frames from the Frames group
 * become artboards; anything else goes into the selected frame (or beside a selected layer), else onto the page
 * as its own artboard, centred in the view.
 */
export function insertTemplateNodes(doc: MarkupDoc, actor: Actor, template: Template, target: InsertTarget): string[] {
  const specs = templateSpecs(template);
  if (!specs.length) return [];
  const summary = `Inserted the ${template.name} template`;
  const picked = target.selection.map((id) => doc.getNode(id)).find((n) => n && n.type !== 'root');
  const container = picked ? (picked.type === 'frame' ? picked : picked.parentId ? doc.getNode(picked.parentId) : undefined) : undefined;
  if (!template.artboard && container && container.type !== 'root') return doc.insertNodes(actor, container.id, specs, undefined, summary);

  const at = { position: 'absolute', left: Math.round(target.center.x - template.w / 2), top: Math.round(target.center.y - template.h / 2) };
  const top: NodeSpec[] = specs.map((s, i) => {
    if (i > 0) return s;
    // A lone text layer gets a frame to sit in: the page holds artboards.
    if (s.type !== 'frame') return { type: 'frame', name: template.name, styles: { ...at, display: 'flex', padding: '24px', width: 'fit-content', height: 'fit-content', backgroundColor: '#ffffff' }, children: [s] };
    return { ...s, styles: { ...s.styles, ...at } };
  });
  return doc.insertNodes(actor, target.rootId, top.slice(0, 1), undefined, summary);
}
