import { renderToString } from 'katex';

/**
 * LaTeX rendering, kept apart from util/dom so that a page without equations
 * (everyone.html) does not pull KaTeX into its shared chunk.
 */

/** Render LaTeX to an HTML string. Inline by default. */
export function tex(src: string, display = false): string {
  return renderToString(src, { displayMode: display, throwOnError: false, strict: 'ignore' });
}

/** Display-mode LaTeX. */
export const dtex = (src: string) => tex(src, true);
