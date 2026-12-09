import { L } from '../i18n';

/**
 * Sortable tables: a header cell made with sortTh() inside table.sortable sorts the body rows by that column.
 * A cell's data-v holds the value to sort by; without it the text is parsed as a number, then compared as text.
 * One listener on the document serves every table, including ones rendered later.
 */

export function sortTh(label: string): string {
  return `<th scope="col" aria-sort="none"><button type="button" class="sort-btn" title="${L('Sort by this column', 'Подреди по тази колона')}">${label}<span class="sort-btn__mark" aria-hidden="true"></span></button></th>`;
}

function value(cell: Element | undefined): number | string {
  if (!cell) return '';
  const v = (cell as HTMLElement).dataset.v ?? cell.textContent ?? '';
  const n = Number(
    v
      .replace(/\s/g, '')
      .replace(/[×·]10/, 'e')
      .replace(',', '.')
      .replace(/[%]$/, ''),
  );
  return Number.isFinite(n) && v.trim() !== '' ? n : v.trim();
}

function sortBy(th: HTMLTableCellElement): void {
  const table = th.closest('table')!;
  const body = table.tBodies[0];
  if (!body) return;
  // column index, counting colspans of the header row the cell is in
  let col = 0;
  for (const c of Array.from(th.parentElement!.children)) {
    if (c === th) break;
    col += (c as HTMLTableCellElement).colSpan;
  }
  const dir = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
  table.querySelectorAll('th[aria-sort]').forEach((h) => h.setAttribute('aria-sort', 'none'));
  th.setAttribute('aria-sort', dir);
  const sign = dir === 'ascending' ? 1 : -1;
  const rows = Array.from(body.rows);
  rows.sort((a, b) => {
    const x = value(a.cells[col]);
    const y = value(b.cells[col]);
    if (typeof x === 'number' && typeof y === 'number') return sign * (x - y);
    return sign * String(x).localeCompare(String(y));
  });
  body.append(...rows);
}

export function mountSortable(): void {
  document.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('table.sortable .sort-btn');
    if (btn) sortBy(btn.closest('th')!);
  });
}
