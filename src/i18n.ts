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
  'a11y.skip': 'Към съдържанието',
  'a11y.brand': 'Quaternion Conversion Lab, към началото',
  'a11y.github': 'Изходен код в GitHub',
  'a11y.github2': 'Изходен код в GitHub',
  'a11y.present': 'Режим на презентация (P)',
  'a11y.present2': 'Режим на презентация',
  'a11y.theme': 'Светла / тъмна тема',
  'a11y.theme2': 'Смяна на темата',
  'exp.lede':
    'Генерират се случайни матрици на завъртане и всеки метод избира набор уравнения за всяка от тях. Трите метода четат едни и същи матрици. Всеки се измерва в няколко повторения след едно загряващо изпълнение.',
  'exp.n': 'Брой завъртания',
  'exp.n2m': '2 000 000 (≈ 200 MB памет)',
  'exp.seed': 'Начално число',
  'exp.reseed': 'Ново случайно начално число',
  'exp.k': 'Праг на ограничението по норма',
  'exp.reps': 'Измервани повторения',
  'exp.run': 'Пусни експеримента',
  'exp.t1':
    'Едно измерване на времето в браузъра не е надеждно. Една и съща работа върху едни и същи матрици може да отнеме двойно повече от едно изпълнение до следващото заради почистване на паметта, промени в честотата на процесора и други програми. Едно измерване би могло случайно да покаже един метод по-бърз от друг.',
  'exp.t2':
    '<strong>Медиана, а не средно.</strong> Всеки метод се изпълнява няколко пъти и таблицата показва медианата, така че едно бавно изпълнение не изкривява резултата. Под всяко време е показан обхватът от най-малкото до най-голямото.',
  'exp.t3':
    '<strong>Редуване.</strong> Повторенията вървят макс. стойност → Шепърд → норма и отново. Ако машината се забави по време на измерването, това засяга всички методи еднакво.',
  'exp.t4':
    '<strong>Първо загряване.</strong> JavaScript превежда кода в бърз машинен код едва след няколко изпълнения. Едно неизмервано изпълнение върви първо, така че времената измерват алгоритмите, а не компилатора.',
  'exp.t5':
    'Всяко изпълнение отнема само десетки милисекунди, така че 5 повторения добавят много по-малко от секунда. Времената в браузъра се различават между машини и пускания; сравнявайте методите в рамките на едно пускане.',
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
    'Измерена или пресметната (интегрирана) матрица е само приблизително матрица на завъртане. Тук към всеки елемент на точна матрица C се добавя независим гаусов шум със стандартно отклонение σ и четири метода се сравняват върху едни и същи матрици с шум: максималната стойност (Шепърд избира същия набор), ограничението по норма, методът на Маркли (векторът-кандидат на максималната стойност, нормализиран) и оптималният кватернион (Бар-Ицхак): единичният q, чиято матрица е най-близо до C, намерен като собствения вектор за най-голямата собствена стойност на симетрична матрица 4×4, съставена от деветте елемента.',
  'ins.noisyTitle': 'Грешка в ориентацията според шума в матрицата',
  'ins.noisySub':
    'Медиана от 300 случайни завъртания за всяко σ · ъгълът на завъртане между оценката и истинската ориентация, разделен на σ: хоризонтална линия означава, че грешката е пропорционална на шума',
  'ins.noisyRefs':
    'Литература: F. L. Markley, Unit quaternion from rotation matrix, J. Guidance, Control, and Dynamics 31 (2008), 440–442. I. Y. Bar-Itzhack, New method for extracting the quaternion from a rotation matrix, J. Guidance, Control, and Dynamics 23 (2000), 1085–1087.',
  'ins.slew1':
    'Всеки метод взема опорния компонент положителен. Така винаги се получава валиден кватернион, но не непременно най-близкият до предишната стойност. Когато избраният набор уравнения се смени, резултатът може да скочи от q към −q: същата ориентация, но филтър, интерполатор или регулатор, който сравнява последователни кватерниони, вижда скок с дължина 2.',
  'ins.slewTitle': 'Завъртане на 0–360° около x, преобразувано с максималната стойност през 2°',
  'ins.slewSub': 'q2 = q3 = 0 навсякъде · пунктир: стъпката между две стойности, при която знакът се обръща',
  'ins.slewLabel': 'Показана поредица от кватерниони',
  'ins.slewRaw': 'Както е преобразувано',
  'ins.slewFixed': 'С поправката q·q_prev',
  'ins.slewFoot':
    'Изборът на Шепърд се държи по същия начин; ограничението по норма скача там, където се връща към набор 1, а това зависи от k. Филтрите за ориентация (например мултипликативен разширен филтър на Калман) и SLERP се нуждаят от тази поправка или от равностойна проверка за по-краткия път.',
  'foot.1':
    '<strong>Quaternion Conversion Lab</strong> · задача 12-2, лекция 12 „Управление на ориентацията 3 – Кватерниони“, Орбитална динамика и орбитално проектиране.',
  'foot.2':
    'Теорията и заданието са обобщени по: S. Ivanov, <em>Orbital Dynamics and Orbital Design</em>, Lecture 12 „Attitude control 3 – Quaternions“, София, 2025. Алгоритмите са от литературата към лекцията:',
  'foot.3':
    'Изходен код, тестове и проверката със SciPy: <a href="https://github.com/kSabchev/Quaternion-Conversion-Lab">github.com/kSabchev/Quaternion-Conversion-Lab</a> (лиценз MIT; лекцията не е включена).',
};
