import { renderToString } from 'katex';

/** Render LaTeX to an HTML string. Inline by default. */
export function tex(src: string, display = false): string {
  return renderToString(src, { displayMode: display, throwOnError: false, strict: 'ignore' });
}

/** Display-mode LaTeX. */
export const dtex = (src: string) => tex(src, true);

export function $(selector: string, root: ParentNode = document): HTMLElement {
  const el = root.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
}

export function $$(selector: string, root: ParentNode = document): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(selector));
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Read a CSS custom property from :root, trimmed. */
export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
