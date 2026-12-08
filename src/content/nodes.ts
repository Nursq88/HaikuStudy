/* Восемь узлов робота для экрана «Мой робот» и анимации установки. Номер узла = номер раздела. */
import type { L } from './types';
import { t } from './util';

export interface RobotNode {
  n: number;
  /** Английский термин, как на детали или в документации. */
  en: string;
  /** Одно предложение о функции узла. */
  fn: L;
  /** Конкретный результат после установки (подпись анимации). */
  result: L;
  /** Что показывает демонстрация. */
  demo: L;
  /** Куда перейти: урок или стенд мастерской. */
  link: { kind: 'lesson' | 'bench'; id: string };
}

export const NODES: RobotNode[] = [
  {
    n: 1,
    en: 'Frame (channel, cross members)',
    fn: t('Держит все узлы в одной жёсткой форме и принимает удары.', 'Барлық тораптарды бір қатты пішінде ұстап, соққыларды қабылдайды.', 'Holds every node in one stiff shape and takes the hits.'),
    result: t('Теперь боковины связаны поперечинами, и рама не складывается.', 'Енді бүйір бөліктер арқалықтармен байланысты, рама бүктелмейді.', 'Now the side rails are tied by cross members, and the frame no longer folds.'),
    demo: t('Контур показывает жёсткий прямоугольник рамы.', 'Контур раманың қатты тіктөртбұрышын көрсетеді.', 'The outline shows the frame’s stiff rectangle.'),
    link: { kind: 'lesson', id: 's1-l1' },
  },
  {
    n: 2,
    en: 'Hex shaft, bearings, collars',
    fn: t('Держит колёса на двух опорах, чтобы вал крутился свободно и не гнулся.', 'Дөңгелектерді екі тіректе ұстайды, білік еркін айналып, майыспайды.', 'Holds the wheels on two supports so the shaft spins freely and doesn’t bend.'),
    result: t('Теперь оси стоят на двух подшипниках и крутятся без люфта.', 'Енді осьтер екі мойынтіректе тұр және люфтсіз айналады.', 'Now the axles sit on two bearings and spin without play.'),
    demo: t('Оси вращаются в подшипниках.', 'Осьтер мойынтіректерде айналады.', 'The axles spin in their bearings.'),
    link: { kind: 'lesson', id: 's2-l1' },
  },
  {
    n: 3,
    en: 'Drive train (motor, gears)',
    fn: t('Мотор через пару шестерён передаёт вращение на ось колеса.', 'Мотор тісті дөңгелектер жұбы арқылы айналуды дөңгелек осіне береді.', 'The motor passes rotation to the wheel axle through a pair of gears.'),
    result: t('Теперь привод передаёт вращение на ось.', 'Енді жетек айналуды оське береді.', 'Now the drive train passes rotation to the axle.'),
    demo: t('Малая шестерня мотора крутит большую в обратную сторону.', 'Мотордың кіші тісті дөңгелегі үлкенін кері бағытта айналдырады.', 'The motor’s small gear turns the big one the opposite way.'),
    link: { kind: 'bench', id: 'gear' },
  },
  {
    n: 4,
    en: 'Mecanum wheels',
    fn: t('Четыре колеса с роликами под 45° везут робота вперёд, вбок и по кругу.', 'Роликтері 45° бұрышпен тұрған төрт дөңгелек роботты алға, бүйірге және айнала жүргізеді.', 'Four wheels with 45° rollers carry the robot forward, sideways and around.'),
    result: t('Теперь робот может ехать в любую сторону, не поворачиваясь.', 'Енді робот бұрылмай кез келген жаққа жүре алады.', 'Now the robot can drive in any direction without turning.'),
    demo: t('Колёса вращаются, ролики стоят «иксом».', 'Дөңгелектер айналады, роликтер «Х» тәрізді тұр.', 'The wheels spin; the rollers form an X.'),
    link: { kind: 'bench', id: 'mecanum' },
  },
  {
    n: 5,
    en: 'Servo claw',
    fn: t('Сервопривод сводит и разводит пальцы, чтобы взять игровой элемент.', 'Сервожетек ойын элементін алу үшін саусақтарды жақындатып, алыстатады.', 'A servo opens and closes the fingers to pick up a game element.'),
    result: t('Теперь робот может взять элемент и держать его.', 'Енді робот элементті алып, ұстай алады.', 'Now the robot can pick up an element and hold it.'),
    demo: t('Захват открывается и закрывается.', 'Қармауыш ашылып, жабылады.', 'The claw opens and closes.'),
    link: { kind: 'lesson', id: 's5-l2' },
  },
  {
    n: 6,
    en: 'Cascade lift',
    fn: t('Катушка наматывает шнур, и каретка с захватом поднимается вертикально.', 'Катушка бауды орайды, қармауышы бар каретка тік көтеріледі.', 'A spool winds the string, and the carriage with the claw rises straight up.'),
    result: t('Теперь захват поднимается на каретке до полки.', 'Енді қармауыш кареткамен сөреге дейін көтеріледі.', 'Now the claw rides the carriage up to the shelf.'),
    demo: t('Каретка поднимается и опускается.', 'Каретка көтеріліп, түседі.', 'The carriage rises and lowers.'),
    link: { kind: 'lesson', id: 's6-l1' },
  },
  {
    n: 7,
    en: 'Control Hub, distance sensor',
    fn: t('Хаб выполняет программу, раздаёт мощность моторам и читает датчик расстояния.', 'Хаб бағдарламаны орындап, моторларға қуат таратады және қашықтық датчигін оқиды.', 'The hub runs the program, powers the motors and reads the distance sensor.'),
    result: t('Теперь у робота есть мозг и глаза: хаб и датчик расстояния.', 'Енді роботтың миы мен көзі бар: хаб және қашықтық датчигі.', 'Now the robot has a brain and eyes: the hub and the distance sensor.'),
    demo: t('Подсвечен путь сигнала: хаб → моторы и датчик.', 'Сигнал жолы белгіленген: хаб → моторлар және датчик.', 'The signal path is lit: hub → motors and sensor.'),
    link: { kind: 'lesson', id: 's7-l1' },
  },
  {
    n: 8,
    en: 'Control: AUTO + TELEOP',
    fn: t('Программа AUTO и управление геймпадом оживляют всего робота.', 'AUTO бағдарламасы мен геймпадпен басқару бүкіл роботты жандандырады.', 'The AUTO program and gamepad control bring the whole robot to life.'),
    result: t('Управление активировано: робот прошёл заезд и получил штамп Haiku.', 'Басқару іске қосылды: робот заезден өтіп, Haiku мөрін алды.', 'Control is live: the robot completed the run and earned the Haiku stamp.'),
    demo: t('Каретка поднимается, захват берёт элемент.', 'Каретка көтеріледі, қармауыш элементті алады.', 'The carriage rises and the claw grabs.'),
    link: { kind: 'bench', id: 'auto' },
  },
];
