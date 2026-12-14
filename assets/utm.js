// Pure UTM helpers, shared by the browser (src/main.js) and the unit tests.
// No DOM, no storage here: keeps them testable with `node --test`.

/** Parameters we carry to GetCourse. gcpc = GetCourse partner code (bloggers' links). */
export const UTM_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'utm_group',
  'gcpc',
];

export const STORAGE_KEY = 'reforma_utm';

const MAX_VALUE_LENGTH = 200;

/** Reads known UTM keys from a query string ("?a=b" or "a=b"). Empty values are skipped. */
export function readUtm(search) {
  const params = new URLSearchParams(search || '');
  const out = {};
  for (const key of UTM_KEYS) {
    const value = params.get(key);
    if (value && value.trim()) out[key] = value.trim().slice(0, MAX_VALUE_LENGTH);
  }
  return out;
}

/**
 * Picks the labels for this visit. A fresh click (labels in the URL) wins over
 * what was stored earlier in the tab; otherwise the stored labels are kept, so
 * the source survives a reload or an anchor jump that lost the query.
 */
export function pickUtm(fromUrl, stored) {
  if (fromUrl && Object.keys(fromUrl).length) return { ...fromUrl };
  if (stored && typeof stored === 'object') return readUtm(new URLSearchParams(stored).toString());
  return {};
}

/** Returns `src` with the labels (and extra params such as `rand`) set as query params. */
export function withUtm(src, utm = {}, extra = {}) {
  if (!src) throw new TypeError('withUtm: src is empty');
  const url = new URL(src, 'https://placeholder.invalid');
  for (const [key, value] of Object.entries({ ...utm, ...extra })) {
    if (value !== undefined && value !== null && String(value) !== '') url.searchParams.set(key, String(value));
  }
  return url.toString();
}

const SRC_IN_TAG = /(<(?:script|iframe)\b[^>]*?\bsrc\s*=\s*)(["'])(.*?)\2/gi;

/**
 * Adds the labels to every <script src> / <iframe src> in a GetCourse widget snippet.
 * `rand` makes each copy of the same widget unique: GetCourse documents that two
 * identical widgets on one page need different src, otherwise only one renders.
 */
export function rewriteWidgetHtml(html, utm = {}, rand = '') {
  if (!html) return '';
  return html.replace(SRC_IN_TAG, (_m, head, quote, rawSrc) => {
    const decoded = rawSrc.replace(/&amp;/g, '&');
    const next = withUtm(decoded, utm, rand ? { rand } : {});
    return `${head}${quote}${next.replace(/&/g, '&amp;')}${quote}`;
  });
}
