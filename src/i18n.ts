/**
 * English / Bulgarian. The hero, the Problem section, the predict-then-run questions and the Results
 * section are translated; Theory, Insights and the Explorer stay in English (a note says so).
 *
 * Static text: an element with data-i18n="key" keeps its English HTML from index.html and gets
 * BG_STATIC[key] in Bulgarian. Dynamic text: render functions call L(english, bulgarian).
 */

export type Lang = 'en' | 'bg';

const STORAGE_KEY = 'qcl-lang';

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'bg') return saved;
  } catch {
    /* private mode */
  }
  return 'en';
}

let lang: Lang = initialLang();
const listeners: (() => void)[] = [];

export const getLang = (): Lang => lang;

/** Pick the string for the current language. */
export const L = (en: string, bg: string): string => (lang === 'bg' ? bg : en);

export function onLangChange(fn: () => void): void {
  listeners.push(fn);
}

export function setLang(next: Lang): void {
  lang = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* private mode */
  }
  applyStatic();
  listeners.forEach((fn) => fn());
}

/** Swap every data-i18n element to the current language. */
export function applyStatic(root: ParentNode = document): void {
  document.documentElement.lang = lang;
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.dataset.en ??= el.innerHTML;
    const bg = BG_STATIC[el.dataset.i18n!];
    el.innerHTML = lang === 'bg' && bg !== undefined ? bg : el.dataset.en;
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-label]').forEach((el) => {
    el.dataset.enLabel ??= el.getAttribute('aria-label') ?? '';
    const bg = BG_STATIC[el.dataset.i18nLabel!];
    el.setAttribute('aria-label', lang === 'bg' && bg !== undefined ? bg : el.dataset.enLabel);
  });
  root.querySelectorAll<HTMLElement>('[data-lang-only]').forEach((el) => {
    el.hidden = el.dataset.langOnly !== lang;
  });
}

/** Bulgarian for the static text in index.html, keyed by data-i18n. */
const BG_STATIC: Record<string, string> = {
  'nav.problem': 'Задача',
  'nav.theory': 'Теория',
  'nav.experiment': 'Експеримент',
  'nav.results': 'Резултати',
  'nav.insights': 'Изводи',
  'nav.explorer': 'Изследване',
  'nav.label': 'Раздели',
  'nav.menu': 'Раздели',
  'extra.timing': 'Защо се мерят повторения и какво включват времената',
  'extra.sweep': 'Как се променят дяловете на метода с нормата при промяна на k',
  'extra.chart': 'графика',
  'extra.noisy': 'Матрици с шум: нормализацията на Маркли и оптималният кватернион',
  'extra.slew': 'Скокове на знака при завъртане и поправката с един ред',
  'hero.eyebrow': 'Лекция 12 · Управление на ориентацията 3 – Кватерниони · Задача 12-2',
  'hero.title': 'Кой компонент на кватерниона<br />се изчислява първи?',
  'hero.why':
    'Космически апарати, дронове, телефони и компютърни игри непрекъснато следят своята ориентация. Сензорите и звездните датчици често я дават като матрица на завъртане, а софтуерът предпочита кватерниони, затова това преобразуване се извършва постоянно.',
  'hero.lede':
    'Преобразуването на матрица на завъртане в кватернион започва с изчисляване на един компонент, от който се получават другите три. Лош избор означава делене на число, близко до нула. Тази лаборатория сравнява три начина за този избор върху един милион случайни завъртания.',
  'hero.run': 'Пусни 1 000 000 завъртания',
  'hero.how': 'Как работи ↓',
  'hero.methods': 'Сравнявани методи',
  'hero.m.max': 'Максимална стойност на (18)–(21)',
  'hero.m.shepperd': 'Алгоритъм 1: избор на Шепърд',
  'hero.m.norm': 'Алгоритъм 2: ограничение по норма',
  'section.problem': 'Задачата',
  'section.theory': 'Теория',
  'section.experiment': 'Експеримент',
  'section.results': 'Резултати',
  'section.insights': 'Изводи',
  'section.explorer': 'Изследване: една матрица, стъпка по стъпка',
  'note.english':
    'Разделите „Теория“, „Експеримент“, „Изводи“ и „Изследване“ са на английски. Задачата, въпросите и резултатите са преведени.',
  'results.empty': 'Все още няма резултати. Пуснете експеримента, за да попълните таблицата на задача 12-2.',
  'results.tableTitle': 'Таблица с резултатите от задача 12-2',
  'results.timeLabel': 'Показано време за изчисление',
  'results.convert': 'Пълно преобразуване',
  'results.select': 'Само избор',
  'results.csv': 'Изтегли CSV',
  'results.md': 'Копирай като Markdown',
  'results.print': 'Отпечатай протокол',
  'results.staleRun': 'Пусни отново',
  'results.sharesTitle': 'Кой набор уравнения се избира първи',
  'results.sharesSub': 'Дял от извадката, по метод',
  'results.timingTitle': 'Време за изчисление',
  'results.timingSub': 'Медиана на измерените повторения, в милисекунди',
  'quiz.title': 'Предскажете, после пуснете',
};
