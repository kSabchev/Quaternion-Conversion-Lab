/**
 * Static text of the page frame, in English and Bulgarian: top bar, hero, section titles, contents, footer, and the
 * further-mathematics page. index.html and math.html name each string by key (data-i18n); the build writes the
 * English into the HTML and the language switch swaps in the Bulgarian.
 */

export const PAGE: Record<string, [en: string, bg: string]> = {
  'a11y.skip': ['Skip to content', 'Към съдържанието'],
  'a11y.brand': ['Quaternion Conversion Lab, back to top', 'Quaternion Conversion Lab, към началото'],
  'nav.label': ['Sections', 'Раздели'],
  'nav.learn': ['Learn', 'Учене'],
  'nav.convert': ['Convert', 'Преобразуване'],
  'nav.experiment': ['Experiment', 'Експеримент'],
  'nav.findings': ['Findings', 'Изводи'],
  'a11y.more': ['More: reading level, presentation mode', 'Още: ниво на четене, режим на презентация'],
  'a11y.github': ['Source code on GitHub', 'Изходен код в GitHub'],
  'a11y.present': ['Presentation mode', 'Режим на презентация'],
  'a11y.theme': ['Switch light / dark theme', 'Светла / тъмна тема'],
  'a11y.theme2': ['Switch theme', 'Смяна на темата'],
  'hero.eyebrow': ['00 · Introduction', '00 · Въведение'],
  'hero.print': [
    'Results of a numerical comparison of three rules for choosing the first quaternion component when converting a rotation matrix to a quaternion. Theory, converter and source code: see the website.',
    'Резултати от числено сравнение на три правила за избор на първия компонент на кватерниона при преобразуване на матрица на завъртане. Теорията, интерактивното преобразуване и изходният код са в уебсайта.',
  ],
  'hero.title': ['Quaternion Conversion Lab', 'Quaternion Conversion Lab'],
  'hero.sub': [
    'Understanding and comparing numerical methods for converting rotation matrices into unit quaternions.',
    'Разбиране и сравнение на числените методи за преобразуване на матрици на завъртане в единични кватерниони.',
  ],
  'hero.lede2': [
    'Converting a direction cosine matrix (DCM) into a quaternion computes one component first and divides by it to get the other three. Which component to start from decides the numerical stability: a starting component close to zero magnifies rounding errors, and at zero the conversion fails.',
    'Преобразуването на матрица на насочващите косинуси (DCM) в кватернион изчислява първо един компонент и дели на него, за да получи другите три. От това кой компонент е първи зависи числената устойчивост: първи компонент близо до нула усилва грешките от закръгляне, а при нула преобразуването се проваля.',
  ],
  'hero.lede3': [
    'Three selection rules are implemented and compared by how often they choose each component, how accurate the result is and how long the conversion takes.',
    'Реализирани са три правила за избор, които се сравняват по това колко често избират всеки компонент, колко точен е резултатът и колко време отнема преобразуването.',
  ],
  'hero.how': ['Start with the mathematics', 'Започнете с математиката'],
  'hero.convert': ['Convert a matrix', 'Преобразувай матрица'],
  'hero.algorithms': ['Explore the algorithms', 'Разгледайте алгоритмите'],
  'hero.run': ['Run the experiment', 'Пуснете експеримента'],
  'section.theory': ['Mathematical background', 'Математически основи'],
  'section.algorithms': ['Conversion algorithms', 'Алгоритми за преобразуване'],
  'section.converter': ['Convert a matrix, step by step', 'Преобразувайте матрица стъпка по стъпка'],
  'section.experiment': ['Numerical experiment', 'Числен експеримент'],
  'section.findings': ['Conclusions', 'Изводи'],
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
