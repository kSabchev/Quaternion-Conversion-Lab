import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/sections.css';

import { $ } from './util/dom';
import { L, applyStatic, onLangChange } from './i18n';
import { mountLangToggle, mountThemeToggle } from './ui/chrome';
import { mountHeroDemo } from './ui/hero';

/**
 * For everyone: the lab's question without formulas, for a reader with no mathematics: why three angles jam, the
 * Apollo "fourth gimbal", the four numbers that never jam, and the one hard step (which number to work out first)
 * with the same demo as the main page.
 */

/** Apollo Lunar Surface Journal: "Gimbal Angles, Gimbal Lock, and a Fourth Gimbal for Christmas" (quotes 105:00:30). */
const APOLLO_GIMBALS = 'https://www.nasa.gov/history/alsj/sd.html';
const HOAG_1963 = 'https://www.nasa.gov/wp-content/uploads/static/history/alsj/e-1344.htm';

const h2 = (id: string, en: string, bg: string) => `<h2 class="subhead" id="${id}">${L(en, bg)}</h2>`;
const p = (en: string, bg: string) => `<p>${L(en, bg)}</p>`;

/** The text above the demo. */
function top(): string {
  return `
  <p class="eyebrow">${L('For everyone · about five minutes, no formulas', 'За всеки · около пет минути, без формули')}</p>
  <h1 id="everyone-title" class="math-title">${L('Which way is the satellite pointing?', 'Накъде гледа спътникът?')}</h1>
  <p class="section-lede">${L(
    `A satellite, a phone and a character in a video game all have to remember which way they are facing. This page
    explains, without mathematics, the one small step this lab studies, and why getting it wrong can cost a spacecraft
    its sense of direction.`,
    `Спътникът, телефонът и героят във видеоигра трябва да помнят накъде са обърнати. Тази страница обяснява, без
    математика, единствената малка стъпка, която лабораторията изследва, и защо грешка в нея може да лиши космически
    апарат от усещането му за посока.`,
  )}</p>

  <div class="prose everyone">
  ${h2('p-angles', 'Three angles, and the moment they jam', 'Три ъгъла и мигът, в който се заклинват')}
  ${p(
    `The everyday way to describe a direction is three turns: turn left or right, tilt the nose up or down, then roll.
    It works until the nose points straight up. There, turning left and rolling do the same thing, and one of the three
    ways to move is lost. Engineers call this <em>gimbal lock</em>, after the rings (gimbals) that hold a gyroscope.`,
    `Всекидневният начин да се опише посока е с три завъртания: наляво или надясно, носът нагоре или надолу, после
    крен. Това работи, докато носът не сочи право нагоре. Там завиването наляво и кренът правят едно и също, и един от
    трите начина за движение се губи. Инженерите наричат това <em>блокиране на кардана</em>, по пръстените
    (карданите), които държат жироскопа.`,
  )}
  ${p(
    `<a href="math.html">Try it on the gimbal-lock page</a>: raise the nose to 90° and turn two of the angles together; the
    satellite does not move.`,
    `<a href="math.html">Опитайте на страницата за блокирането на кардана</a>: вдигнете носа на 90° и завъртете два от
    ъглите заедно; спътникът не помръдва.`,
  )}

  ${h2('p-apollo', 'A fourth gimbal for Christmas', 'Четвърти кардан за Коледа')}
  ${p(
    `Apollo's guidance platform hung in three gimbals. In 1963 the MIT engineers who designed it weighed adding a fourth,
    which would have removed the lock, and chose three: smaller, simpler and more reliable (<a href="${HOAG_1963}">Hoag,
    report E-1344</a>). Instead, the computer lit a warning when the platform came within 20° of the lock, and the
    crews steered around it.`,
    `Навигационната платформа на „Аполо“ висеше в три кардана. През 1963 г. инженерите от MIT, които я проектират,
    обмислят четвърти, който би премахнал блокирането, и избират три: по-малко, по-просто и по-надеждно (<a
    href="${HOAG_1963}">Хоуг, доклад E-1344</a>). Вместо това компютърът светвал предупреждение, щом платформата се
    доближи на 20° до блокирането, а екипажите го заобикаляли.`,
  )}
  <blockquote class="everyone__quote">
    <p>${L('“How about sending me a fourth gimbal for Christmas?”', '„Какво ще кажете да ми пратите четвърти кардан за Коледа?“')}</p>
    <footer>${L(
      `Michael Collins, joking from lunar orbit two hours after the Apollo 11 landing (mission time 105:00:30; <a href="${APOLLO_GIMBALS}">Apollo Lunar Surface Journal</a>)`,
      `Майкъл Колинс, на шега от лунна орбита два часа след кацането на „Аполо 11“ (време на мисията 105:00:30; <a href="${APOLLO_GIMBALS}">Apollo Lunar Surface Journal</a>)`,
    )}</footer>
  </blockquote>

  ${h2('p-four', 'Four numbers that never jam', 'Четири числа, които никога не се заклинват')}
  ${p(
    `A <em>quaternion</em> describes the same direction with four numbers instead of three angles: roughly, an axis to
    turn about and how far to turn. Four numbers have no position where they jam, which is why spacecraft, phones and
    game engines use them.`,
    `<em>Кватернионът</em> описва същата посока с четири числа вместо три ъгъла: грубо казано, ос, около която да се
    завърти, и колко. Четири числа нямат положение, в което да се заклинят, затова ги използват космическите апарати,
    телефоните и игрите.`,
  )}

  ${h2('p-first', 'The hard part: which number to work out first', 'Трудната част: кое число да се изчисли първо')}
  ${p(
    `Sensors and other programs often hand over a direction as a table of nine numbers. Getting the four numbers back is
    like a puzzle: work out one of them first, then each of the other three comes from dividing by it. If the first one
    is almost zero, dividing by it blows up the tiny rounding every computer makes, like measuring a room with a ruler
    the width of a hair.`,
    `Сензорите и другите програми често подават посоката като таблица от девет числа. Връщането към четирите числа е
    като пъзел: едното се изчислява първо, а всяко от другите три се получава с деление на него. Ако първото е почти
    нула, делението на него раздува малкото закръгляне, което прави всеки компютър, все едно стая се мери с линийка,
    широка колкото косъм.`,
  )}
  ${p(
    `The obvious choice is always the same number, the fourth. Turn the satellite towards half a turn below and watch it
    shrink.`,
    `Очевидният избор е винаги едно и също число, четвъртото. Завъртете спътника към половин оборот по-долу и вижте как
    то намалява.`,
  )}
  </div>`;
}

/** The text below the demo. */
function bottom(): string {
  return `
  <div class="prose everyone">
  ${h2('p-fix', 'The fix, and what the lab measured', 'Решението и какво измери лабораторията')}
  ${p(
    `Start from the largest of the four numbers. Their squares always add up to one, so the largest is at least half:
    there is never a hair-thin ruler. On a million random directions the lab finds that the safe rules are
    exact to the last digit everywhere, while always starting from the fourth number loses accuracy near half a turn
    and fails at it.`,
    `Започнете от най-голямото от четирите числа. Квадратите им винаги дават сбор едно, така че най-голямото е поне
    половина: никога няма линийка, тънка колкото косъм. При милион случайни посоки лабораторията установява, че
    сигурните правила са точни до последната цифра навсякъде, а постоянното започване от четвъртото число губи
    точност близо до половин оборот и се проваля при него.`,
  )}
  ${h2('p-where', 'Where this step runs', 'Къде се изпълнява тази стъпка')}
  ${p(
    `A drone works out which way it faces hundreds of times a second. A VR headset updates the direction of your head
    every thousandth of a second, so the picture follows before you notice a lag. A game turns every bone of every
    character, every frame. A satellite does it on a computer slower than an old phone, often with fewer digits than a
    desktop uses. In all of them the four numbers come back from the table of nine, and the first one has to be the
    largest.`,
    `Дронът изчислява накъде е обърнат стотици пъти в секунда. VR очилата обновяват посоката на главата ви всяка
    хилядна от секундата, за да следва картината, преди да усетите забавяне. Играта завърта всяка кост на всеки герой
    във всеки кадър. Спътникът го прави на компютър, по-бавен от стар телефон, често с по-малко цифри, отколкото
    използва настолният компютър. Навсякъде четирите числа се извличат от таблицата с девет и първото трябва да е
    най-голямото.`,
  )}
  </div>
  <p class="hero__actions">
    <a class="btn btn--primary" href="./#converter">${L('Try the converter', 'Опитайте преобразувателя')}</a>
    <a class="btn btn--ghost" href="./">${L('The full lab, with the mathematics', 'Цялата лаборатория, с математиката')}</a>
  </p>`;
}

function render(): void {
  $('#everyone-top').innerHTML = top();
  $('#everyone-bottom').innerHTML = bottom();
  document.title = L(
    'Which way is the satellite pointing? · Quaternion Conversion Lab',
    'Накъде гледа спътникът? · Quaternion Conversion Lab',
  );
}

applyStatic();
render();
mountHeroDemo(); // re-renders itself on a language switch
onLangChange(render);
mountLangToggle();
// The 3D view reads its colours from the theme, so redraw it.
mountThemeToggle(() => $('#demo-angle').dispatchEvent(new Event('input', { bubbles: true })));
