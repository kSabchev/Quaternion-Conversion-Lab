import { dtex, tex } from '../util/tex';
import { L } from '../i18n';
import { term } from '../ui/glossary';
import { extra } from '../ui/extra';
import { MIN, eqRow, prose, row, sub } from './markup';

/** Section 01, Mathematical background: quaternions, the rotation matrix, the conventions and their pitfalls. */

function plainWordsPanel(): string {
  return extra(
    'basic',
    L('In plain words: what a quaternion is', 'С прости думи: какво е кватернион'),
    L(
      `<p>Every rotation in 3D can be described as <em>one turn by an angle ${tex('\\theta')} about one axis</em>. A quaternion
      stores exactly that, in four numbers:</p>
      <ul>
        <li>${tex('q_4 = \\cos(\\theta/2)')} says <strong>how far</strong> to turn: 1 for no turn, 0 for half a turn (180°);</li>
        <li>${tex('(q_1, q_2, q_3)')} points along the <strong>axis</strong>, scaled by ${tex('\\sin(\\theta/2)')}.</li>
      </ul>
      <p>The four numbers always have length 1. Going from the 3×3 matrix back to these four numbers means taking one square
      root and three divisions, and dividing by a number near zero is where it can go wrong. The <a href="#converter">converter</a> turns a small satellite to any matrix you enter and shows the four numbers.</p>`,
      `<p>Всяко завъртане в 3D може да се опише като <em>едно завъртане на ъгъл ${tex('\\theta')} около една ос</em>.
      Кватернионът съхранява точно това в четири числа:</p>
      <ul>
        <li>${tex('q_4 = \\cos(\\theta/2)')} казва <strong>колко</strong> да се завърти: 1 без завъртане, 0 за половин оборот (180°);</li>
        <li>${tex('(q_1, q_2, q_3)')} сочи по <strong>оста</strong>, умножена по ${tex('\\sin(\\theta/2)')}.</li>
      </ul>
      <p>Четирите числа винаги имат дължина 1. Връщането от матрицата 3×3 към тях изисква един корен квадратен и три деления,
      а деленето на число близо до нула е мястото, където нещата могат да се объркат. <a href="#converter">Преобразувателят</a> завърта малък спътник според въведената матрица и показва четирите числа.</p>`,
    ),
    { meta: `1 ${MIN()}` },
  );
}

/** A worked passive/active example and the common pitfalls, in one panel under the conventions. */
function conventionsPanel(): string {
  return extra(
    'basic',
    L('Conventions in practice: an example and common pitfalls', 'Конвенциите на практика: пример и чести грешки'),
    `<h4>${L('Passive or active matrix: an example', 'Пасивна или активна матрица: пример')}</h4>
    ${L(
      `<p>${tex('C')} transforms <em>coordinates</em> (a ${term('passive', 'passive')} matrix): ${tex('C\\mathbf{r} = q^{-1}\\mathbf{r}\\,q')}
      gives the components of ${tex('\\mathbf{r}')} in a frame rotated by ${tex('q')}. Rotating the vector itself,
      ${tex('q\\,\\mathbf{r}\\,q^{-1}')}, uses the transpose: ${tex('C^{\\mathsf T}\\mathbf{r}')}.
      For example, ${tex('\\mathbf{p}_1 = (1.5, 1, 2.5)')} rotated by 60° about ${tex('\\mathbf{r} = (0.6275,\\ 0.4394,\\ 0.6428)')} gives
      ${tex("C^{\\mathsf T}\\mathbf{p}_1 = (2.082,\\ 0.633,\\ 2.183) = \\mathbf{p}_1'")}. Both matrices have the same diagonal, so
      the choice of first component is the same for either convention.</p>`,
      `<p>${tex('C')} преобразува <em>координати</em> (${term('passive', 'пасивна')} матрица): ${tex('C\\mathbf{r} = q^{-1}\\mathbf{r}\\,q')}
      дава компонентите на ${tex('\\mathbf{r}')} в система, завъртяна с ${tex('q')}. Завъртането на самия вектор,
      ${tex('q\\,\\mathbf{r}\\,q^{-1}')}, използва транспонираната матрица: ${tex('C^{\\mathsf T}\\mathbf{r}')}.
      Например ${tex('\\mathbf{p}_1 = (1.5, 1, 2.5)')}, завъртян на 60° около ${tex('\\mathbf{r} = (0.6275,\\ 0.4394,\\ 0.6428)')}, дава
      ${tex("C^{\\mathsf T}\\mathbf{p}_1 = (2.082,\\ 0.633,\\ 2.183) = \\mathbf{p}_1'")}. Двете матрици имат един и същ диагонал,
      затова изборът на първи компонент е еднакъв и при двете конвенции.</p>`,
    )}
    <h4>${L('Common pitfalls', 'Чести грешки')}</h4>
    ${pitfallsList()}`,
  );
}

function pitfallsList(): string {
  return L(
    `<ul class="pitfalls">
        <li><strong>Scalar first or last?</strong> This site and SciPy store ${tex('q')} scalar-last, ${tex('(q_1, q_2, q_3, q_4)')}.
          So do Unity and ROS messages, as ${tex('(x, y, z, w)')}. Eigen's constructor, MATLAB and many papers put the scalar
          first, ${tex('(w, x, y, z)')}. Mixing the two gives a valid-looking but wrong rotation.</li>
        <li><strong>Passive or active matrix?</strong> Eq. (4) is passive: it changes coordinates. Rotating a vector uses its
          transpose. SciPy's ${tex('\\texttt{as\\_matrix()}')} returns the active one. The diagonal is the same, so the choice
          of pivot does not change, but the recovered ${tex('q')} is conjugated if you mix them.</li>
        <li><strong>Ties are not rare in practice.</strong> For random rotations they have probability zero, but sensor
          mounting matrices are often exact 90° rotations, which tie exactly. Max value and Shepperd then pick different sets:
          both quaternions are correct, but two implementations compared in a regression test will disagree.</li>
        <li><strong>Pivot from its term.</strong> With ${tex('T = 4q^2')} the pivot is ${tex('\\sqrt{T}/2')}. Writing
          ${tex('T/4')} instead is an easy slip in pseudocode: it gives ${tex('q^2')}, not ${tex('q')}.</li>
        <li><strong>One wrong matrix element.</strong> A copied DCM formula with, say, ${tex('c_{23} = 2q_3q_1 + 2q_4q_1')}
          instead of ${tex('2(q_2q_3 + q_4q_1)')} still looks plausible, but eqs. (10) and (15) then fail. Checking
          ${tex('C^{\\mathsf T}C = I')} for a few random quaternions catches it.</li>
      </ul>`,
    `<ul class="pitfalls">
        <li><strong>Скаларът първи или последен?</strong> Този сайт и SciPy пазят ${tex('q')} със скалара накрая,
          ${tex('(q_1, q_2, q_3, q_4)')}. Така правят и Unity и съобщенията в ROS, като ${tex('(x, y, z, w)')}. Конструкторът
          на Eigen, MATLAB и много статии слагат скалара първи, ${tex('(w, x, y, z)')}. Смесването на двете дава завъртане,
          което изглежда валидно, но е грешно.</li>
        <li><strong>Пасивна или активна матрица?</strong> Ур. (4) е пасивна: тя сменя координатите. Завъртането на вектор
          използва транспонираната ѝ. ${tex('\\texttt{as\\_matrix()}')} в SciPy връща активната. Диагоналът е същият, така че
          изборът на опорен компонент не се променя, но възстановеният ${tex('q')} е спрегнат, ако двете се смесят.</li>
        <li><strong>Равенствата не са редки на практика.</strong> При случайни завъртания имат вероятност нула, но матриците
          за монтаж на сензори често са точни завъртания на 90°, които дават точно равенство. Тогава максималната стойност и
          Шепърд избират различни набори: и двата кватерниона са верни, но две реализации, сравнявани в регресионен тест,
          ще се различават.</li>
        <li><strong>Опорният компонент от члена.</strong> При ${tex('T = 4q^2')} опорният компонент е ${tex('\\sqrt{T}/2')}.
          Записът ${tex('T/4')} е лесна грешка в псевдокод: той дава ${tex('q^2')}, а не ${tex('q')}.</li>
        <li><strong>Един грешен елемент на матрицата.</strong> Преписана формула с, например, ${tex('c_{23} = 2q_3q_1 + 2q_4q_1')}
          вместо ${tex('2(q_2q_3 + q_4q_1)')} изглежда правдоподобно, но тогава ур. (10) и (15) не са изпълнени. Проверката
          ${tex('C^{\\mathsf T}C = I')} за няколко случайни кватерниона я открива.</li>
      </ul>`,
  );
}

function conventionsCard(): string {
  return `
  <div class="card conventions" id="conventions">
    <dl>
      ${row(
        L('Quaternion order', 'Ред на компонентите'),
        L(
          `Scalar last: ${tex('q = (q_1, q_2, q_3, q_4) = (x, y, z, w)')}, with ${tex('q_4 = \\cos(\\theta/2)')}. Eigen,
          MATLAB and many papers put the scalar first, ${tex('(w, x, y, z)')}.`,
          `Скаларът накрая: ${tex('q = (q_1, q_2, q_3, q_4) = (x, y, z, w)')}, като ${tex('q_4 = \\cos(\\theta/2)')}.
          Eigen, MATLAB и много статии слагат скалара първи, ${tex('(w, x, y, z)')}.`,
        ),
      )}
      ${row(
        L('Multiplication', 'Умножение'),
        L(
          `Hamilton: ${tex('i^2 = j^2 = k^2 = ijk = -1')}, so ${tex('ij = k')}. The JPL convention uses ${tex('ij = -k')};
          its quaternion for the same matrix is the conjugate.`,
          `На Хамилтън: ${tex('i^2 = j^2 = k^2 = ijk = -1')}, така че ${tex('ij = k')}. Конвенцията на JPL използва
          ${tex('ij = -k')}; нейният кватернион за същата матрица е спрегнатият.`,
        ),
      )}
      ${row(
        L('Passive, not active', 'Пасивна, не активна'),
        L(
          `${tex('C')} changes <em>coordinates</em>: the same vector, seen from a rotated frame,
          ${tex('C\\mathbf{r} = q^{-1}\\mathbf{r}\\,q')}. An active matrix moves the vector instead,
          ${tex('q\\,\\mathbf{r}\\,q^{-1} = C^{\\mathsf T}\\mathbf{r}')}. SciPy's ${tex('\\texttt{as\\_matrix()}')} is active.`,
          `${tex('C')} сменя <em>координатите</em>: същият вектор, гледан от завъртяна система,
          ${tex('C\\mathbf{r} = q^{-1}\\mathbf{r}\\,q')}. Активната матрица вместо това премества вектора,
          ${tex('q\\,\\mathbf{r}\\,q^{-1} = C^{\\mathsf T}\\mathbf{r}')}. ${tex('\\texttt{as\\_matrix()}')} в SciPy е активна.`,
        ),
      )}
      ${row(
        L('Direction', 'Посока'),
        L(
          `Inertial to body: ${tex('\\mathbf{r}_B = C\\,\\mathbf{r}_I')} gives the body-frame coordinates of a vector known in the
          reference (inertial) frame. Body to inertial is the transpose, ${tex('\\mathbf{r}_I = C^{\\mathsf T}\\mathbf{r}_B')}.`,
          `От инерциалната система към тялото: ${tex('\\mathbf{r}_B = C\\,\\mathbf{r}_I')} дава координатите в системата на
          тялото на вектор, известен в отправната (инерциалната) система. Обратната посока е транспонираната,
          ${tex('\\mathbf{r}_I = C^{\\mathsf T}\\mathbf{r}_B')}.`,
        ),
      )}
      ${row(
        L('Storage', 'Съхранение'),
        L(
          `${tex('c_{mn}')} is row ${tex('m')}, column ${tex('n')}. Matrices are entered and stored row by row:
          ${tex('[c_{11}, c_{12}, c_{13}, c_{21}, \\dots, c_{33}]')}.`,
          `${tex('c_{mn}')} е ред ${tex('m')}, стълб ${tex('n')}. Матриците се въвеждат и пазят ред по ред:
          ${tex('[c_{11}, c_{12}, c_{13}, c_{21}, \\dots, c_{33}]')}.`,
        ),
      )}
      ${row(
        L('Precision', 'Точност'),
        L(
          'Double precision (float64), except where a chart says single (float32).',
          'Двойна точност (float64), освен където графиката казва единична (float32).',
        ),
      )}
    </dl>
    <p class="muted conventions__foot">${L(
      `None of these choices changes which component is picked first. The selection rules read only the diagonal of
      ${tex('C')}, and the diagonal is the same for ${tex('C')} and ${tex('C^{\\mathsf T}')}, for a quaternion and its
      conjugate, and for either storage order. They do change the formulas of the other three components, which is why
      a mixed-up convention gives a valid-looking but wrong rotation.`,
      `Нито един от тези избори не променя кой компонент се избира първи. Правилата за избор четат само диагонала на
      ${tex('C')}, а той е един и същ за ${tex('C')} и ${tex('C^{\\mathsf T}')}, за кватерниона и спрегнатия му и за
      двата реда на съхранение. Те обаче променят формулите за другите три компонента, затова смесените конвенции
      дават завъртане, което изглежда валидно, но е грешно.`,
    )}</p>
  </div>`;
}

const DCM_TEX = `C = \\begin{bmatrix}
    q_4^2 + q_1^2 - q_2^2 - q_3^2 & 2(q_1q_2 + q_4q_3) & 2(q_1q_3 - q_4q_2) \\\\
    2(q_1q_2 - q_4q_3) & q_4^2 - q_1^2 + q_2^2 - q_3^2 & 2(q_2q_3 + q_4q_1) \\\\
    2(q_1q_3 + q_4q_2) & 2(q_2q_3 - q_4q_1) & q_4^2 - q_1^2 - q_2^2 + q_3^2
  \\end{bmatrix}`;

export function renderBackground(): string {
  return `
  <p class="section-lede">${L(
    'Only what the conversion needs: the quaternion, its matrix, the properties of that matrix, the sign ambiguity and the conventions. Equations are numbered (1)–(15) across this section and the next.',
    'Само необходимото за преобразуването: кватернионът, матрицата му, свойствата на тази матрица, нееднозначността на знака и конвенциите. Уравненията са номерирани (1)–(15) в този и в следващия раздел.',
  )}</p>

  ${sub('f-quaternions', '1', 'Quaternions and the unit constraint', 'Кватерниони и условието за единична дължина')}
  ${prose(
    `A rotation by angle ${tex('\\theta')} about the unit axis ${tex('\\mathbf{r} = (x_0, y_0, z_0)')} is the unit
    ${term('quaternion', 'quaternion')}`,
    `Завъртане на ъгъл ${tex('\\theta')} около единичната ос ${tex('\\mathbf{r} = (x_0, y_0, z_0)')} е единичният
    ${term('quaternion', 'кватернион')}`,
  )}
  <div class="eq-block">
    ${eqRow('q = \\cos\\tfrac{\\theta}{2} + \\sin\\tfrac{\\theta}{2}\\,(x_0 i + y_0 j + z_0 k)', '1')}
    ${eqRow('q = q_4 + q_1 i + q_2 j + q_3 k', '2')}
    ${eqRow('q_1^2 + q_2^2 + q_3^2 + q_4^2 = 1', '3')}
  </div>
  ${prose(
    `${tex('q_4')} is the ${term('scalar', 'scalar part')} and sets the angle; ${tex('(q_1, q_2, q_3)')} is the vector part
    and points along the axis. Eq. (3), the unit constraint, is what later guarantees that at least one component is
    large.`,
    `${tex('q_4')} е ${term('scalar', 'скаларната част')} и задава ъгъла; ${tex('(q_1, q_2, q_3)')} е векторната част и
    сочи по оста. Ур. (3), условието за единична дължина, по-късно гарантира, че поне един компонент е голям.`,
  )}
  <div class="extras-stack">${plainWordsPanel()}</div>

  ${sub('f-dcm', '2', 'From quaternion to rotation matrix', 'От кватерниона към матрицата на завъртане')}
  ${prose(
    `The quaternion gives the ${term('dcm', 'direction cosine matrix (DCM)')} directly:`,
    `Кватернионът дава ${term('dcm', 'матрицата на направляващите косинуси (DCM)')} директно:`,
  )}
  <div class="eq-block">${eqRow(DCM_TEX, '4')}</div>
  ${prose(
    `Every element is a sum of products of two components. The diagonal contains only <em>squares</em>; the off-diagonal
    elements contain <em>products of pairs</em>. Going from ${tex('q')} to ${tex('C')} is this one formula. Going back
    means undoing it, which is the subject of <a href="#algorithms">Conversion algorithms</a>.`,
    `Всеки елемент е сбор от произведения на два компонента. Диагоналът съдържа само <em>квадрати</em>, а
    извъндиагоналните елементи — <em>произведения на двойки</em>. Преходът от ${tex('q')} към ${tex('C')} е тази една
    формула. Обратният преход означава тя да се „развие“, което е темата на <a href="#algorithms">„Алгоритми за преобразуване“</a>.`,
  )}

  ${sub('f-matrices', '3', 'Properties of a rotation matrix', 'Свойства на матрицата на завъртане')}
  ${prose(
    `The columns of ${tex('C')} are unit vectors at right angles to each other, and ${tex('C')} does not mirror space:`,
    `Стълбовете на ${tex('C')} са единични вектори, перпендикулярни един на друг, и ${tex('C')} не отразява
    пространството огледално:`,
  )}
  <div class="eq-block">${dtex('C^{\\mathsf T} C = I, \\qquad \\det C = +1, \\qquad \\operatorname{Tr}(C) = 1 + 2\\cos\\theta')}</div>
  ${prose(
    `Nine numbers, three degrees of freedom. A matrix from sensors, from integrating angular rates or from rounded values
    meets these conditions only approximately. Two numbers measure how far it is from a rotation (the
    ${term('orthogonality', 'orthogonality error')} and the determinant error); both are about ${tex('10^{-16}')} for a
    rotation computed in double precision:`,
    `Девет числа, три степени на свобода. Матрица от сензори, от интегриране на ъглови скорости или със закръглени
    стойности изпълнява тези условия само приблизително. Две числа измерват колко е далеч от завъртане
    (${term('orthogonality', 'грешката на ортогоналност')} и грешката на детерминантата); и двете са около
    ${tex('10^{-16}')} за завъртане, изчислено с двойна точност:`,
  )}
  <div class="eq-block">${dtex('\\varepsilon_\\text{orth} = \\lVert C^{\\mathsf T} C - I \\rVert_F, \\qquad \\varepsilon_\\text{det} = |\\det C - 1|')}</div>

  ${sub('f-ambiguity', '4', 'Sign ambiguity: q and −q', 'Нееднозначност на знака: q и −q')}
  ${prose(
    `Every element of eq. (4) is a product of two components, so changing the sign of all four changes nothing:
    ${tex('q')} and ${tex('-q')} describe the same rotation. Every rotation matrix has exactly two quaternions. This is why
    the conversion may take the first component it computes as positive, and why two methods can return opposite signs
    for the same matrix and both be right. For a sequence of attitudes the sign matters again: see <a href="#x-continuity">Quaternion continuity</a>.`,
    `Всеки елемент на ур. (4) е произведение на два компонента, така че смяната на знака и на четирите не променя
    нищо: ${tex('q')} и ${tex('-q')} описват едно и също завъртане. Всяка матрица на завъртане има точно два
    кватерниона. Затова преобразуването може да вземе първия изчислен компонент положителен и затова два метода могат
    да върнат противоположни знаци за една и съща матрица и пак и двата да са верни. За поредица от ориентации знакът
    отново има значение: вижте <a href="#x-continuity">„Непрекъснатост на кватерниона“</a>.`,
  )}

  ${sub('f-conventions', '5', 'Conventions', 'Конвенции')}
  ${prose(
    'Formulas for rotations come in several conventions. This site uses one set throughout:',
    'Формулите за завъртания съществуват в няколко конвенции. Сайтът използва навсякъде една и съща:',
  )}
  ${conventionsCard()}
  <div class="extras-stack">${conventionsPanel()}</div>
  <p class="more-math"><a href="math.html">${L(
    'Further mathematics, outside the main question: Euler angles and gimbal lock →',
    'Допълнителна математика, извън основния въпрос: ъгли на Ойлер и „заключване на кардана“ →',
  )}</a></p>`;
}
