import { Readability } from '@mozilla/readability';
import DOMPurify from 'dompurify';

export interface ReaderArticle {
  title: string;
  byline: string;
  siteName: string;
  /** Cleaned article HTML: no scripts, styles, frames or forms; links and images made absolute. */
  html: string;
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
  const words = (parsed.textContent ?? '').trim().split(/\s+/).length;
  return {
    title: parsed.title?.trim() ?? '',
    byline: parsed.byline?.trim() ?? '',
    siteName: parsed.siteName?.trim() ?? '',
    html,
    minutes: Math.max(1, Math.round(words / 230)),
  };
}
