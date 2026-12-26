import { useEffect, useState } from 'react';
import { fetchArticlePage, openExternal } from '../lib/platform';
import { extractArticle, type ReaderArticle } from '../lib/reader';
import { errorText } from '../state';

/** Articles already read into the reader view this session, by address. */
const cache = new Map<string, ReaderArticle | null>();

interface Props {
  url: string;
  /** The feed's own title and summary, shown while loading and when the page has no article. */
  title: string;
  summary: string;
  size: 'small' | 'medium' | 'large';
  /** Switches the drawer to the live page. */
  onWebPage: () => void;
}

/** The article's text alone, without the site's menus and ads, like a browser's reader mode. */
export function ReaderView({ url, title, summary, size, onWebPage }: Props) {
  const [state, setState] = useState<{ url: string; article?: ReaderArticle | null; error?: string }>(() => ({ url, article: cache.get(url) }));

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
        if (live) setState({ url, article });
      })
      .catch((e) => live && setState({ url, error: errorText(e) }));
    return () => {
      live = false;
    };
  }, [url]);

  const current = state.url === url ? state : { url };
  const onClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a');
    if (!a) return;
    e.preventDefault();
    const href = a.href;
    if (/^https?:/i.test(href)) void openExternal(href);
  };

  if (current.article === undefined && !current.error) {
    return (
      <div className="reader-status">
        <span>Reading the article…</span>
      </div>
    );
  }
  if (!current.article) {
    return (
      <div className="reader-status">
        <h2>{title}</h2>
        {summary && <p>{summary}</p>}
        <span className="hint">{current.error ? `Couldn’t read the page: ${current.error}` : 'This page has no article text the reader view can show.'}</span>
        <button type="button" className="btn" onClick={onWebPage}>Show the web page</button>
      </div>
    );
  }
  const a = current.article;
  return (
    <article className={`reader reader-${size}`} onClick={onClick}>
      <h1>{a.title || title}</h1>
      <div className="reader-byline hint">
        {[a.byline, a.siteName, `${a.minutes} min read`].filter(Boolean).join(' · ')}
      </div>
      <div className="reader-content" dangerouslySetInnerHTML={{ __html: a.html }} />
    </article>
  );
}
