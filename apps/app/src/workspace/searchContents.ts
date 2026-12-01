import { MarkupDoc } from '@markup/doc';
import { applyUpdate, Doc } from 'yjs';
import { readStoredState } from './persistence';
import type { Workspace } from './Workspace';

export interface ContentMatch {
  kind: 'Page' | 'Layer';
  name: string;
  pageId: string;
  nodeId?: string;
}

export async function searchContents(workspace: Workspace, fileId: string, query: string): Promise<ContentMatch[]> {
  const opened = workspace.doc(fileId);
  if (opened) return matches(opened, query);
  const state = await readStoredState(fileId);
  if (!state) return [];
  const ydoc = new Doc();
  try {
    applyUpdate(ydoc, state);
    return matches(new MarkupDoc({ ydoc }), query);
  } finally {
    ydoc.destroy();
  }
}

function matches(doc: MarkupDoc, query: string): ContentMatch[] {
  const found: ContentMatch[] = [];
  for (const page of doc.pages()) {
    if (page.type !== 'page') continue;
    if (page.name.toLowerCase().includes(query)) found.push({ kind: 'Page', name: page.name, pageId: page.id });
    const pending = [...(doc.getNode(page.rootId)?.children ?? [])].reverse();
    while (pending.length && found.length < 20) {
      const node = doc.getNode(pending.pop()!);
      if (!node) continue;
      if (node.name.toLowerCase().includes(query)) found.push({ kind: 'Layer', name: node.name, pageId: page.id, nodeId: node.id });
      for (let i = node.children.length - 1; i >= 0; i--) pending.push(node.children[i]!);
    }
    if (found.length >= 20) break;
  }
  return found;
}
