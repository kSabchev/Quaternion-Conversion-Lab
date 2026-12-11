import { L, onLangChange } from '../i18n';
import type { RunResult } from '../worker/protocol';
import { $ } from '../util/dom';
import { fmtPct } from '../util/format';

/**
 * "Predict, then run": four short questions, open at the start of the experiment. Picking an option reveals whether it
 * was right and why; after a run, each question also shows the measured value.
 */

interface Question {
  id: string;
  ask: () => string;
  options: () => string[];
  correct: number;
  why: () => string;
  /** The value a run measures; absent for the plain questions, which need no run. */
  measured?: (r: RunResult) => string;
}

const QUESTIONS: Question[] = [
  // Two questions anyone can answer, before the four that need the algorithms section.
  {
    id: 'divide',
    ask: () =>
      L(
        'To finish a calculation you must divide by one of four numbers. Which one is the safest to divide by?',
        'За да завършите сметка, трябва да разделите на едно от четири числа. На кое е най-безопасно да се дели?',
      ),
    options: () =>
      L(
        'Whichever comes first|The biggest|The smallest|It makes no difference',
        'Което е първо|Най-голямото|Най-малкото|Няма значение',
      ).split('|'),
    correct: 1,
    why: () =>
      L(
        'Dividing by a tiny number turns tiny rounding errors into big ones. Of the four numbers in a quaternion, the biggest is never below one half.',
        'Делението на много малко число превръща малките грешки от закръгляне в големи. От четирите числа в кватерниона най-голямото никога не е под половина.',
      ),
  },
  {
    id: 'half',
    ask: () =>
      L(
        'A satellite turns exactly half a turn. What happens if the computer always works out q₄ first?',
        'Спътник се завърта точно на половин оборот. Какво става, ако компютърът винаги изчислява първо q₄?',
      ),
    options: () =>
      L('Nothing special|A tiny error|It divides by zero', 'Нищо особено|Малка грешка|Дели на нула').split('|'),
    correct: 2,
    why: () =>
      L(
        'At half a turn q₄ = cos 90° = 0, and the other three are divided by it. Press 180° in the demo at the top of the page.',
        'При половин оборот q₄ = cos 90° = 0, а другите три се делят на него. Натиснете 180° в демонстрацията в началото на страницата.',
      ),
  },
  {
    id: 'shepperd4',
    ask: () =>
      L(
        "What share of matrices will Shepperd's selection send to equation set 4 (q₃ first)?",
        'Какъв дял от матриците изборът на Шепърд ще изпрати към набор 4 (първо q₃)?',
      ),
    options: () => ['≈ 0 %', '≈ 25 %', '≈ 50 %', '≈ 69 %'],
    correct: 1,
    why: () =>
      L(
        'Shepperd picks the largest component, and for a uniformly random rotation each of the four is the largest equally often.',
        'Шепърд избира най-големия компонент, а при равномерно случайно завъртане всеки от четирите е най-голям еднакво често.',
      ),
    measured: (r) => fmtPct(r.methods.shepperd.counts[4] / r.n),
  },
  {
    id: 'norm-top',
    ask: () =>
      L(
        'With k = 0.25, which equation set will the norm constraint pick most often?',
        'При k = 0.25 кой набор уравнения ще избира най-често ограничението по норма?',
      ),
    options: () =>
      L('Set 1 (q₄)|Set 2 (q₁)|Set 3 (q₂)|All equally', 'Набор 1 (q₄)|Набор 2 (q₁)|Набор 3 (q₂)|Всички еднакво').split(
        '|',
      ),
    correct: 0,
    why: () =>
      L(
        'It tests set 1 first and accepts it whenever |q₄| > 0.25, which is true for about 68.5 % of rotations.',
        'То проверява набор 1 първо и го приема винаги когато |q₄| > 0.25, което е вярно за около 68.5 % от завъртанията.',
      ),
    measured: (r) =>
      L(`set 1: ${fmtPct(r.methods.norm.counts[1] / r.n)}`, `набор 1: ${fmtPct(r.methods.norm.counts[1] / r.n)}`),
  },
  {
    id: 'agree',
    ask: () =>
      L(
        'How often will Shepperd and max value pick different sets?',
        'Колко често изборът на Шепърд и максималната стойност ще избират различни набори?',
      ),
    options: () =>
      L(
        'Never, except exact ties|About 1 %|About 25 %|About half the time',
        'Никога, освен при точно равенство|Около 1 %|Около 25 %|В около половината случаи',
      ).split('|'),
    correct: 0,
    why: () =>
      L(
        "Shepperd's comparisons of diagonal elements are comparisons of squared components in disguise, e.g. Tr(C) − c₁₁ = 2(q₄² − q₁²).",
        'Сравненията на Шепърд между диагоналните елементи всъщност сравняват квадратите на компонентите, напр. Tr(C) − c₁₁ = 2(q₄² − q₁²).',
      ),
    measured: (r) =>
      L(`agreement ${fmtPct(r.agreementShepperdMax, 4)}`, `съвпадение ${fmtPct(r.agreementShepperdMax, 4)}`),
  },
  {
    id: 'error',
    ask: () =>
      L(
        'How often will the norm constraint (k = 0.25) reach its "error" branch, where no set qualifies?',
        'Колко често ограничението по норма (k = 0.25) ще стига до клона „грешка“, където нито един набор не е подходящ?',
      ),
    options: () => ['0 %', '≈ 1 %', '≈ 6 %', '≈ 25 %'],
    correct: 0,
    why: () =>
      L(
        'The four terms 4q² always sum to 4, so at least one is ≥ 1 > k. The error branch can only happen for k ≥ 1.',
        'Четирите члена 4q² винаги дават сума 4, така че поне един е ≥ 1 > k. Клонът „грешка“ е възможен само при k ≥ 1.',
      ),
    measured: (r) => fmtPct(r.methods.norm.counts[0] / r.n),
  },
];

const picked = new Map<string, number>();
let lastRun: RunResult | null = null;

function render(): void {
  $('#quiz-body').innerHTML = `
    <p class="muted">${L(
      'Guess first. The first two need no mathematics; for the other four, press Run below and each answer shows here next to what was measured.',
      'Първо познайте. Първите два не изискват математика; за другите четири натиснете „Пуснете“ по-долу и всеки отговор се показва тук до измереното.',
    )}</p>
    <ol class="quiz__list">
      ${QUESTIONS.map((q) => {
        const choice = picked.get(q.id);
        const answered = choice !== undefined;
        return `<li class="quiz__q" data-q="${q.id}">
          <p class="quiz__ask">${q.ask()}</p>
          <div class="quiz__options" role="group" aria-label="${L('Answers', 'Отговори')}">
            ${q
              .options()
              .map((o, i) => {
                const cls = !answered ? '' : i === q.correct ? 'is-correct' : i === choice ? 'is-wrong' : '';
                return `<button type="button" class="quiz__opt ${cls}" data-q="${q.id}" data-opt="${i}" aria-pressed="${choice === i}">${o}</button>`;
              })
              .join('')}
          </div>
          ${
            answered
              ? `<p class="quiz__why" role="status"><strong>${choice === q.correct ? L('Right.', 'Вярно.') : L('Not quite.', 'Не съвсем.')}</strong> ${q.why()}</p>`
              : ''
          }
          ${
            lastRun && q.measured
              ? `<p class="quiz__measured">${L('Measured on the last run', 'Измерено при последното пускане')}: <strong>${q.measured(lastRun)}</strong>${
                  q.id !== 'shepperd4' && q.id !== 'agree' && lastRun.k !== 0.25 ? ` (k = ${lastRun.k})` : ''
                }</p>`
              : ''
          }
        </li>`;
      }).join('')}
    </ol>`;
}

/** Shown open at the start of the experiment: guessing first is what makes the run worth watching. */
function renderPanel(): void {
  $('#quiz').innerHTML = `<section class="card quiz-card" aria-labelledby="quiz-title">
    <h3 id="quiz-title">${L('Predict, then run: six quick questions', 'Предскажете, после пуснете: шест кратки въпроса')}</h3>
    <div id="quiz-body" class="quiz"></div>
  </section>`;
  render();
}

export function mountQuiz(): void {
  renderPanel();
  $('#quiz').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-opt]');
    if (!b) return;
    picked.set(b.dataset.q!, Number(b.dataset.opt));
    render();
    $(`#quiz [data-q="${b.dataset.q}"][data-opt="${b.dataset.opt}"]`).focus();
  });
  onLangChange(renderPanel);
}

export function showQuizResults(r: RunResult): void {
  lastRun = r;
  render();
}
