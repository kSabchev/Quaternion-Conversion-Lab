import { PAGE } from './page';
import { EXPERIMENT } from './experiment';

/** Every static string of index.html and math.html, keyed as the HTML names it: [English, Bulgarian]. */
export const STATIC: Record<string, [en: string, bg: string]> = { ...PAGE, ...EXPERIMENT };

const attr = (s: string) => s.replace(/&(?![a-z#\d]+;)/gi, '&amp;').replace(/"/g, '&quot;');

/**
 * Write the English text into an HTML page at build time. An element with data-i18n="key" must be empty in the source
 * and receives the text; data-i18n-label, data-i18n-title and data-i18n-meta add aria-label, title (data-title on a
 * data-extra panel) and data-meta. A key without text, or a keyed element that is not empty, stops the build.
 */
export function injectStatic(html: string, dict: Record<string, [string, string]> = STATIC): string {
  const en = (key: string) => {
    const s = dict[key];
    if (!s) throw new Error(`No static text for key "${key}"`);
    return s[0];
  };
  let out = html.replace(/<[a-zA-Z][^>]*>/g, (tag) =>
    tag
      .replace(/data-i18n-label="([^"]+)"/, (m, k: string) => `${m} aria-label="${attr(en(k))}"`)
      .replace(
        /data-i18n-title="([^"]+)"/,
        (m, k: string) => `${m} ${tag.includes('data-extra') ? 'data-title' : 'title'}="${attr(en(k))}"`,
      )
      .replace(/data-i18n-meta="([^"]+)"/, (m, k: string) => `${m} data-meta="${attr(en(k))}"`),
  );
  let filled = 0;
  out = out.replace(/<([a-zA-Z][\w-]*)(\s[^>]*?\bdata-i18n="([^"]+)"[^>]*)>\s*<\/\1>/g, (_, tag: string, attrs, k) => {
    filled++;
    return `<${tag}${attrs}>${en(k)}</${tag}>`;
  });
  const keyed = (html.match(/\bdata-i18n="/g) ?? []).length;
  if (filled !== keyed) throw new Error(`${keyed - filled} element(s) with data-i18n are not empty in the source`);
  return out;
}
