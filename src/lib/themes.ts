/**
 * Color themes: calm, flat palettes (no gradients or textures), each with a light and a dark version.
 * Light, Dark or System in Settings still picks the version; the theme picks the colors.
 */

export type ColorTheme = 'default' | 'paper' | 'slate' | 'sage' | 'graphite' | 'dusk';
export const COLOR_THEME_PREF = 'color-theme';

type Vars = {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  borderStrong: string;
  text: string;
  muted: string;
  accent: string;
  accentHover: string;
  onAccent: string;
  focus: string;
};

export interface ThemeDef {
  id: ColorTheme;
  label: string;
  hint: string;
  /** Left out for the default theme, whose colors live in styles.css. */
  light?: Vars;
  dark?: Vars;
  /** Shown on the swatch when the theme has no light/dark values of its own. */
  swatch: { light: [string, string, string]; dark: [string, string, string] };
}

const swatchOf = (v: Vars): [string, string, string] => [v.bg, v.surface, v.accent];

const paper = {
  light: { bg: '#f4f0e8', surface: '#fbf9f4', surface2: '#ebe5d8', border: '#e0d8c8', borderStrong: '#cbc0ab', text: '#2a251f', muted: '#675d4f', accent: '#8a5a2b', accentHover: '#744a22', onAccent: '#ffffff', focus: '#2f6a9a' },
  dark: { bg: '#1b1916', surface: '#23201c', surface2: '#2d2924', border: '#38332c', borderStrong: '#4a443a', text: '#e9e2d5', muted: '#a99f8e', accent: '#9a6a36', accentHover: '#84592b', onAccent: '#ffffff', focus: '#7fb0dc' },
};
const slate = {
  light: { bg: '#f2f4f7', surface: '#ffffff', surface2: '#e7ebf1', border: '#dbe1e9', borderStrong: '#c2cbd7', text: '#182030', muted: '#536073', accent: '#3a5a8c', accentHover: '#2f4b76', onAccent: '#ffffff', focus: '#3a5a8c' },
  dark: { bg: '#11151c', surface: '#181d26', surface2: '#212833', border: '#2b3340', borderStrong: '#3a4454', text: '#e2e7ef', muted: '#99a4b5', accent: '#4a6fa8', accentHover: '#3f6195', onAccent: '#ffffff', focus: '#8fb0e6' },
};
const sage = {
  light: { bg: '#f2f4f0', surface: '#fbfcfa', surface2: '#e6eae2', border: '#d9dfd3', borderStrong: '#c0c9b7', text: '#1d231b', muted: '#58634f', accent: '#4b6a43', accentHover: '#3e5937', onAccent: '#ffffff', focus: '#2f6a8a' },
  dark: { bg: '#131712', surface: '#1a1f19', surface2: '#232922', border: '#2d342b', borderStrong: '#3c4539', text: '#e1e6dc', muted: '#9aa494', accent: '#557a4c', accentHover: '#496a41', onAccent: '#ffffff', focus: '#8cc0dc' },
};
const graphite = {
  light: { bg: '#f6f6f6', surface: '#ffffff', surface2: '#ededed', border: '#e2e2e2', borderStrong: '#cbcbcb', text: '#161616', muted: '#5c5c5c', accent: '#2e2e2e', accentHover: '#1c1c1c', onAccent: '#ffffff', focus: '#4a6fd0' },
  dark: { bg: '#111111', surface: '#191919', surface2: '#232323', border: '#2d2d2d', borderStrong: '#3c3c3c', text: '#e8e8e8', muted: '#a2a2a2', accent: '#dcdcdc', accentHover: '#c4c4c4', onAccent: '#111111', focus: '#8fa8f0' },
};
const dusk = {
  light: { bg: '#f4f3f7', surface: '#fdfcff', surface2: '#e9e7f0', border: '#dedbe8', borderStrong: '#c6c2d6', text: '#1f1c2b', muted: '#5d5870', accent: '#5b4e8c', accentHover: '#4c4077', onAccent: '#ffffff', focus: '#5b4e8c' },
  dark: { bg: '#14131a', surface: '#1b1a23', surface2: '#25232f', border: '#2f2d3b', borderStrong: '#3f3c4e', text: '#e5e3ee', muted: '#a29eb5', accent: '#6c5fa3', accentHover: '#5e5290', onAccent: '#ffffff', focus: '#a9a0e0' },
};

export const COLOR_THEMES: ThemeDef[] = [
  { id: 'default', label: 'TubeMarks', hint: 'Neutral grays, red accent', swatch: { light: ['#f6f7f9', '#ffffff', '#c2331f'], dark: ['#0f1115', '#171a21', '#c2331f'] } },
  { id: 'paper', label: 'Paper', hint: 'Warm, like an e-reader', ...paper, swatch: { light: swatchOf(paper.light), dark: swatchOf(paper.dark) } },
  { id: 'slate', label: 'Slate', hint: 'Cool blue-gray', ...slate, swatch: { light: swatchOf(slate.light), dark: swatchOf(slate.dark) } },
  { id: 'sage', label: 'Sage', hint: 'Soft muted green', ...sage, swatch: { light: swatchOf(sage.light), dark: swatchOf(sage.dark) } },
  { id: 'dusk', label: 'Dusk', hint: 'Quiet lavender gray', ...dusk, swatch: { light: swatchOf(dusk.light), dark: swatchOf(dusk.dark) } },
  { id: 'graphite', label: 'Graphite', hint: 'Black and white only', ...graphite, swatch: { light: swatchOf(graphite.light), dark: swatchOf(graphite.dark) } },
];

const CSS_NAMES: Record<keyof Vars, string> = {
  bg: '--bg',
  surface: '--surface',
  surface2: '--surface2',
  border: '--border',
  borderStrong: '--border-strong',
  text: '--text',
  muted: '--muted',
  accent: '--accent',
  accentHover: '--accent-hover',
  onAccent: '--on-accent',
  focus: '--focus',
};

export function savedColorTheme(): ColorTheme {
  try {
    const v = localStorage.getItem(`tubemarks.${COLOR_THEME_PREF}`);
    return COLOR_THEMES.some((t) => t.id === v) ? (v as ColorTheme) : 'default';
  } catch {
    return 'default';
  }
}

/** Paints the window in a color theme, in its light or dark version (read from the page when not given). */
export function applyColorTheme(id: ColorTheme = savedColorTheme(), mode?: 'light' | 'dark') {
  const root = document.documentElement;
  const dark = (mode ?? root.dataset.theme) === 'dark';
  const def = COLOR_THEMES.find((t) => t.id === id) ?? COLOR_THEMES[0];
  const vars = dark ? def.dark : def.light;
  for (const [key, name] of Object.entries(CSS_NAMES) as [keyof Vars, string][]) {
    if (vars) root.style.setProperty(name, vars[key]);
    else root.style.removeProperty(name);
  }
  // The chip color follows the theme's second surface.
  if (vars) root.style.setProperty('--chip', vars.surface2);
  else root.style.removeProperty('--chip');
  root.dataset.colorTheme = def.id;
}
