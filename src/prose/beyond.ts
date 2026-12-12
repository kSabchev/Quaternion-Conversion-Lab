import { tex } from '../util/tex';
import { L } from '../i18n';
import { sub } from './markup';

/**
 * Beyond the main question, first part: where the conversion runs and what widely used libraries do. Every figure here
 * comes from a cited source; the speed claims stop at what the experiment on this page measures.
 */

const a = (href: string, text: string) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;

const SRC = {
  mms: 'https://ntrs.nasa.gov/api/citations/20150019870/downloads/20150019870.pdf',
  isc: 'https://www.jpl.nasa.gov/nmp/st6/TECHNOLOGY/AAS_03_003_FINAL.pdf',
  cpus: 'https://www.ee.technion.ac.il/~ran/papers/SurveySpaceProcessors.DASIA2012.pdf',
  esa: 'https://www.esa.int/Enabling_Support/Space_Engineering_Technology/Onboard_Computers_and_Data_Handling/Microprocessors',
  px4: 'https://docs.px4.io/main/en/flight_stack/controller_diagrams.html',
  meta: 'https://developers.meta.com/horizon/blog/the-latent-power-of-prediction/',
  qcom: 'https://www.qualcomm.com/news/onq/2016/06/29/keeping-virtual-world-stable-vr',
  riot: 'https://technology.riotgames.com/node/15',
  simt: 'https://cvw.cac.cornell.edu/gpu-architecture/gpu-characteristics/simt_warp',
  horn: 'https://people.csail.mit.edu/bkph/papers/Absolute_Orientation',
  ceres: 'https://ceres-solver.googlesource.com/ceres-solver/+/730aa537cde7891a4951f6554110b4619f624efd%5E%21/',
  eigen:
    'https://eigen.googlesource.com/mirror/+/366971bea41c6af940b87d79122727bfc793cdac/Eigen/src/Geometry/Quaternion.h',
  eigen1318: 'https://gitlab.com/libeigen/eigen/-/issues/1318',
  scipy: 'https://docs.scipy.org/doc/scipy/reference/generated/scipy.spatial.transform.Rotation.from_matrix.html',
  spice: 'https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/FORTRAN/spicelib/m2q.html',
  blender: 'https://lists.blender.org/pipermail/bf-blender-cvs/2022-August/177198.html',
  survey: 'https://core.ac.uk/download/288624706.pdf',
};

const tr = (cells: string[]) =>
  `<tr>${cells.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`;

function whereTable(): string {
  return `<div class="table-wrap"><table class="data data--text where">
    <thead><tr>
      <th scope="col">${L('Where', 'Къде')}</th>
      <th scope="col">${L('How often', 'Колко често')}</th>
      <th scope="col">${L('On what', 'На какво')}</th>
      <th scope="col">${L('What the choice affects', 'На какво влияе изборът')}</th>
    </tr></thead>
    <tbody>
      ${tr([
        L('Spacecraft attitude', 'Ориентация на космически апарат'),
        L(
          `Star trackers report the attitude a few times a second (0.5–4 Hz on NASA's ${a(SRC.mms, 'MMS')}); gyros are read hundreds of times a second (320 Hz on the ${a(SRC.isc, 'Inertial Stellar Compass')}).`,
          `Звездните датчици подават ориентацията няколко пъти в секунда (0.5–4 Hz при ${a(SRC.mms, 'MMS')} на НАСА); жироскопите се четат стотици пъти в секунда (320 Hz при ${a(SRC.isc, 'Inertial Stellar Compass')}).`,
        ),
        L(
          `Radiation-hardened processors: RAD750 at 133–166 MHz (${a(SRC.cpus, 'survey')}), LEON3 GR712RC at 100 MHz (${a(SRC.esa, 'ESA')}).`,
          `Радиационно устойчиви процесори: RAD750 при 133–166 MHz (${a(SRC.cpus, 'обзор')}), LEON3 GR712RC при 100 MHz (${a(SRC.esa, 'ESA')}).`,
        ),
        L(
          'Accuracy, often in single precision; a wrong attitude or a NaN goes straight into the controller.',
          'Точността, често с единична точност; грешна ориентация или NaN отиват направо в регулатора.',
        ),
      ])}
      ${tr([
        L('Drones', 'Дронове'),
        L(
          `The attitude control loops run hundreds of times a second and work in quaternions (${a(SRC.px4, 'PX4')}).`,
          `Контурите за управление на ориентацията се изпълняват стотици пъти в секунда и работят с кватерниони (${a(SRC.px4, 'PX4')}).`,
        ),
        L(
          'Microcontrollers, often with single-precision arithmetic only.',
          'Микроконтролери, често само с единична точност.',
        ),
        L('A 180° turn of the heading is an ordinary command.', 'Завой на 180° по курс е обикновена команда.'),
      ])}
      ${tr([
        L('VR and AR headsets', 'VR и AR очила'),
        L(
          `Head orientation is a quaternion updated every millisecond from the gyroscope (${a(SRC.meta, 'Meta')}); the picture must follow within about 20 ms (${a(SRC.qcom, 'Qualcomm')}).`,
          `Ориентацията на главата е кватернион, обновяван всяка милисекунда от жироскопа (${a(SRC.meta, 'Meta')}); картината трябва да я последва до около 20 ms (${a(SRC.qcom, 'Qualcomm')}).`,
        ),
        L('Mobile processors.', 'Мобилни процесори.'),
        L(
          'Camera tracking returns rotation matrices; prediction and fusion work in quaternions.',
          'Проследяването с камера връща матрици на завъртане; прогнозирането и сливането работят с кватерниони.',
        ),
      ])}
      ${tr([
        L('Games and animation', 'Игри и анимация'),
        L(
          `Animation is stored as quaternions (${a(SRC.riot, 'Riot Games')}), for every bone of every character, every frame.`,
          `Анимацията се пази като кватерниони (${a(SRC.riot, 'Riot Games')}), за всяка кост на всеки герой, във всеки кадър.`,
        ),
        L('Graphics processors and vector units.', 'Графични процесори и векторни блокове.'),
        L(
          `Branches cost more: on a GPU, threads that take different branches run one after another (${a(SRC.simt, 'SIMT')}).`,
          `Разклоненията струват повече: на графичен процесор нишките, които тръгват по различни клонове, се изпълняват една след друга (${a(SRC.simt, 'SIMT')}).`,
        ),
      ])}
      ${tr([
        L('Robotics and vision', 'Роботика и компютърно зрение'),
        L(
          `Arm kinematics give matrices, messages and optimisers use quaternions (${a(SRC.ceres, 'Ceres Solver')}); point-cloud registration can return the quaternion directly (${a(SRC.horn, 'Horn 1987')}).`,
          `Кинематиката на ръката дава матрици, а съобщенията и оптимизаторите използват кватерниони (${a(SRC.ceres, 'Ceres Solver')}); съвместяването на облаци от точки може да върне кватерниона директно (${a(SRC.horn, 'Хорн, 1987')}).`,
        ),
        L('Desktop and embedded processors.', 'Настолни и вградени процесори.'),
        L('Volume: many poses, every one converted.', 'Обемът: много пози, всяка преобразувана.'),
      ])}
    </tbody>
  </table></div>`;
}

function librariesTable(): string {
  return `<div class="table-wrap"><table class="data data--text libraries">
    <thead><tr>
      <th scope="col">${L('Library', 'Библиотека')}</th>
      <th scope="col">${L('Which component first', 'Кой компонент първи')}</th>
      <th scope="col">${L('In the terms of this site', 'С термините на този сайт')}</th>
    </tr></thead>
    <tbody>
      ${tr([
        `${a(SRC.eigen, 'Eigen')}, ${a(SRC.ceres, 'Ceres Solver')}`,
        L(
          `Shoemake's rule: ${tex('q_4')} if the trace is positive, otherwise the largest of ${tex('q_1, q_2, q_3')} (from the largest diagonal element).`,
          `Правилото на Шумейк: ${tex('q_4')}, ако следата е положителна, иначе най-големият от ${tex('q_1, q_2, q_3')} (по най-големия диагонален елемент).`,
        ),
        L(
          `The norm constraint's first test with ${tex('k = 1')}, then max value among the other three. The pivot is always at least ½.`,
          `Първата проверка на ограничението по норма с ${tex('k = 1')}, после максималната стойност сред другите три. Опорният компонент винаги е поне ½.`,
        ),
      ])}
      ${tr([
        a(SRC.scipy, 'SciPy'),
        L(
          'Markley (2008): the largest of the four candidates, then normalised; a matrix that is not quite a rotation is first orthogonalised.',
          'Маркли (2008): най-големият от четирите кандидата, после нормализиран; матрица, която не е съвсем завъртане, първо се ортогонализира.',
        ),
        L(
          `Max value plus normalisation, applied after orthogonalising; on an exact rotation the same as max value. The "Markley" estimator under <a href="#x-imperfect">Imperfect rotation matrices</a> skips the orthogonalising.`,
          `Максималната стойност плюс нормализиране, след ортогонализиране; при точно завъртане е същото като максималната стойност. Оценката „Маркли“ в <a href="#x-imperfect">„Неточни матрици на завъртане“</a> пропуска ортогонализирането.`,
        ),
      ])}
      ${tr([
        `${a(SRC.spice, 'SPICE')} (NASA NAIF)`,
        L('Always returns a scalar part of 0 or more.', 'Винаги връща скаларна част 0 или повече.'),
        L(
          `A rule for the sign of the result, not for the order: ${tex('q')} and ${tex('-q')} are the same rotation (<a href="#f-ambiguity">sign ambiguity</a>).`,
          `Правило за знака на резултата, не за реда: ${tex('q')} и ${tex('-q')} са едно и също завъртане (<a href="#f-ambiguity">нееднозначност на знака</a>).`,
        ),
      ])}
    </tbody>
  </table></div>`;
}

/** Where the conversion runs, and when its speed matters. */
export function renderWhere(): string {
  return `
  ${sub('b-where', '', 'Where the conversion runs', 'Къде работи преобразуването')}
  ${whereTable()}
  <p class="beyond__note">${L(
    `<strong>When speed matters.</strong> One conversion takes nanoseconds on a desktop processor (the
    <a href="#x-run">run</a> times it on this device), and in most programs it is not what limits the speed. It matters
    on a slow processor shared with everything else, when very many matrices are converted every second, and on
    graphics processors, where branches are expensive. Whether the order of the branches matters here is measured,
    not assumed: see the branch-prediction test under <a href="#x-selection">Selection and cost</a> after a run.
    Accuracy matters everywhere, and that is the main question.`,
    `<strong>Кога скоростта има значение.</strong> Едно преобразуване отнема наносекунди на настолен процесор
    (<a href="#x-run">пускането</a> го измерва на това устройство) и в повечето програми не то ограничава скоростта. То
    има значение на бавен процесор, споделен с всичко останало, когато всяка секунда се преобразуват много матрици, и на
    графични процесори, където разклоненията са скъпи. Дали редът на разклоненията има значение тук, се измерва, а не се
    предполага: вижте теста за предсказване на разклонения в <a href="#x-selection">„Избор и цена“</a> след пускане.
    Точността има значение навсякъде и това е основният въпрос.`,
  )}</p>`;
}

/** Which rule widely used libraries use, and what has gone wrong in practice. */
export function renderLibraries(): string {
  return `
  ${sub('b-libraries', '', 'What widely used libraries do', 'Какво правят широко използваните библиотеки')}
  ${librariesTable()}
  <p class="beyond__note">${L(
    `None of them always starts from ${tex('q_4')}. The pitfall is known in practice: Blender's matrix-to-quaternion
    code carries the comment that the trace-based formula "has bad precision if close to −1"
    (${a(SRC.blender, 'commit')}), and a trace of −1 is a half turn. A report on Eigen (${a(SRC.eigen1318, 'issue 1318')}) shows the
    other side, a matrix that is slightly off giving a quaternion that is not of length 1, which is the subject of
    <a href="#x-imperfect">Imperfect rotation matrices</a>. A ${a(SRC.survey, 'survey by Sarabandi and Thomas (2019)')}
    compares the published methods in detail: Shepperd's rule had long been regarded as the most reliable, and they found
    Cayley's factorisation more robust still, at a higher cost.`,
    `Нито една от тях не започва винаги от ${tex('q_4')}. Капанът е известен на практика: кодът на Blender за
    преобразуване на матрица в кватернион съдържа коментара, че формулата, основана на следата, „има лоша точност
    близо до −1“ (${a(SRC.blender, 'commit')}), а следа −1 е половин оборот. Доклад за Eigen (${a(SRC.eigen1318, 'issue 1318')})
    показва другата страна: леко неточна матрица дава кватернион с дължина, различна от 1, което е темата на
    <a href="#x-imperfect">„Неточни матрици на завъртане“</a>. ${a(SRC.survey, 'Обзор на Сарабанди и Томас (2019)')}
    сравнява подробно публикуваните методи: правилото на Шепърд дълго е смятано за най-надеждното, а те установяват, че
    разлагането на Кейли е още по-устойчиво, на по-висока цена.`,
  )}</p>`;
}
