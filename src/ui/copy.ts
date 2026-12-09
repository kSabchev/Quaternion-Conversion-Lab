import { L } from '../i18n';

/**
 * Copy buttons. data-copy holds the text itself (an equation's LaTeX); data-copy-from names an element whose
 * data-copy-text holds it (the converter's q and C(q)). The button confirms with a short "Copied".
 */

async function write(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function mountCopy(): void {
  document.addEventListener('click', async (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-copy],[data-copy-from]');
    if (!btn) return;
    const text = btn.dataset.copy ?? document.getElementById(btn.dataset.copyFrom!)?.dataset.copyText ?? '';
    const ok = await write(text);
    const label = btn.title;
    btn.classList.add(ok ? 'is-copied' : 'is-failed');
    btn.title = ok ? L('Copied', 'Копирано') : L('Clipboard not available', 'Клипбордът не е достъпен');
    setTimeout(() => {
      btn.classList.remove('is-copied', 'is-failed');
      btn.title = label;
    }, 1500);
  });
}
