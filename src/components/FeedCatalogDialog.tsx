import { useState } from 'react';
import { FEED_CATALOG, type CatalogFeed } from '../lib/feed-catalog';
import { googleNewsFeed, redditFeed } from '../lib/rss-filters';
import { isTauri } from '../lib/storage';
import { errorText, useRss, useRssStore, useToast } from '../state';
import { Dialog } from './Dialog';

/** Well-known feeds by category; following one files it under that category. */
export function FeedCatalogDialog({ onClose, onFollowed }: { onClose: () => void; onFollowed: (category: string) => void }) {
  const store = useRssStore();
  useRss(); // re-render as feeds are followed
  const toast = useToast();
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState<Map<string, string>>(new Map());

  const followAll = async (category: string, feeds: CatalogFeed[]) => {
    const todo = feeds.filter((f) => !store.isFollowing(f.url) && !busy.has(f.url));
    if (!todo.length) return;
    onFollowed(category);
    setBusy((b) => new Set([...b, ...todo.map((f) => f.url)]));
    let ok = 0;
    await Promise.all(
      todo.map(async (f) => {
        try {
          await store.follow(f.url, category);
          ok++;
        } catch (e) {
          setFailed((m) => new Map(m).set(f.url, errorText(e)));
        } finally {
          setBusy((b) => {
            const next = new Set(b);
            next.delete(f.url);
            return next;
          });
        }
      }),
    );
    toast({ text: `Following ${ok} feed${ok === 1 ? '' : 's'} in ${category}${ok < todo.length ? `; ${todo.length - ok} couldn’t be read` : ''}.` });
  };

  const [news, setNews] = useState('');
  const [sub, setSub] = useState('');
  const [topicBusy, setTopicBusy] = useState('');
  const followTopic = async (kind: 'news' | 'reddit') => {
    const url = kind === 'news' ? (news.trim() ? googleNewsFeed(news) : null) : redditFeed(sub.replace(/^\/?r\//i, ''));
    if (!url) return toast({ text: kind === 'news' ? 'Type a topic to search the news for.' : 'Type a subreddit name, like r/selfhosted.' });
    const category = kind === 'news' ? 'Google News' : 'Reddit';
    setTopicBusy(kind);
    try {
      const { feed, existed } = await store.follow(url, category);
      onFollowed(category);
      toast({ text: existed ? `You already follow ${feed.title}.` : `Following ${feed.title} in ${category}.` });
      if (kind === 'news') setNews('');
      else setSub('');
    } catch (e) {
      toast({ text: errorText(e) });
    } finally {
      setTopicBusy('');
    }
  };

  return (
    <Dialog title="Discover feeds" onClose={onClose} variant="wide" footer={<button type="button" className="btn" onClick={onClose}>Done</button>}>
      <div className="dialog-body" style={{ gap: 18 }}>
        {!isTauri() && <span className="hint">Feeds are read in the desktop app only.</span>}
        <section className="catalog-cat">
          <div className="catalog-head">
            <h3>Follow a topic</h3>
          </div>
          <span className="hint">Any news search or subreddit becomes a feed. YouTube channel and playlist links work in the box at the top too.</span>
          <div className="topic-row">
            <input className="input" placeholder="News about… e.g. Tauri, ISRO, Kerala rains" aria-label="Google News search" value={news} onChange={(e) => setNews(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void followTopic('news')} />
            <button type="button" className="btn" disabled={!isTauri() || topicBusy === 'news'} onClick={() => void followTopic('news')}>{topicBusy === 'news' ? 'Adding…' : 'Follow Google News search'}</button>
          </div>
          <div className="topic-row">
            <input className="input" placeholder="Subreddit, e.g. r/selfhosted" aria-label="Subreddit" value={sub} onChange={(e) => setSub(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void followTopic('reddit')} />
            <button type="button" className="btn" disabled={!isTauri() || topicBusy === 'reddit'} onClick={() => void followTopic('reddit')}>{topicBusy === 'reddit' ? 'Adding…' : 'Follow subreddit'}</button>
          </div>
        </section>
        {FEED_CATALOG.map(({ category, feeds }) => {
          const left = feeds.filter((f) => !store.isFollowing(f.url)).length;
          return (
            <section key={category} className="catalog-cat">
              <div className="catalog-head">
                <h3>{category}</h3>
                <button type="button" className="btn btn-sm" disabled={!left || !isTauri()} onClick={() => void followAll(category, feeds)}>
                  {left ? `Follow all ${left}` : 'Following all'}
                </button>
              </div>
              <div className="catalog-list">
                {feeds.map((f) => {
                  const following = store.isFollowing(f.url);
                  const error = failed.get(f.url);
                  return (
                    <div key={f.url} className="catalog-item">
                      <span className="grow">
                        <b>{f.title}</b>
                        <span className={error ? 'error' : 'hint'} style={{ display: 'block' }} title={error}>{error ? `Couldn’t read it: ${error}` : f.url.replace(/^https?:\/\/(www\.)?/, '')}</span>
                      </span>
                      <button type="button" className="btn btn-sm" disabled={following || busy.has(f.url) || !isTauri()} onClick={() => void followAll(category, [f])}>
                        {following ? 'Following' : busy.has(f.url) ? 'Adding…' : 'Follow'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </Dialog>
  );
}
