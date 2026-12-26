import { Readability } from '@mozilla/readability';
import DOMPurify from 'dompurify';

export interface ReaderArticle {
  title: string;
  byline: string;
  siteName: string;
  /** Cleaned article HTML: no scripts, styles, frames or forms; links and images made absolute. */
  html: string;
  /** The article as plain text, for search. */
  text: string;
  /** Rough reading time in minutes. */
  minutes: number;
}

/**
 * Pulls the article out of a page, the way a browser's reader mode does. Returns null when the
 * page doesn't look like an article (a home page, an app, a paywall stub).
 */
export function extractArticle(pageHtml: string, pageUrl: string): ReaderArticle | null {
  if (!pageHtml.trim()) return null;
  const doc = new DOMParser().parseFromString(pageHtml, 'text/html');
  // Relative links and images resolve against the article's own address.
  const base = doc.createElement('base');
  base.href = pageUrl;
  doc.head.prepend(base);
  // Lazy-loaded images keep the real address in a data attribute.
  for (const img of doc.querySelectorAll('img')) {
    const real = img.getAttribute('data-src') || img.getAttribute('data-lazy-src') || img.getAttribute('data-original');
    if (real && (!img.getAttribute('src') || img.getAttribute('src')!.startsWith('data:'))) img.setAttribute('src', real);
  }
  const parsed = new Readability(doc, { charThreshold: 300 }).parse();
  if (!parsed?.content || (parsed.textContent ?? '').trim().length < 200) return null;
  const clean = DOMPurify.sanitize(parsed.content, {
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'iframe', 'object', 'embed', 'textarea', 'select'],
    FORBID_ATTR: ['style', 'class', 'id', 'width', 'height'],
    RETURN_DOM_FRAGMENT: true,
  }) as DocumentFragment;
  // Images load like the article list's thumbnails: lazily, without telling the site where from.
  for (const img of clean.querySelectorAll('img')) {
    img.setAttribute('loading', 'lazy');
    img.setAttribute('referrerpolicy', 'no-referrer');
  }
  const box = doc.createElement('div');
  box.append(clean);
  const html = box.innerHTML;
  const text = (parsed.textContent ?? '').replace(/\s+/g, ' ').trim();
  const words = text.split(' ').length;
  return {
    title: parsed.title?.trim() ?? '',
    byline: parsed.byline?.trim() ?? '',
    siteName: parsed.siteName?.trim() ?? '',
    html,
    text,
    minutes: Math.max(1, Math.round(words / 230)),
  };
}

/** Text nodes under `root`, with where each starts in the root's text. */
function textNodes(root: HTMLElement): { node: Text; start: number }[] {
  const out: { node: Text; start: number }[] = [];
  const walk = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let at = 0;
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    out.push({ node: n as Text, start: at });
    at += (n as Text).data.length;
  }
  return out;
}

/**
 * Ranges for each passage. Matching ignores differences in spacing, since a saved passage has
 * its spaces tidied.
 */
export function findRanges(root: HTMLElement, passages: string[]): Range[] {
  const nodes = textNodes(root);
  const full = nodes.map((n) => n.node.data).join('');
  // Collapse whitespace in the text, remembering where each kept character came from.
  let flat = '';
  const map: number[] = [];
  for (let i = 0; i < full.length; i++) {
    const ws = /\s/.test(full[i]);
    if (ws && (flat.endsWith(' ') || !flat)) continue;
    flat += ws ? ' ' : full[i];
    map.push(i);
  }
  const lower = flat.toLowerCase();
  const locate = (offset: number) => {
    let lo = 0;
    while (lo + 1 < nodes.length && nodes[lo + 1].start <= offset) lo++;
    return { node: nodes[lo].node, offset: offset - nodes[lo].start };
  };
  const ranges: Range[] = [];
  for (const p of passages) {
    const at = lower.indexOf(p.toLowerCase());
    if (at < 0 || !p) continue;
    const a = locate(map[at]);
    const b = locate(map[at + p.length - 1] + 1);
    const r = root.ownerDocument.createRange();
    r.setStart(a.node, a.offset);
    r.setEnd(b.node, Math.min(b.offset, b.node.data.length));
    ranges.push(r);
  }
  return ranges;
}
