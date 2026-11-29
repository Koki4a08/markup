/** Remove the vertical pin distance but keep the horizontal track for a whole-page snapshot. */
export function compactPinnedSpacers(doc: Document): () => void {
  const marked: Element[] = [];
  const marker = 'data-markup-track-' + Math.random().toString(36).slice(2);
  const sheet = new CSSStyleSheet();
  for (const spacer of doc.querySelectorAll('.pin-spacer')) {
    const panel = spacer.firstElementChild;
    if (!panel || spacer.children.length !== 1) continue;
    const track = Array.from(panel.children).find((child) => {
      const css = getComputedStyle(child);
      return css.display === 'flex' && css.flexDirection === 'row' &&
        child.children.length > 1 && child.scrollWidth > panel.clientWidth + 2;
    });
    if (!track) continue;
    for (const [el, role] of [[spacer, 'spacer'], [panel, 'panel'], [track, 'track']] as const) {
      el.setAttribute(marker, role);
      marked.push(el);
    }
  }
  if (!marked.length) return () => {};
  sheet.replaceSync(`
    [${marker}="spacer"] { height:auto!important; max-height:none!important; padding-bottom:0!important; }
    [${marker}="panel"] { position:relative!important; inset:auto!important; transform:none!important; overflow-x:auto!important; overflow-y:hidden!important; }
    [${marker}="track"] { transform:none!important; }
  `);
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
  return () => {
    doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter((s) => s !== sheet);
    for (const el of marked) el.removeAttribute(marker);
  };
}
