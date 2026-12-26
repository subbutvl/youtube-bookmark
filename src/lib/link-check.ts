/**
 * "Check for dead links": asks each saved link (or YouTube, for bookmarks) whether it is still there,
 * and remembers the problems it found so they show again the next time the dialog opens.
 */

export type CheckState = 'dead' | 'removed' | 'private' | 'unreachable';

export interface CheckProblem {
  id: string;
  state: CheckState;
  /** Shown under the title, e.g. "The page is gone (404)". */
  reason: string;
  /** Where the link now leads, when that differs. */
  finalUrl?: string;
}

export interface CheckRecord {
  /** When the last full check finished. */
  checkedAt: string | null;
  /** How many items that check looked at. */
  checked: number;
  problems: CheckProblem[];
  /** Items the person chose to keep; they are skipped by later checks until cleared. */
  kept: string[];
}

/** The answer of the app's check_link command. */
export interface HttpAnswer {
  status: number | null;
  finalUrl: string;
  failure: 'dns' | 'connect' | 'timeout' | 'tls' | 'other' | null;
  error: string | null;
}

export const STATE_LABEL: Record<CheckState, string> = {
  dead: 'Gone',
  removed: 'Gone from YouTube',
  private: 'Private',
  unreachable: 'Didn’t answer',
};

/**
 * Sorts an answer into dead (the page or the whole site is gone), unreachable (worth trying again later)
 * or null when the link works. Sites that block apps (401, 403, 429) still exist, so they count as working.
 */
export function classifyAnswer(a: HttpAnswer): Omit<CheckProblem, 'id'> | null {
  if (a.status != null) {
    const s = a.status;
    if (s < 400 || s === 401 || s === 403 || s === 429 || s === 451) return null;
    if (s === 404 || s === 410) return { state: 'dead', reason: s === 410 ? 'The page was removed (410)' : 'The page is gone (404)', finalUrl: a.finalUrl };
    if (s >= 500) return { state: 'unreachable', reason: `The site had an error (${s})`, finalUrl: a.finalUrl };
    return { state: 'unreachable', reason: `The site answered ${s}`, finalUrl: a.finalUrl };
  }
  switch (a.failure) {
    case 'dns':
      return { state: 'dead', reason: 'The website no longer exists' };
    case 'timeout':
      return { state: 'unreachable', reason: 'The site took too long to answer' };
    case 'tls':
      return { state: 'unreachable', reason: 'The site’s security certificate is broken' };
    case 'connect':
      return { state: 'unreachable', reason: 'Couldn’t connect to the site' };
    default:
      return { state: 'unreachable', reason: a.error ? `Couldn’t load it: ${a.error.slice(0, 120)}` : 'Couldn’t load it' };
  }
}

/** Runs `work` over the items, a few at a time, until done or stopped. */
export async function pool<T>(items: T[], limit: number, work: (item: T) => Promise<void>, signal?: AbortSignal): Promise<void> {
  let next = 0;
  const runner = async () => {
    while (next < items.length && !signal?.aborted) {
      const item = items[next++];
      await work(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runner));
}

export interface Checkable {
  id: string;
  url: string;
}

export type Progress = (done: number, total: number) => void;

/** Checks web links through the desktop app, six at a time. */
export async function checkWebLinks(
  items: Checkable[],
  ask: (url: string) => Promise<HttpAnswer>,
  onProgress: Progress,
  signal?: AbortSignal,
): Promise<{ problems: CheckProblem[]; checked: number }> {
  const problems: CheckProblem[] = [];
  let done = 0;
  await pool(items, 6, async (it) => {
    let answer: HttpAnswer;
    try {
      answer = await ask(it.url);
    } catch (e) {
      answer = { status: null, finalUrl: it.url, failure: 'other', error: e instanceof Error ? e.message : String(e) };
    }
    const p = classifyAnswer(answer);
    if (p) problems.push({ id: it.id, ...p });
    onProgress(++done, items.length);
  }, signal);
  return { problems, checked: done };
}

/** The app's check_link command. */
export async function askDesktop(url: string): Promise<HttpAnswer> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<HttpAnswer>('check_link', { url });
}

const EMPTY: CheckRecord = { checkedAt: null, checked: 0, problems: [], kept: [] };

/** Saved per tab in localStorage, so it travels with the preferences snapshot in backups. */
export function loadRecord(key: string): CheckRecord {
  try {
    const raw = localStorage.getItem(`tubemarks.link-check.${key}`);
    if (!raw) return EMPTY;
    const r = JSON.parse(raw) as Partial<CheckRecord>;
    return { checkedAt: r.checkedAt ?? null, checked: r.checked ?? 0, problems: Array.isArray(r.problems) ? r.problems : [], kept: Array.isArray(r.kept) ? r.kept : [] };
  } catch {
    return EMPTY;
  }
}

export function saveRecord(key: string, r: CheckRecord) {
  try {
    localStorage.setItem(`tubemarks.link-check.${key}`, JSON.stringify(r));
  } catch {
    // A full localStorage only loses the remembered results.
  }
}

/**
 * Merges a finished check into the record. A full check replaces the old problems; a check of only
 * some items (say, Check again on the problems) replaces the problems of those items.
 */
export function mergeCheck(r: CheckRecord, checkedIds: string[], found: CheckProblem[], full: boolean, at = new Date().toISOString()): CheckRecord {
  const ids = new Set(checkedIds);
  const kept = r.problems.filter((p) => !ids.has(p.id));
  return {
    ...r,
    checkedAt: full ? at : r.checkedAt,
    checked: full ? checkedIds.length : r.checked,
    problems: [...kept, ...found],
  };
}

/** Drops problems of items that were deleted since. */
export function liveProblems(r: CheckRecord, exists: (id: string) => boolean): CheckProblem[] {
  return r.problems.filter((p) => exists(p.id) && !r.kept.includes(p.id));
}
