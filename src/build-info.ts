// Filled in by vite.config.ts (define) at build time.
/* oxlint-disable no-underscore-dangle */
declare const __BUILD_SHA__: string;
declare const __BUILD_DATE__: string;

export const BUILD = { sha: __BUILD_SHA__, date: __BUILD_DATE__ };

const REPO = 'https://github.com/kSabchev/Quaternion-Conversion-Lab';

/** Link to the exact source of this build, when it is a clean commit. */
export function buildLink(): string | null {
  return /^[0-9a-f]{7}$/.test(BUILD.sha) ? `${REPO}/tree/${BUILD.sha}` : null;
}
