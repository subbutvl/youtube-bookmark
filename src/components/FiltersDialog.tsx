import { useState } from 'react';
import type { RssFilterPrefs, RssRule } from '../lib/rss-filters';
import type { RssFeed } from '../lib/rss-types';
import { isTauri } from '../lib/storage';
import { Dialog } from './Dialog';
import { IconClose } from './Icons';

interface Props {
  prefs: RssFilterPrefs;
  feeds: RssFeed[];
  onChange: (prefs: RssFilterPrefs) => void;
  onClose: () => void;
}

const KIND_TEXT = {
  mute: { title: 'Mute', hint: 'Articles with these words in the title or summary are hidden.', placeholder: 'Word or phrase to hide, e.g. sponsored' },
  priority: { title: 'Priority', hint: 'Articles with these words are flagged and listed under Priority.', placeholder: 'Word or phrase to watch for, e.g. Tauri' },
};

/** Mute and priority words, duplicate hiding and notifications for the RSS tab. */
export function FiltersDialog({ prefs, feeds, onChange, onClose }: Props) {
  const sorted = [...feeds].sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
  const feedTitle = (id: string) => feeds.find((f) => f.id === id)?.title ?? 'a feed you no longer follow';

  const section = (kind: RssRule['kind']) => <RuleList key={kind} kind={kind} prefs={prefs} feeds={sorted} feedTitle={feedTitle} onChange={onChange} />;

  return (
    <Dialog title="Filters" onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>Done</button>}>
      <div className="dialog-body" style={{ gap: 20 }}>
        {section('priority')}
        {section('mute')}
        <label className="check-row">
          <input type="checkbox" checked={prefs.hideDuplicates} onChange={(e) => onChange({ ...prefs, hideDuplicates: e.target.checked })} />
          Hide duplicate articles
          <span className="hint">The same link or title in more than one feed shows once.</span>
        </label>
        {isTauri() && (
          <label className="check-row">
            <input type="checkbox" checked={prefs.notify} onChange={(e) => onChange({ ...prefs, notify: e.target.checked })} />
            Notify me about new priority articles
            <span className="hint">While TubeMarks is open or in the tray.</span>
          </label>
        )}
      </div>
    </Dialog>
  );
}

function RuleList({ kind, prefs, feeds, feedTitle, onChange }: { kind: RssRule['kind']; prefs: RssFilterPrefs; feeds: RssFeed[]; feedTitle: (id: string) => string; onChange: (p: RssFilterPrefs) => void }) {
  const [text, setText] = useState('');
  const [feedId, setFeedId] = useState('');
  const rules = prefs.rules.filter((r) => r.kind === kind);
  const add = () => {
    const t = text.trim();
    if (!t) return;
    if (!prefs.rules.some((r) => r.kind === kind && r.feedId === feedId && r.text.toLowerCase() === t.toLowerCase())) {
      onChange({ ...prefs, rules: [...prefs.rules, { id: crypto.randomUUID(), kind, text: t, feedId }] });
    }
    setText('');
  };
  const k = KIND_TEXT[kind];
  return (
    <div className="field">
      <span>{k.title}</span>
      <span className="hint">{k.hint}</span>
      {rules.length > 0 && (
        <div className="rule-chips">
          {rules.map((r) => (
            <span key={r.id} className={`rule-chip rule-${kind}`}>
              {r.text}
              {r.feedId && <span className="hint"> in {feedTitle(r.feedId)}</span>}
              <button type="button" className="icon-btn sm" aria-label={`Remove ${r.text}`} title="Remove" onClick={() => onChange({ ...prefs, rules: prefs.rules.filter((x) => x.id !== r.id) })}><IconClose size={12} /></button>
            </span>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          className="input"
          style={{ flex: 1 }}
          placeholder={k.placeholder}
          aria-label={`${k.title} word`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <select className="select" aria-label="In which feeds" value={feedId} onChange={(e) => setFeedId(e.target.value)} style={{ maxWidth: 180 }}>
          <option value="">In all feeds</option>
          {feeds.map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}
        </select>
        <button type="button" className="btn" onClick={add} disabled={!text.trim()}>Add</button>
      </div>
    </div>
  );
}
