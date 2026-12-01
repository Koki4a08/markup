import { describe, expect, it } from 'vitest';
import { MarkupDoc, parseHtml, type Actor } from '@markup/doc';
import { insertTemplateNodes, TEMPLATES } from '../src/panels/templates/templates';
import { FRAME_GROUPS, presetApplied, TEXT_GROUPS } from '../src/panels/presetLibrary';
import { parseLinear, writeLinear } from '../src/panels/GradientField';
import { styleRun } from '../src/editor/textFormat';

const human: Actor = { id: 'u1', kind: 'human', name: 'KG' };

function setup() {
  const doc = new MarkupDoc({ name: 'Templates' });
  const page = doc.pages()[0]!;
  if (page.type !== 'page') throw new Error('unreachable');
  return { doc, rootId: page.rootId };
}

describe('templates', () => {
  it('every template parses to layers in the layout dialect, with nothing dropped', () => {
    for (const t of TEMPLATES) {
      const { specs, ignored } = parseHtml(t.html);
      expect(specs, t.id).toHaveLength(1);
      expect(ignored, t.id).toEqual([]);
    }
  });

  it('has unique ids', () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
  });

  it('a frame preset lands on the page as an artboard centred in the view, even with a frame selected', () => {
    const { doc, rootId } = setup();
    const [card] = doc.insertNodes(human, rootId, [{ type: 'frame', name: 'Card', styles: { position: 'absolute', left: 0, top: 0, width: 300, height: 200 } }]);
    const iphone = TEMPLATES.find((t) => t.id === 'iphone')!;
    const [id] = insertTemplateNodes(doc, human, iphone, { selection: [card!], rootId, center: { x: 1000, y: 500 } });
    const node = doc.requireNode(id!);
    expect(node.parentId).toBe(rootId);
    expect(node.styles).toMatchObject({ position: 'absolute', left: Math.round(1000 - 393 / 2), top: Math.round(500 - 852 / 2), width: '393px', height: '852px' });
  });

  it('a component goes into the selected frame, and a lone text gets a frame of its own on the page', () => {
    const { doc, rootId } = setup();
    const [card] = doc.insertNodes(human, rootId, [{ type: 'frame', name: 'Card', styles: { position: 'absolute', left: 0, top: 0, width: 300, height: 200 } }]);
    const button = TEMPLATES.find((t) => t.id === 'btn-primary')!;
    const [inside] = insertTemplateNodes(doc, human, button, { selection: [card!], rootId, center: { x: 0, y: 0 } });
    expect(doc.requireNode(inside!).parentId).toBe(card);

    const h1 = TEMPLATES.find((t) => t.id === 'h1')!;
    const [wrapper] = insertTemplateNodes(doc, human, h1, { selection: [], rootId, center: { x: 0, y: 0 } });
    const frame = doc.requireNode(wrapper!);
    expect(frame.parentId).toBe(rootId);
    expect(frame.type).toBe('frame');
    expect(doc.requireNode(frame.children[0]!).type).toBe('text');
  });
});

describe('style presets', () => {
  it('every group has presets with unique ids', () => {
    for (const g of [...FRAME_GROUPS, ...TEXT_GROUPS]) {
      expect(g.presets.length, g.id).toBeGreaterThan(3);
      expect(new Set(g.presets.map((p) => p.id)).size, g.id).toBe(g.presets.length);
    }
  });

  it('knows which preset a layer shows', () => {
    const shadows = FRAME_GROUPS.find((g) => g.id === 'shadow')!.presets;
    const none = shadows.find((p) => p.id === 'none')!;
    const hard = shadows.find((p) => p.id === 'hard')!;
    expect(presetApplied({}, none)).toBe(true);
    expect(presetApplied({ boxShadow: '6px 6px 0 #0a0a0b' }, hard)).toBe(true);
    expect(presetApplied({ boxShadow: '6px 6px 0 #0a0a0b' }, none)).toBe(false);
  });
});

describe('gradient field', () => {
  it('reads two-stop linear gradients and writes them back', () => {
    expect(parseLinear('linear-gradient(135deg, #8b7dff 0%, #5b47ff 100%)')).toEqual({ angle: 135, from: '#8b7dff', to: '#5b47ff' });
    expect(parseLinear('linear-gradient(to right, rgb(0, 0, 0), white)')).toEqual({ angle: 90, from: 'rgb(0, 0, 0)', to: 'white' });
    expect(parseLinear('linear-gradient(red, white, blue)')).toBeNull();
    expect(parseLinear('radial-gradient(red, blue)')).toBeNull();
    expect(writeLinear({ angle: 45, from: 'red', to: 'blue' })).toBe('linear-gradient(45deg, red 0%, blue 100%)');
  });
});

describe('text fragment colour', () => {
  const editable = (html: string) => {
    const el = document.createElement('p');
    el.innerHTML = html;
    document.body.append(el);
    return el;
  };
  const select = (el: HTMLElement, text: string) => {
    const node = el.firstChild!;
    const start = node.textContent!.indexOf(text);
    const r = document.createRange();
    r.setStart(node, start);
    r.setEnd(node, start + text.length);
    return r;
  };

  it('wraps only the selected words in a coloured span', () => {
    const el = editable('Hello brave world');
    styleRun(el, select(el, 'brave'), 'color', 'rgb(255, 0, 0)');
    expect(el.innerHTML).toBe('Hello <span style="color: rgb(255, 0, 0);">brave</span> world');
  });

  it('recolours the same run in place instead of nesting spans', () => {
    const el = editable('Hello brave world');
    const run = styleRun(el, select(el, 'brave'), 'color', 'red');
    styleRun(el, run, 'color', 'blue');
    expect(el.innerHTML).toBe('Hello <span style="color: blue;">brave</span> world');
  });

  it('clearing the colour unwraps the run', () => {
    const el = editable('Hello brave world');
    const run = styleRun(el, select(el, 'brave'), 'color', 'red');
    styleRun(el, run, 'color', null);
    expect(el.innerHTML).toBe('Hello brave world');
  });

  it('a collapsed caret colours the whole text', () => {
    const el = editable('All of it');
    const caret = document.createRange();
    caret.setStart(el.firstChild!, 2);
    styleRun(el, caret, 'color', 'green');
    expect(el.innerHTML).toBe('<span style="color: green;">All of it</span>');
  });
});
