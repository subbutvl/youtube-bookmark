import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { fetchArticlePage, openExternal } from '../lib/platform';
import { extractArticle, findRanges, type ReaderArticle } from '../lib/reader';
import { errorText } from '../state';

/** Articles already read into the reader view this session, by address. */
const cache = new Map<string, ReaderArticle | null>();

interface Props {
  url: string;
  /** The feed's own title and summary, shown while loading and when the page has no article. */
  title: string;
  summary: string;
  size: 'small' | 'medium' | 'large';
  highlights: string[];
  onHighlight: (passage: string) => void;
  /** The article's text, once read, for search. */
  onText: (text: string) => void;
  /** Switches the drawer to the live page. */
  onWebPage: () => void;
}

type HighlightRegistry = { set(name: string, h: unknown): void; delete(name: string): void };
const registry = (): HighlightRegistry | undefined => (globalThis.CSS as unknown as { highlights?: HighlightRegistry })?.highlights;
const HighlightCtor = (globalThis as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight;

/** The article's text alone, without the site's menus and ads, like a browser's reader mode. */
export function ReaderView({ url, title, summary, size, highlights, onHighlight, onText, onWebPage }: Props) {
  const [state, setState] = useState<{ url: string; article?: ReaderArticle | null; error?: string }>(() => ({ url, article: cache.get(url) }));
  const content = useRef<HTMLDivElement>(null);
  const [pick, setPick] = useState<{ text: string; x: number; y: number } | null>(null);

  useEffect(() => {
    if (cache.has(url)) {
      setState({ url, article: cache.get(url) });
      return;
    }
    let live = true;
    setState({ url });
    fetchArticlePage(url)
      .then((page) => {
        const article = extractArticle(page.html, page.finalUrl || url);
        cache.set(url, article);
        if (article?.text) onText(article.text);
        if (live) setState({ url, article });
      })
      .catch((e) => live && setState({ url, error: errorText(e) }));
    return () => {
      live = false;
    };
    // onText changes with every render of the list; the article is read once per address.
  }, [url]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = state.url === url ? state : { url };
  const article = current.article;

  // Paints saved highlights with the CSS Highlight API, which leaves the article's markup alone.
  useLayoutEffect(() => {
    const reg = registry();
    const root = content.current;
    if (!reg || !HighlightCtor || !root) return;
    reg.set('rss-highlight', new HighlightCtor(...findRanges(root, highlights)));
    return () => reg.delete('rss-highlight');
  }, [article, highlights]);

  const onClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a');
    if (!a) return;
    e.preventDefault();
    const href = a.href;
    if (/^https?:/i.test(href)) void openExternal(href);
  };

  const onMouseUp = () => {
    const sel = window.getSelection();
    const root = content.current;
    if (!sel || sel.isCollapsed || !root || !sel.rangeCount || !root.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      setPick(null);
      return;
    }
    const text = sel.toString().replace(/\s+/g, ' ').trim();
    if (text.length < 3) return setPick(null);
    const r = sel.getRangeAt(0).getBoundingClientRect();
    setPick({ text, x: r.left + r.width / 2, y: r.top });
  };

  if (article === undefined && !current.error) {
    return (
      <div className="reader-status">
        <span>Reading the article…</span>
      </div>
    );
  }
  if (!article) {
    return (
      <div className="reader-status">
        <h2>{title}</h2>
        {summary && <p>{summary}</p>}
        <span className="hint">{current.error ? `Couldn’t read the page: ${current.error}` : 'This page has no article text the reader view can show.'}</span>
        <button type="button" className="btn" onClick={onWebPage}>Show the web page</button>
      </div>
    );
  }
  return (
    <article className={`reader reader-${size}`} onClick={onClick} onMouseUp={onMouseUp}>
      <h1>{article.title || title}</h1>
      <div className="reader-byline hint">
        {[article.byline, article.siteName, `${article.minutes} min read`].filter(Boolean).join(' · ')}
      </div>
      <div className="reader-content" ref={content} dangerouslySetInnerHTML={{ __html: article.html }} />
      {pick && (
        <button
          type="button"
          className="btn btn-sm btn-primary highlight-pop"
          style={{ left: pick.x, top: pick.y }}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            onHighlight(pick.text);
            window.getSelection()?.removeAllRanges();
            setPick(null);
          }}
        >
          Highlight
        </button>
      )}
    </article>
  );
}
