import { tex } from '../util/tex';
import { L } from '../i18n';

/**
 * The problem: the one question the lab is about, why it matters and the questions the sections after it answer.
 * Everything else on the page either answers these questions or is marked as beyond them.
 */

const card = (n: string, title: string, body: string) =>
  `<article class="card problem-card"><p class="problem-card__n">${n}</p><h3>${title}</h3><p>${body}</p></article>`;

export function renderProblem(): string {
  return `
  <p class="section-lede">${L(
    `A rotation matrix holds nine numbers; the quaternion of the same rotation holds four. Getting the four back always
    goes the same way: compute one component from the diagonal of the matrix, then divide by it to get the other three.
    <strong>Which component to compute first is the only real choice in the conversion</strong>, and it is what this lab
    is about.`,
    `Матрицата на завъртане съдържа девет числа, а кватернионът на същото завъртане — четири. Връщането към четирите
    винаги минава по един и същ път: един компонент се изчислява от диагонала на матрицата, после другите три се делят на
    него. <strong>Кой компонент да се изчисли първи е единственият истински избор в преобразуването</strong> и темата
    на тази лаборатория.`,
  )}</p>

  <div class="grid-3 problem">
    ${card(
      '1',
      L('Any of the four can go first', 'Всеки от четирите може да е първи'),
      L(
        `The diagonal gives each of ${tex('q_1, q_2, q_3, q_4')} through its square. In exact arithmetic every choice
        gives the same rotation.`,
        `Диагоналът дава всеки от ${tex('q_1, q_2, q_3, q_4')} чрез квадрата му. При точна аритметика всеки избор дава
        едно и също завъртане.`,
      ),
    )}
    ${card(
      '2',
      L('A small first component fails', 'Малък първи компонент проваля'),
      L(
        `The other three are divided by it. The textbook formula always starts from ${tex('q_4 = \\cos(\\theta/2)')},
        which is <strong>zero for every half turn</strong>, 180° about any axis, and small near one: the division then
        fails or magnifies rounding errors.`,
        `Другите три се делят на него. Формулата от учебниците винаги започва от ${tex('q_4 = \\cos(\\theta/2)')}, а той
        е <strong>нула при всеки половин оборот</strong>, 180° около коя да е ос, и малък близо до такъв: тогава
        деленето е невъзможно или усилва грешките от закръгляне.`,
      ),
    )}
    ${card(
      '3',
      L('Start from the largest', 'Започнете от най-големия'),
      L(
        `The four squares add up to 1, so the largest component is at least ½ and never small. Three published rules find
        a large one in different ways.`,
        `Четирите квадрата дават сбор 1, така че най-големият компонент е поне ½ и никога не е малък. Три публикувани
        правила намират голям компонент по различен начин.`,
      ),
    )}
  </div>

  <h3 class="subhead" id="p-questions">${L('What the lab answers', 'На какво отговаря лабораторията')}</h3>
  <ol class="questions">
    <li>${L(
      `<strong>How much does always starting from ${tex('q_4')} cost?</strong> Error against the size of ${tex('q_4')}, in double and single precision. <a href="#x-stability">Accuracy</a>`,
      `<strong>Колко струва постоянното започване от ${tex('q_4')}?</strong> Грешката според големината на ${tex('q_4')}, с двойна и единична точност. <a href="#x-stability">Точност</a>`,
    )}</li>
    <li>${L(
      `<strong>How do the three rules choose, and do they ever pick a small component?</strong> <a href="#algorithms">The rules</a>, and the <a href="#converter">converter</a> to try any matrix.`,
      `<strong>Как избират трите правила и избират ли някога малък компонент?</strong> <a href="#algorithms">Правилата</a> и <a href="#converter">преобразувателят</a>, за да опитате всяка матрица.`,
    )}</li>
    <li>${L(
      `<strong>What does each rule cost?</strong> Tests per matrix and time, on a million random rotations. <a href="#x-run">Experiment</a>`,
      `<strong>Колко струва всяко правило?</strong> Проверки на матрица и време, върху милион случайни завъртания. <a href="#x-run">Експеримент</a>`,
    )}</li>
  </ol>
  <p class="problem__then">${L(
    `<a href="#findings">Findings</a> answers all three. <a href="#beyond">Beyond the main question</a>, after it,
    collects the rest: more mathematics, noisy matrices, sign jumps in a sequence and the cost model. Useful, but not needed for the answer.`,
    `<a href="#findings">„Изводи“</a> отговаря и на трите. <a href="#beyond">„Отвъд основния въпрос“</a>, след него,
    събира останалото: още математика, матрици с шум, скокове на знака в поредица и модела на цената. Полезно, но не е
    нужно за отговора.`,
  )}</p>`;
}
