import '@fontsource-variable/geist';
import '@fontsource-variable/inter';
import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource-variable/literata';
import '@fontsource-variable/source-serif-4';

export type FontSize = 'small' | 'medium' | 'large';
export type FontFamily = 'geist' | 'inter' | 'atkinson' | 'literata' | 'source-serif' | 'system';

export const FONT_SIZE_PREF = 'font-size';
export const FONT_FAMILY_PREF = 'font-family';

/** The fonts offered in Settings. They ship with the app, so they work offline. */
export const FONT_FAMILIES: { id: FontFamily; label: string; hint: string; stack: string }[] = [
  { id: 'inter', label: 'Inter', hint: 'Clear, made for screens', stack: "'Inter Variable', Inter, 'Segoe UI', system-ui, sans-serif" },
  { id: 'geist', label: 'Geist', hint: 'Modern and compact', stack: "'Geist Variable', 'Segoe UI', system-ui, sans-serif" },
  { id: 'atkinson', label: 'Atkinson Hyperlegible', hint: 'Easy to tell letters apart', stack: "'Atkinson Hyperlegible Next Variable', 'Segoe UI', system-ui, sans-serif" },
  { id: 'literata', label: 'Literata', hint: 'Serif made for e-books', stack: "'Literata Variable', Georgia, serif" },
  { id: 'source-serif', label: 'Source Serif', hint: 'Classic serif for long reading', stack: "'Source Serif 4 Variable', Georgia, serif" },
  { id: 'system', label: 'System', hint: 'Your computer’s own font', stack: "'Segoe UI', system-ui, -apple-system, sans-serif" },
];

/** How much bigger or smaller everything is drawn, text and spacing alike. */
const ZOOM: Record<FontSize, number> = { small: 0.9, medium: 1, large: 1.12 };

const read = (key: string) => {
  try {
    return localStorage.getItem(`tubemarks.${key}`);
  } catch {
    return null;
  }
};

export function savedFontSize(): FontSize {
  const v = read(FONT_SIZE_PREF);
  return v === 'small' || v === 'large' ? v : 'medium';
}

export function savedFontFamily(): FontFamily {
  const v = read(FONT_FAMILY_PREF);
  return FONT_FAMILIES.some((f) => f.id === v) ? (v as FontFamily) : 'inter';
}

/** Applies the text size and font to the whole window. */
export function applyTypography(size: FontSize = savedFontSize(), family: FontFamily = savedFontFamily()) {
  const root = document.documentElement;
  const stack = FONT_FAMILIES.find((f) => f.id === family)?.stack ?? FONT_FAMILIES[0].stack;
  root.style.setProperty('--font-ui', stack);
  // CSS zoom scales the whole layout; positions read back from the page stay in window pixels,
  // so the in-app web view still lines up with its drawer.
  root.style.setProperty('zoom', String(ZOOM[size]));
  root.dataset.fontSize = size;
}

/** The tab menu at the top: words, icons (with a tooltip on hover), or both. */
export type TabStyle = 'text' | 'icons' | 'both';
export const TAB_STYLE_PREF = 'tab-style';

export function savedTabStyle(): TabStyle {
  const v = read(TAB_STYLE_PREF);
  return v === 'icons' || v === 'both' ? v : 'text';
}

export function applyTabStyle(style: TabStyle = savedTabStyle()) {
  document.documentElement.dataset.tabStyle = style;
}
