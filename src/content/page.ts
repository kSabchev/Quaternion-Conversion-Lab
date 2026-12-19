/**
 * Static text of the page frame, in English and Bulgarian: top bar, hero, section titles, contents, footer, and the
 * further-mathematics page. The pages name each string by key (data-i18n); the build writes the
 * English into the HTML and the language switch swaps in the Bulgarian.
 */

export const PAGE: Record<string, [en: string, bg: string]> = {
  'a11y.skip': ['Skip to content', 'Към съдържанието'],
  'a11y.brand': ['Quaternion Conversion Lab, back to top', 'Quaternion Conversion Lab, към началото'],
  'nav.label': ['Sections', 'Раздели'],
  'nav.problem': ['Problem', 'Проблемът'],
  'nav.algorithms': ['Rules', 'Правила'],
  'nav.convert': ['Converter', 'Преобразувател'],
  'nav.playground': ['Playground', 'Лаборатория'],
  'nav.experiment': ['Experiment', 'Експеримент'],
  'nav.findings': ['Findings', 'Изводи'],
  'nav.beyond': ['Beyond', 'Отвъд'],
  'a11y.more': ['More: reading level, presentation mode', 'Още: ниво на четене, режим на презентация'],
  'a11y.github': ['Source code on GitHub', 'Изходен код в GitHub'],
  'a11y.present': ['Presentation mode', 'Режим на презентация'],
  'a11y.theme': ['Switch light / dark theme', 'Светла / тъмна тема'],
  'a11y.theme2': ['Switch theme', 'Смяна на темата'],
  'hero.print': [
    'Results of a numerical comparison of three rules for choosing the first quaternion component when converting a rotation matrix to a quaternion. Theory, converter and source code: see the website.',
    'Резултати от числено сравнение на три правила за избор на първия компонент на кватерниона при преобразуване на матрица на завъртане. Теорията, интерактивното преобразуване и изходният код са в уебсайта.',
  ],
  'hero.title': ['Quaternion Conversion Lab', 'Quaternion Conversion Lab'],
  'hero.sub': [
    'How a computer turns a rotation into four numbers, and the one choice that decides whether it works.',
    'Как компютърът превръща едно завъртане в четири числа и единственият избор, от който зависи дали това ще проработи.',
  ],
  'hero.lede2': [
    'Phones, drones, spacecraft and game cameras all keep track of which way something points. Many store it as a quaternion: four numbers.',
    'Телефоните, дроновете, космическите апарати и камерите в игрите следят накъде сочи нещо. Много от тях го пазят като кватернион: четири числа.',
  ],
  'hero.lede3': [
    'Getting those four numbers from a 3×3 rotation matrix means computing one of them first and dividing by it, so that first number must not be close to zero. This lab compares three rules that choose it.',
    'За да се получат тези четири числа от матрица на завъртане 3×3, едно от тях се изчислява първо и останалите се делят на него, затова то не бива да е близо до нула. Лабораторията сравнява три правила, които го избират.',
  ],
  'hero.convert': ['Try the converter', 'Опитайте преобразувателя'],
  'hero.run': ['Run the experiment', 'Пуснете експеримента'],
  'hero.everyone': ['For everyone: 5 minutes, no formulas', 'За всеки: 5 минути, без формули'],
  'hero.apollo': [
    'Apollo 11 flew with a cousin of this problem: “How about sending me a fourth gimbal for Christmas?” <a href="everyone.html#p-apollo">The story →</a>',
    '„Аполо 11“ лети с братовчед на този проблем: „Какво ще кажете да ми пратите четвърти кардан за Коледа?“ <a href="everyone.html#p-apollo">Историята →</a>',
  ],
  'section.problem': ['The problem: which component first', 'Проблемът: кой компонент първи'],
  'section.algorithms': [
    'The conversion and three rules for the first component',
    'Преобразуването и три правила за първия компонент',
  ],
  'section.converter': ['Converter: a matrix, step by step', 'Преобразувател: матрица стъпка по стъпка'],
  'section.playground': ['Rotation playground', 'Лаборатория за завъртания'],
  'playground.lede': [
    'Change one rotation and follow it through the 3D attitude, quaternion, rotation matrix and Euler angles. Then inspect how the quaternion representation behaves over a full turn.',
    'Променете едно завъртане и проследете резултата в 3D ориентацията, кватерниона, матрицата на завъртане и Ойлеровите ъгли. След това вижте как се държи представянето с кватернион при пълен оборот.',
  ],
  'section.experiment': ['Numerical experiment', 'Числен експеримент'],
  'section.findings': ['Findings', 'Изводи'],
  'section.beyond': ['Beyond the main question', 'Отвъд основния въпрос'],
  'beyond.lede': [
    '<strong>Not needed for the answer above.</strong> Where the conversion runs and what widely used libraries do, the rest of the mathematics, and three questions next to the main one: what changes when the matrix is measured rather than exact, why a sequence of quaternions can jump, and what each rule spends on its choice.',
    '<strong>Не е нужно за отговора по-горе.</strong> Къде работи преобразуването и какво правят широко използваните библиотеки, останалата математика и три въпроса до основния: какво се променя, когато матрицата е измерена, а не точна, защо поредица от кватерниони може да скача и колко изразходва всяко правило за избора си.',
  ],
  'toc.title': ['Contents', 'Съдържание'],
  'foot.1': [
    '<strong>Quaternion Conversion Lab</strong> · a numerical study of converting rotation matrices to quaternions.',
    '<strong>Quaternion Conversion Lab</strong> · числено изследване на преобразуването на матрици на завъртане в кватерниони.',
  ],
  'foot.3': [
    'Source code, tests and the SciPy cross-check: <a href="https://github.com/kSabchev/Quaternion-Conversion-Lab" >github.com/kSabchev/Quaternion-Conversion-Lab</a > (MIT license; the course notes are not included).',
    'Изходен код, тестове и проверката със SciPy: <a href="https://github.com/kSabchev/Quaternion-Conversion-Lab">github.com/kSabchev/Quaternion-Conversion-Lab</a> (лиценз MIT; учебните материали не са включени).',
  ],
  'a11y.home': ['Quaternion Conversion Lab, main page', 'Quaternion Conversion Lab, основна страница'],
  'nav.pages': ['Pages', 'Страници'],
  'math.foot': [
    'Part of <a href="./">Quaternion Conversion Lab</a>, a numerical study of converting rotation matrices to quaternions.',
    'Част от <a href="./">Quaternion Conversion Lab</a>, числено изследване на преобразуването на матрици на завъртане в кватерниони.',
  ],
};
