/**
 * Static text of the Numerical experiment section, in English and Bulgarian, in the order the section reads.
 * The text written by the render functions (results, charts, panels) sits with its code, as L(english, bulgarian).
 */

export const EXPERIMENT: Record<string, [en: string, bg: string]> = {
  'exp.intro': [
    'The three rules run on the same uniformly random rotation matrices from a fixed seed, so every run can be repeated. A run counts how often each rule picks each equation set, checks the shares against theory (χ² test) and times each rule. The accuracy study after it shows what a small first component costs.',
    'Трите правила се прилагат върху едни и същи равномерно случайни матрици на завъртане от фиксирано начално число, така че всяко пускане може да се повтори. Пускането преброява колко често всяко правило избира всеки набор уравнения, сравнява дяловете с теорията (χ² тест) и измерва времето на всяко правило. Изследването на точността след това показва колко струва малкият първи компонент.',
  ],
  'exp.hRun': ['Run and results', 'Пускане и резултати'],
  'exp.run': ['Run experiment', 'Пусни експеримента'],
  'exp.settings': ['Settings', 'Настройки'],
  'exp.n': ['Number of rotations', 'Брой завъртания'],
  'exp.n2m': ['2,000,000 (≈ 200 MB memory)', '2 000 000 (≈ 200 MB памет)'],
  'exp.seed': ['Random seed', 'Начално число'],
  'exp.reseed': ['New random seed', 'Ново случайно начално число'],
  'exp.k': ['Norm-constraint threshold', 'Праг на ограничението по норма'],
  'exp.reps': ['Timed repetitions', 'Измервани повторения'],
  'results.empty': [
    'No results yet. Run the experiment to fill in the table.',
    'Все още няма резултати. Пуснете експеримента, за да попълните таблицата.',
  ],
  'results.staleRun': ['Run again', 'Пусни отново'],
  'results.tableTitle': ['Results table: shares and times', 'Таблица с резултатите: дялове и времена'],
  'results.timeLabel': ['Calculation time shown', 'Показано време за изчисление'],
  'results.convert': ['Full conversion', 'Пълно преобразуване'],
  'results.select': ['Selection only', 'Само избор'],
  'results.csv': ['Download CSV', 'Изтегли CSV'],
  'results.md': ['Copy as Markdown', 'Копирай като Markdown'],
  'results.print': ['Print protocol', 'Отпечатай протокол'],
  'results.sharesTitle': ['Which equation set is picked first', 'Кой набор уравнения се избира първи'],
  'results.sharesSub': ['Share of samples, by method', 'Дял от извадката, по метод'],
  'exp.hStability': ['Accuracy', 'Точност'],
  'exp.gStability': [
    'The pivot is half the square root of a sum of diagonal elements, each with a rounding error of about the unit roundoff u (1.1 × 10⁻¹⁶ in double, 6.0 × 10⁻⁸ in single precision). When the sum is small, that error is large compared with it, and the division by 4 × pivot passes it on to the other three components. The curve for "always start from q₄" follows the empirical fit error ≈ c · u / q₄². This is the error of the four components; after normalising, the error in the rotation angle is smaller and grows as u / q₄. The shaded band is where the rotation is lost altogether.',
    'Опорният компонент е половината от квадратния корен на сбор от диагонални елементи, всеки с грешка от закръгляне от порядъка на единицата за закръгляне u (1.1 × 10⁻¹⁶ при двойна, 6.0 × 10⁻⁸ при единична точност). Когато сборът е малък, тази грешка е голяма спрямо него, а деленето на 4 × опорния компонент я предава на другите три компонента. Кривата за „винаги започвай от q₄“ следва емпиричното напасване грешка ≈ c · u / q₄². Това е грешката на четирите компонента; след нормализиране грешката в ъгъла на завъртане е по-малка и расте като u / q₄. Засенчената ивица е мястото, където завъртането се губи напълно.',
  ],
  'ins.stabTitle': [
    'Accuracy chart: error against the size of q₄',
    'Графика на точността: грешка според големината на q₄',
  ],
  'ins.stabSub': [
    'Rotations with a chosen scalar part q4 and a random axis (400 per point), converted back with each strategy in <span id="stability-prec">double</span> precision',
    'Завъртания със зададена скаларна част q4 и случайна ос (400 за всяка точка), преобразувани обратно с всяка стратегия с <span id="stability-prec">двойна</span> точност',
  ],
  'ins.precLabel': ['Floating-point precision', 'Точност на числата с плаваща запетая'],
  'ins.double': ['Double (64-bit)', 'Двойна (64 бита)'],
  'ins.single': ['Single (32-bit)', 'Единична (32 бита)'],
  'ins.table': ['Show as table', 'Покажи като таблица'],
  'exp.hImperfect': ['Imperfect rotation matrices', 'Неточни матрици на завъртане'],
  'exp.cImperfect': [
    "<strong>Conversion and estimation are different problems.</strong> The three rules convert an exact rotation matrix. A measured matrix is only nearly a rotation, and the task becomes estimating the closest attitude. Here every element of an exact C gets Gaussian noise of standard deviation σ, and the same noisy matrices go to max value, the norm constraint and two estimators: Markley's (the max-value result, normalised) and Bar-Itzhack's optimal quaternion (the unit q whose matrix is closest to C).",
    '<strong>Преобразуването и оценката са различни задачи.</strong> Трите правила преобразуват точна матрица на завъртане. Измерената матрица е само приблизително завъртане и задачата става оценка на най-близката ориентация. Тук всеки елемент на точна матрица C получава гаусов шум със стандартно отклонение σ, а едни и същи матрици с шум отиват при максималната стойност, ограничението по норма и два метода за оценка: на Маркли (резултатът на максималната стойност, нормализиран) и оптималния кватернион на Бар-Ицхак (единичният q, чиято матрица е най-близо до C).',
  ],
  'ins.computing': [
    'Computing… 300 noisy matrices for each noise level',
    'Изчисляване… 300 матрици с шум за всяко ниво на шума',
  ],
  'ins.noisyTitle': ['Attitude error against matrix noise', 'Грешка в ориентацията според шума в матрицата'],
  'ins.noisySub': [
    'Median over 300 random rotations per σ · rotation angle between the estimate and the truth, divided by σ: a flat line means the error is proportional to the noise',
    'Медиана от 300 случайни завъртания за всяко σ · ъгълът на завъртане между оценката и истинската ориентация, разделен на σ: хоризонтална линия означава, че грешката е пропорционална на шума',
  ],
  'exp.hContinuity': ['Quaternion continuity', 'Непрекъснатост на кватерниона'],
  'exp.cContinuity': [
    '<strong>Valid is not the same as continuous.</strong> Each converted sample is correct on its own, but a change of equation set can flip the sign from q to −q between two samples, and interpolation or filtering then sees a jump. Keeping the sign closer to the previous sample restores continuity without changing any attitude.',
    '<strong>Валиден не означава непрекъснат.</strong> Всяка преобразувана извадка сама по себе си е вярна, но смяната на набора уравнения може да обърне знака от q към −q между две извадки и тогава интерполацията или филтрирането виждат скок. Изборът на знака, по-близък до предишната извадка, възстановява непрекъснатостта, без да променя ориентацията.',
  ],
  'ins.slewTitle': [
    'A slew of 0–360° about x, converted with max value every 2°',
    'Завъртане на 0–360° около x, преобразувано с максималната стойност през 2°',
  ],
  'ins.slewSub': [
    'q2 = q3 = 0 throughout · dashed: the step between two samples where the sign flips',
    'q2 = q3 = 0 навсякъде · пунктир: стъпката между две стойности, при която знакът се обръща',
  ],
  'ins.slewLabel': ['Quaternion series shown', 'Показана поредица от кватерниони'],
  'ins.slewRaw': ['As converted', 'Както е преобразувано'],
  'ins.slewFixed': ['With q·q_prev fix', 'С поправката q·q_prev'],
  'ins.slewFoot': [
    'Shepperd\'s selection behaves the same; the norm constraint jumps where it returns to set 1, which depends on k. Attitude filters (e.g. a multiplicative EKF) and <span class="term" tabindex="0" data-term="slerp">SLERP</span> need this fix or an equivalent shortest-path test.',
    'Изборът на Шепърд се държи по същия начин; ограничението по норма скача там, където се връща към набор 1, а това зависи от k. Филтрите за ориентация (например мултипликативен разширен филтър на Калман) и <span class="term" tabindex="0" data-term="slerp">SLERP</span> се нуждаят от тази поправка или от равностойна проверка за по-краткия път.',
  ],
  'exp.hSelection': ['Selection and cost', 'Избор и цена'],
  'exp.gSelection': [
    'Max value and Shepperd guarantee a pivot of at least ½; the norm constraint accepts one down to √k/2 but usually stops at its first test. The panel derives the shares, counts the operations and shows how k moves both.',
    'Максималната стойност и Шепърд гарантират опорен компонент поне ½; ограничението по норма приема и до √k/2, но обикновено спира на първата проверка. Панелът извежда дяловете, брои операциите и показва как k влияе и на двете.',
  ],
  'extra.cost': [
    'Selection cost: the shares, operation counts and the choice of k',
    'Цена на избора: дяловете, броят операции и изборът на k',
  ],
  'extra.costMeta': ['interactive', 'интерактивно'],
  'ins.sweepTitle': [
    'Norm constraint: share of each equation set as k changes',
    'Ограничение по норма: дял на всеки набор уравнения при промяна на k',
  ],
  'ins.sweepSub': [
    'Lines: analytic prediction · Dots: simulation on the current batch',
    'Линии: аналитична прогноза · Точки: симулация върху текущата извадка',
  ],
};
