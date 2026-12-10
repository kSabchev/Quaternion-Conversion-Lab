/**
 * English / Bulgarian. Every visible text on the site exists in both languages.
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
  root.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => {
    el.dataset.enTitle ??= el.getAttribute('title') ?? '';
    const bg = BG_STATIC[el.dataset.i18nTitle!];
    el.setAttribute('title', lang === 'bg' && bg !== undefined ? bg : el.dataset.enTitle);
  });
  root.querySelectorAll<HTMLElement>('[data-lang-only]').forEach((el) => {
    el.hidden = el.dataset.langOnly !== lang;
  });
}

/** Bulgarian for the static text in index.html, keyed by data-i18n. */
const BG_STATIC: Record<string, string> = {
  'nav.label': 'Раздели',
  'nav.menu': 'Раздели',
  'extra.sweep': 'Как се променят дяловете на метода с нормата при промяна на k',
  'extra.chart': 'графика',
  'hero.eyebrow': '00 · Въведение',
  'hero.title': 'Quaternion Conversion Lab',
  'hero.run': 'Пуснете експеримента',
  'hero.how': 'Започнете с математиката',
  'section.theory': 'Математически основи',
  'results.empty': 'Все още няма резултати. Пуснете експеримента, за да попълните таблицата.',
  'results.tableTitle': 'Таблица с резултатите: дялове и времена',
  'results.timeLabel': 'Показано време за изчисление',
  'results.convert': 'Пълно преобразуване',
  'results.select': 'Само избор',
  'results.csv': 'Изтегли CSV',
  'results.md': 'Копирай като Markdown',
  'results.print': 'Отпечатай протокол',
  'results.staleRun': 'Пусни отново',
  'results.sharesTitle': 'Кой набор уравнения се избира първи',
  'results.sharesSub': 'Дял от извадката, по метод',
  'a11y.skip': 'Към съдържанието',
  'a11y.brand': 'Quaternion Conversion Lab, към началото',
  'a11y.github': 'Изходен код в GitHub',
  'a11y.github2': 'Изходен код в GitHub',
  'a11y.present': 'Режим на презентация (P)',
  'a11y.present2': 'Режим на презентация',
  'a11y.levels': 'Ниво на четене',
  'a11y.levels2': 'Ниво на четене',
  'a11y.theme': 'Светла / тъмна тема',
  'a11y.theme2': 'Смяна на темата',
  'exp.n': 'Брой завъртания',
  'exp.n2m': '2 000 000 (≈ 200 MB памет)',
  'exp.seed': 'Начално число',
  'exp.reseed': 'Ново случайно начално число',
  'exp.k': 'Праг на ограничението по норма',
  'exp.reps': 'Измервани повторения',
  'exp.settings': 'Настройки',
  'exp.run': 'Пусни експеримента',
  'ins.stabTitle': 'Защо първият компонент е важен: точност според големината на опорния компонент',
  'ins.stabSub':
    'Завъртания със зададена скаларна част q4 и случайна ос (400 за всяка точка), преобразувани обратно с всяка стратегия с <span id="stability-prec">двойна</span> точност',
  'ins.precLabel': 'Точност на числата с плаваща запетая',
  'ins.double': 'Двойна (64 бита)',
  'ins.single': 'Единична (32 бита)',
  'ins.table1': 'Покажи като таблица',
  'ins.table2': 'Покажи като таблица',
  'ins.sweepTitle': 'Ограничение по норма: дял на всеки набор уравнения при промяна на k',
  'ins.sweepSub': 'Линии: аналитична прогноза · Точки: симулация върху текущата извадка',
  'ins.noisy1':
    'Всеки елемент на точна матрица C получава независим гаусов шум със стандартно отклонение σ. Едни и същи матрици с шум отиват при максималната стойност (Шепърд избира същия набор), ограничението по норма, метода на Маркли (резултатът на максималната стойност, нормализиран) и оптималния кватернион на Бар-Ицхак (единичният q, чиято матрица е най-близо до C).',
  'ins.noisyTitle': 'Грешка в ориентацията според шума в матрицата',
  'ins.noisySub':
    'Медиана от 300 случайни завъртания за всяко σ · ъгълът на завъртане между оценката и истинската ориентация, разделен на σ: хоризонтална линия означава, че грешката е пропорционална на шума',
  'ins.noisyRefs':
    'Литература: F. L. Markley, Unit quaternion from rotation matrix, J. Guidance, Control, and Dynamics 31 (2008), 440–442. I. Y. Bar-Itzhack, New method for extracting the quaternion from a rotation matrix, J. Guidance, Control, and Dynamics 23 (2000), 1085–1087.',
  'ins.slewTitle': 'Завъртане на 0–360° около x, преобразувано с максималната стойност през 2°',
  'ins.slewSub': 'q2 = q3 = 0 навсякъде · пунктир: стъпката между две стойности, при която знакът се обръща',
  'ins.slewLabel': 'Показана поредица от кватерниони',
  'ins.slewRaw': 'Както е преобразувано',
  'ins.slewFixed': 'С поправката q·q_prev',
  'ins.slewFoot':
    'Изборът на Шепърд се държи по същия начин; ограничението по норма скача там, където се връща към набор 1, а това зависи от k. Филтрите за ориентация (например мултипликативен разширен филтър на Калман) и <span class="term" tabindex="0" data-term="slerp">SLERP</span> се нуждаят от тази поправка или от равностойна проверка за по-краткия път.',
  'foot.1':
    '<strong>Quaternion Conversion Lab</strong> · числено изследване на преобразуването на матрици на завъртане в кватерниони.',
  'foot.2':
    'Теорията е обобщена по S. Ivanov, <em>Orbital Dynamics and Orbital Design</em>, учебни материали, София, 2025. Цялата литература е в раздел „Изводи“.',
  'foot.3':
    'Изходен код, тестове и проверката със SciPy: <a href="https://github.com/kSabchev/Quaternion-Conversion-Lab">github.com/kSabchev/Quaternion-Conversion-Lab</a> (лиценз MIT; учебните материали не са включени).',
  'nav.learn': 'Учене',
  'nav.convert': 'Преобразуване',
  'nav.experiment': 'Експеримент',
  'nav.findings': 'Изводи',
  'toc.title': 'Съдържание',
  'hero.sub':
    'Разбиране и сравнение на числените методи за преобразуване на матрици на завъртане в единични кватерниони.',
  'hero.convert': 'Преобразувай матрица',
  'section.converter': 'Преобразувайте матрица стъпка по стъпка',
  'section.experiment': 'Числен експеримент',
  'section.findings': 'Изводи',
  'exp.intro':
    'Трите правила се прилагат върху едни и същи равномерно случайни матрици на завъртане. Пускането измерва колко често всяко правило избира всеки компонент и колко време отнема; отделни изследвания след това измерват точността, устойчивостта при матрици с шум и непрекъснатостта при плавно завъртане.',
  'exp.hRun': 'Пускане и резултати',
  'exp.hSelection': 'Избор и цена',
  'exp.gSelection':
    'Двете правила разменят гарантирания размер на опорния компонент срещу броя проверки. Техните гаранции:',
  'exp.hStability': 'Числена устойчивост',
  'exp.gStability':
    '<p>Опорният компонент е половината от квадратния корен на сбор от диагонални елементи. Всеки елемент носи грешка от закръгляне от порядъка на единичната грешка u: 1.1 × 10⁻¹⁶ при двойна точност (float64), 6.0 × 10⁻⁸ при единична (float32). Когато сборът е малък, тази грешка е голяма спрямо него, а деленето на 4 × опорния компонент я предава на другите три компонента.</p><p>Графиката измерва грешката според големината на q₄. Кривата за „винаги започвай от q₄“ следва емпиричния модел грешка ≈ c · u / q₄², напаснат към този експеримент; той описва тези измервания, а не обща граница.</p>',
  'exp.hImperfect': 'Неточни матрици на завъртане',
  'exp.cImperfect':
    '<strong>Преобразуването и оценката са различни задачи.</strong> Максималната стойност, Шепърд и ограничението по норма решават точното преобразуване: за валидна матрица на завъртане връщат нейния кватернион. Измерена или пресметната матрица е само приблизително завъртане и задачата става оценка на най-близката до нея ориентация. Нормализацията на Маркли и оптималният кватернион на Бар-Ицхак са методи за оценка. Тук те са отправна точка за тази втора задача, а не още правила за избор.',
  'exp.hContinuity': 'Непрекъснатост на кватерниона',
  'exp.cContinuity':
    '<strong>Валиден не означава непрекъснат.</strong> Всяка преобразувана извадка сама по себе си е вярна, но в поредица смяната на набора уравнения може да обърне знака от q към −q. Интерполацията, филтрирането и разликите между последователни извадки тогава виждат скок. Изборът на знака, по-близък до предишната извадка, възстановява непрекъснатостта, без да променя ориентацията.',
  'ins.table3': 'Покажи като таблица',
  'hero.lede2':
    'Преобразуването на матрица на насочващите косинуси (DCM) в кватернион изчислява първо един компонент и дели на него, за да получи другите три. От това кой компонент е първи зависи числената устойчивост: първи компонент близо до нула усилва грешките от закръгляне, а при нула преобразуването се проваля.',
  'hero.lede3':
    'Реализирани са три правила за избор, които се сравняват по това колко често избират всеки компонент, колко точен е резултатът и колко време отнема преобразуването.',
  'hero.algorithms': 'Разгледайте алгоритмите',
  'hero.print':
    'Резултати от числено сравнение на три правила за избор на първия компонент на кватерниона при преобразуване на матрица на завъртане. Теорията, интерактивното преобразуване и изходният код са в уебсайта.',
  'section.algorithms': 'Алгоритми за преобразуване',
  'exp.inT': 'Входни данни',
  'exp.in':
    'N равномерно случайни матрици на завъртане (по подразбиране 1 000 000) от фиксирано начално число, така че всяко пускане може да се повтори; прагът k на ограничението по норма; броят измерени повторения.',
  'exp.doT': 'Всяко пускане',
  'exp.do':
    'Всяко правило избира набор уравнения за всяка матрица и я преобразува. Всички правила четат едни и същи матрици.',
  'exp.outT': 'Резултати',
  'exp.out':
    'Делът на матриците, за които всяко правило избира всеки набор уравнения, сравнен с теорията чрез χ² тест, и медианното време за преобразуване на всяко правило.',
  'a11y.home': 'Quaternion Conversion Lab, основна страница',
  'nav.pages': 'Страници',
  'math.foot':
    'Част от <a href="./">Quaternion Conversion Lab</a>, числено изследване на преобразуването на матрици на завъртане в кватерниони.',
};
