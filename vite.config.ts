import { execSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';
import { injectStatic } from './src/content';

/** The commit the site was built from: GITHUB_SHA in CI, else the local HEAD (with "+" when the tree has changes). */
function buildSha(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    const sha = execSync('git rev-parse --short=7 HEAD', { encoding: 'utf8' }).trim();
    const dirty = execSync('git status --porcelain', { encoding: 'utf8' }).trim() !== '';
    return sha + (dirty ? '+' : '');
  } catch {
    return 'unknown';
  }
}

// BASE_PATH is set by the GitHub Pages workflow (e.g. "/Quaternion-Conversion-Lab/").
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  worker: { format: 'es' },
  // The English static text lives in src/content next to its Bulgarian; it is written into the HTML here.
  plugins: [
    { name: 'static-text', transformIndexHtml: (html: string) => injectStatic(html) },
    // Every browser the site supports reads woff2, so KaTeX's .woff and .ttf fallbacks are dropped from its CSS
    // and never copied into the build.
    {
      name: 'katex-woff2-only',
      enforce: 'pre',
      transform: (code: string, id: string) =>
        id.includes('katex') && id.endsWith('.css')
          ? code.replace(/,url\([^)]*\.(?:woff|ttf)\) format\("(?:woff|truetype)"\)/g, '')
          : undefined,
    },
  ],
  // Three pages: the lab, the further-mathematics page (Euler angles and gimbal lock) and the plain-language page.
  build: { rollupOptions: { input: { main: 'index.html', math: 'math.html', everyone: 'everyone.html' } } },
  define: {
    __BUILD_SHA__: JSON.stringify(buildSha()),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
