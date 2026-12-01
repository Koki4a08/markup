/**
 * Formatting a part of a text layer while it is being edited: the selected run gets its own inline style
 * (`<span style="color: …">`), the way a design tool colours a few words inside a text box. Everything here works
 * on the live contentEditable element; the edit commits its HTML when it ends, so a whole edit stays one history
 * entry.
 */

/** The range, when it sits inside el (the editing text layer). */
export function rangeInside(el: HTMLElement, range: Range | null | undefined): Range | null {
  if (!range) return null;
  return el.contains(range.startContainer) && el.contains(range.endContainer) ? range : null;
}

/** The range, or all of el's contents when nothing is selected (a caret alone formats the whole text). */
function targetRange(el: HTMLElement, range: Range | null): Range {
  if (range && !range.collapsed) return range;
  const all = document.createRange();
  all.selectNodeContents(el);
  return all;
}

/** The span whose whole contents are exactly the range, if any (a run formatted a moment ago, or before). */
function wholeSpan(el: HTMLElement, range: Range): HTMLElement | null {
  const text = range.toString();
  if (!text) return null;
  let node: Node | null = range.commonAncestorContainer;
  if (node.nodeType !== Node.ELEMENT_NODE) node = node.parentNode;
  for (let cur = node as HTMLElement | null; cur && cur !== el; cur = cur.parentElement) {
    if (cur.tagName === 'SPAN' && cur.textContent === text) return cur;
  }
  return null;
}

/** Removes prop from every element of a fragment, and style attributes left empty. */
function clearProp(root: ParentNode, prop: string): void {
  for (const node of root.querySelectorAll<HTMLElement>('[style]')) {
    node.style.removeProperty(prop);
    if (prop === 'color') node.style.removeProperty('-webkit-text-fill-color');
    if (!node.getAttribute('style')?.trim()) node.removeAttribute('style');
  }
}

/** Plain spans with no attributes left wrap nothing worth keeping: their contents take their place. */
function unwrapBareSpans(root: ParentNode): void {
  for (const span of root.querySelectorAll('span')) {
    if (span.attributes.length === 0) span.replaceWith(...span.childNodes);
  }
}

/**
 * Sets one CSS property on the selected run (all of el when the selection is collapsed). A run that is
 * already one span is restyled in place, so a colour being dragged in the picker does not nest spans. Returns
 * the range now covering the run, to select and to keep for the next change.
 */
export function styleRun(el: HTMLElement, selected: Range | null, prop: string, value: string | null): Range {
  const range = targetRange(el, selected);
  const fixFill = prop === 'color' && value !== null && needsFill(el);
  const existing = wholeSpan(el, range);
  if (existing) {
    clearProp(existing, prop);
    if (value === null) existing.style.removeProperty(prop);
    else existing.style.setProperty(prop, value);
    if (prop === 'color') {
      if (fixFill) existing.style.setProperty('-webkit-text-fill-color', 'currentcolor');
      else existing.style.removeProperty('-webkit-text-fill-color');
    }
    if (!existing.getAttribute('style')?.trim()) existing.removeAttribute('style');
    const out = document.createRange();
    out.selectNodeContents(existing);
    if (existing.attributes.length === 0) {
      const first = existing.firstChild;
      const last = existing.lastChild;
      existing.replaceWith(...existing.childNodes);
      if (first && last) {
        out.setStartBefore(first);
        out.setEndAfter(last);
      }
    }
    return out;
  }
  const fragment = range.extractContents();
  clearProp(fragment, prop);
  unwrapBareSpans(fragment);
  const out = document.createRange();
  if (value === null) {
    const first = fragment.firstChild;
    const last = fragment.lastChild;
    range.insertNode(fragment);
    if (first && last) {
      out.setStartBefore(first);
      out.setEndAfter(last);
    }
    return out;
  }
  const span = document.createElement('span');
  span.style.setProperty(prop, value);
  if (fixFill) span.style.setProperty('-webkit-text-fill-color', 'currentcolor');
  span.append(fragment);
  range.insertNode(span);
  // extractContents can leave empty element shells at the cut edges.
  for (const empty of el.querySelectorAll('span:empty, b:empty, i:empty, u:empty, s:empty, strong:empty, em:empty')) empty.remove();
  out.selectNodeContents(span);
  return out;
}

/**
 * A layer whose text fill is a fixed colour (exact snapshots carry -webkit-text-fill-color) would paint over the
 * run's colour; the run then fills with its own colour. Gradient text (a transparent fill) counts too: the user
 * asked for a solid colour on those words.
 */
function needsFill(el: HTMLElement): boolean {
  const cs = getComputedStyle(el);
  const fill = cs.getPropertyValue('-webkit-text-fill-color');
  return !!fill && fill !== cs.color;
}

/** The colour the run at the start of the range shows, as the browser computes it. */
export function runColor(el: HTMLElement, range: Range | null): string {
  const node = range ? range.startContainer : el;
  const at = (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement) as Element | null;
  return getComputedStyle(at && el.contains(at) ? at : el).color;
}

export type Mark = 'bold' | 'italic' | 'underline' | 'strikeThrough';

/** Toggles a mark on the selection with inline CSS spans (the text keeps only tags its sanitizer allows). */
export function toggleMark(mark: Mark): void {
  document.execCommand('styleWithCSS', false, 'true');
  document.execCommand(mark);
}

export function markState(mark: Mark): boolean {
  try {
    return document.queryCommandState(mark);
  } catch {
    return false;
  }
}

/** Drops colour, highlight and marks from the run, back to the layer's own text style. */
export function clearRun(el: HTMLElement, selected: Range | null): Range {
  let range = styleRun(el, selected, 'color', null);
  range = styleRun(el, range, 'background-color', null);
  const sel = document.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
  document.execCommand('removeFormat');
  return sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : range;
}
