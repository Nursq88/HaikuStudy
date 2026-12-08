/* Короткие вводные к урокам: одна мысль, существующий рисунок и один пример с другими числами,
 * чтобы не подсказывать точный ответ текущего задания. */
import type { Fig, L } from './types';
import { t } from './util';

export interface Intro {
  idea: L;
  example: L;
  fig: Fig;
}

export const INTROS: Record<string, Intro> = {
  's1-l1': {
    idea: t(
      'Рама — скелет робота. Две боковины без связи разъезжаются от толчка, а поперечина (cross member) соединяет их в жёсткий прямоугольник.',
      'Рама — роботтың қаңқасы. Байланыссыз екі бүйір бөлік итерілгенде жылжып кетеді, ал көлденең арқалық (cross member) оларды қатты тіктөртбұрышқа біріктіреді.',
      'The frame is the robot’s skeleton. Two loose side rails slide apart when pushed; a cross member ties them into a stiff rectangle.',
    ),
    example: t(
      'Пример: боковины по 16 мм и поперечина 200 мм дают ширину снаружи 16 + 200 + 16 = 232 мм.',
      'Мысал: 16 мм-лік екі бүйір бөлік пен 200 мм арқалық сыртқы енін 16 + 200 + 16 = 232 мм етеді.',
      'Example: 16 mm side rails with a 200 mm cross member give an outside width of 16 + 200 + 16 = 232 mm.',
    ),
    fig: { k: 'part', p: 'crossbeam' },
  },
  's1-l2': {
    idea: t(
      'Отверстия в деталях REV идут с шагом (pitch) 8 мм, как деления линейки. Расстояние между центрами = 8 мм × число промежутков.',
      'REV бөлшектеріндегі тесіктер 8 мм қадаммен (pitch) орналасқан, сызғыштың бөліктері сияқты. Орталықтар арасы = 8 мм × аралықтар саны.',
      'Holes in REV parts sit on an 8 mm pitch, like marks on a ruler. Centre-to-centre distance = 8 mm × number of gaps.',
    ),
    example: t(
      'Пример: от 1-го до 4-го отверстия три промежутка, 3 × 8 = 24 мм.',
      'Мысал: 1-ші тесіктен 4-шіге дейін үш аралық бар, 3 × 8 = 24 мм.',
      'Example: from hole 1 to hole 4 there are three gaps, 3 × 8 = 24 mm.',
    ),
    fig: { k: 'pitch' },
  },
  's1-l3': {
    idea: t(
      'Винт M3 и гайка стягивают детали, и соединение держится трением. Один винт работает как шарнир, два винта на расстоянии держат угол.',
      'M3 бұранда мен сомын бөлшектерді тартып, қосылыс үйкеліспен ұсталады. Бір бұранда топса сияқты, бір-бірінен алшақ екі бұранда бұрышты ұстайды.',
      'An M3 screw and nut clamp the parts, and friction holds the joint. One screw acts as a hinge; two spaced screws hold the angle.',
    ),
    example: t(
      'Пример: «M3 × 8» — винт диаметром 3 мм и длиной 8 мм.',
      'Мысал: «M3 × 8» — диаметрі 3 мм, ұзындығы 8 мм бұранда.',
      'Example: “M3 × 8” means a screw 3 mm in diameter and 8 mm long.',
    ),
    fig: { k: 'screw-joint' },
  },
  's2-l1': {
    idea: t(
      'Вал (shaft) передаёт вращение колесу. Подшипник (bearing) в стенке даёт валу крутиться, не стирая металл, а стопорное кольцо (collar) держит его вдоль оси.',
      'Білік (shaft) айналуды дөңгелекке береді. Қабырғадағы мойынтірек (bearing) білікке металды үйкемей айналуға мүмкіндік береді, ал тірек сақина (collar) оны ось бойымен ұстайды.',
      'A shaft carries rotation to the wheel. A bearing in the wall lets it spin without wearing the metal, and a collar holds it in place along its axis.',
    ),
    example: t(
      'Пример: из прутка 300 мм отрезали вал 120 мм — осталось 300 − 120 = 180 мм.',
      'Мысал: 300 мм шыбықтан 120 мм білік кесілді — 300 − 120 = 180 мм қалды.',
      'Example: cut a 120 mm shaft from a 300 mm bar and 300 − 120 = 180 mm is left.',
    ),
    fig: { k: 'axle', v: 'collar' },
  },
  's2-l2': {
    idea: t(
      'Вал на одной опоре — консоль: чем дальше колесо от подшипника, тем сильнее вал гнётся. Прогиб растёт как куб вылета L³.',
      'Бір тіректегі білік — консоль: дөңгелек мойынтіректен неғұрлым алыс болса, білік соғұрлым қатты майысады. Майысу шығыңқылықтың кубы L³ ретінде өседі.',
      'A shaft on one support is a cantilever: the farther the wheel from the bearing, the more the shaft bends. Deflection grows with the cube of the overhang, L³.',
    ),
    example: t(
      'Пример: вылет стал в 3 раза больше — прогиб вырос в 3 × 3 × 3 = 27 раз. Вторая опора по другую сторону колеса убирает консоль.',
      'Мысал: шығыңқылық 3 есе өсті — майысу 3 × 3 × 3 = 27 есе өсті. Дөңгелектің екінші жағындағы тірек консольді жояды.',
      'Example: three times the overhang means 3 × 3 × 3 = 27 times the deflection. A second support on the other side of the wheel removes the cantilever.',
    ),
    fig: { k: 'axle', v: 'twosup' },
  },
  's2-l3': {
    idea: t(
      'Люфт (play) — свободный ход детали вдоль вала. Проставки (spacers) заполняют место между опорами: зазор = расстояние между опорами − ширина детали − проставки.',
      'Люфт (play) — бөлшектің білік бойымен бос жүрісі. Аралық төсемдер (spacers) тіректер арасын толтырады: саңылау = тіректер арасы − бөлшек ені − төсемдер.',
      'Play is the free travel of a part along the shaft. Spacers fill the room between supports: gap = distance between supports − part width − spacers.',
    ),
    example: t(
      'Пример: опоры в 50 мм, колесо 30 мм — нужно около 20 мм проставок, например 6 + 6 + 8 мм.',
      'Мысал: тіректер арасы 50 мм, дөңгелек 30 мм — шамамен 20 мм төсем керек, мысалы 6 + 6 + 8 мм.',
      'Example: supports 50 mm apart and a 30 mm wheel need about 20 mm of spacers, such as 6 + 6 + 8 mm.',
    ),
    fig: { k: 'part', p: 'spacers' },
  },
  's3-l1': {
    idea: t(
      'Обороты (об/мин) — как быстро крутится вал. Крутящий момент (torque) — как сильно он крутит: момент (Н·м) = сила (Н) × плечо (м).',
      'Айналым (айн/мин) — біліктің қаншалықты жылдам айналатыны. Айналдыру моменті (torque) — қаншалықты күшті айналдыратыны: момент (Н·м) = күш (Н) × иін (м).',
      'Speed (rpm) is how fast a shaft spins. Torque is how hard it turns: torque (N·m) = force (N) × arm length (m).',
    ),
    example: t(
      'Пример: груз 4 Н на рычаге 0,5 м требует 4 × 0,5 = 2 Н·м.',
      'Мысал: 0,5 м иіндегі 4 Н жүк 4 × 0,5 = 2 Н·м талап етеді.',
      'Example: a 4 N load on a 0.5 m arm needs 4 × 0.5 = 2 N·m.',
    ),
    fig: { k: 'torque-arm', arm: 0.5, force: 4 },
  },
  's3-l2': {
    idea: t(
      'Передаточное отношение = зубья ведомой ÷ зубья ведущей. Во сколько раз оно больше 1, во столько раз выход медленнее и сильнее.',
      'Беріліс қатынасы = жетектелетін тістер ÷ жетекші тістер. Ол 1-ден неше есе үлкен болса, шығыс соншалық баяу әрі күшті.',
      'Gear ratio = driven teeth ÷ driving teeth. However many times it exceeds 1, the output is that many times slower and stronger.',
    ),
    example: t(
      'Пример: мотор 200 об/мин, пара 20 → 40 зубьев. Отношение 40 ÷ 20 = 2, на выходе 200 ÷ 2 = 100 об/мин.',
      'Мысал: мотор 200 айн/мин, жұп 20 → 40 тіс. Қатынас 40 ÷ 20 = 2, шығыста 200 ÷ 2 = 100 айн/мин.',
      'Example: a 200 rpm motor with a 20 → 40 tooth pair. The ratio is 40 ÷ 20 = 2, so the output is 200 ÷ 2 = 100 rpm.',
    ),
    fig: { k: 'gears', z1: 20, z2: 40, rpm: 200 },
  },
  's3-l3': {
    idea: t(
      'Цепь и ремень передают вращение на расстояние. Отношение считают по зубьям так же, как у шестерён, а цепь должна быть натянута.',
      'Шынжыр мен белдік айналуды қашықтыққа береді. Қатынас тісті дөңгелектердегідей тістер арқылы есептеледі, ал шынжыр керілген болуы керек.',
      'Chains and belts carry rotation over a distance. The ratio is counted by teeth, just as with gears, and the chain must be kept tight.',
    ),
    example: t(
      'Пример: звёздочка 12 зубьев ведёт звёздочку 36 — выход в 36 ÷ 12 = 3 раза медленнее.',
      'Мысал: 12 тісті жұлдызша 36 тістісін айналдырады — шығыс 36 ÷ 12 = 3 есе баяу.',
      'Example: a 12-tooth sprocket drives a 36-tooth one, so the output is 36 ÷ 12 = 3 times slower.',
    ),
    fig: { k: 'chain', z1: 12, z2: 36, showOut: false },
  },
  's4-l1': {
    idea: t(
      'Колесо без проскальзывания за один оборот проезжает свою окружность: путь = π × диаметр (π ≈ 3,14).',
      'Тайғанамайтын дөңгелек бір айналымда өз шеңберінің ұзындығын жүреді: жол = π × диаметр (π ≈ 3,14).',
      'A wheel that doesn’t slip travels its own circumference per turn: distance = π × diameter (π ≈ 3.14).',
    ),
    example: t(
      'Пример: колесо 100 мм проезжает 3,14 × 100 ≈ 314 мм за оборот.',
      'Мысал: 100 мм дөңгелек бір айналымда 3,14 × 100 ≈ 314 мм жүреді.',
      'Example: a 100 mm wheel covers 3.14 × 100 ≈ 314 mm per turn.',
    ),
    fig: { k: 'wheel-roll', wheel: 100 },
  },
  's4-l2': {
    idea: t(
      'У бортового привода (tank drive) колёса одного борта крутятся вместе. Равные мощности — робот едет прямо, разница бортов задаёт поворот.',
      'Борттық жетекте (tank drive) бір борттың дөңгелектері бірге айналады. Қуаттар тең болса — робот түзу жүреді, борттар айырмасы бұрылысты береді.',
      'In a tank drive, the wheels on each side turn together. Equal power drives straight; the difference between the sides makes the turn.',
    ),
    example: t(
      'Пример: левый борт 0,6, правый 0,3 — робот едет по дуге вправо, в сторону более медленного борта.',
      'Мысал: сол борт 0,6, оң борт 0,3 — робот баяу борт жағына, оңға доғамен жүреді.',
      'Example: left 0.6, right 0.3 — the robot arcs to the right, towards the slower side.',
    ),
    fig: { k: 'tank', left: 0.6, right: 0.3 },
  },
  's4-l3': {
    idea: t(
      'Ролики Mecanum стоят под 45°. Четыре колеса вместе толкают робота в любую сторону. Мощность колеса — сумма команд вперёд f, вбок s и поворота r со своими знаками.',
      'Mecanum роликтері 45° бұрышпен орнатылған. Төрт дөңгелек бірге роботты кез келген жаққа итереді. Дөңгелек қуаты — алға f, бүйірге s және бұрылу r командаларының өз таңбаларымен қосындысы.',
      'Mecanum rollers sit at 45°. Together the four wheels push the robot in any direction. Each wheel’s power is the sum of forward f, sideways s and turn r, each with its own sign.',
    ),
    example: t(
      'Пример: f = 0,5, s = 0, r = 0 — у всех четырёх колёс 0,5, и робот едет прямо.',
      'Мысал: f = 0,5, s = 0, r = 0 — төрт дөңгелектің бәрінде 0,5, робот түзу жүреді.',
      'Example: f = 0.5, s = 0, r = 0 gives all four wheels 0.5, and the robot drives straight.',
    ),
    fig: { k: 'mecanum' },
  },
  's5-l1': {
    idea: t(
      'Мотор крутится без ограничений — для колёс и катушек. Сервопривод (servo) встаёт в заданный угол и держит его: угол = положение (0…1) × полный ход.',
      'Мотор шексіз айналады — дөңгелектер мен катушкаларға арналған. Сервожетек (servo) берілген бұрышқа тұрып, оны ұстайды: бұрыш = орын (0…1) × толық жүріс.',
      'A motor spins without limit, for wheels and spools. A servo moves to a set angle and holds it: angle = position (0…1) × full range.',
    ),
    example: t(
      'Пример: серво 180°, setPosition(0.25) — стрелка встаёт на 0,25 × 180 = 45°.',
      'Мысал: серво 180°, setPosition(0.25) — тілше 0,25 × 180 = 45°-қа тұрады.',
      'Example: a 180° servo with setPosition(0.25) points at 0.25 × 180 = 45°.',
    ),
    fig: { k: 'servo-dial', range: 180, pos: 0.25 },
  },
  's5-l2': {
    idea: t(
      'У захвата есть механический упор. Если программа просит угол за упором, серво давит в упор, гудит и греется. Открытое положение ставят с запасом по бокам элемента.',
      'Қармауыштың механикалық тірегі бар. Бағдарлама тіректен ары бұрыш сұраса, серво тірекке қысып, гуілдеп, қызады. Ашық күйді элементтің екі жағынан қор қалдырып қояды.',
      'A claw has a mechanical stop. If the program asks for an angle past it, the servo pushes into the stop, buzzes and heats up. Set the open position with room on both sides of the element.',
    ),
    example: t(
      'Пример: элемент 60 мм, пальцы раскрыты на 72 мм — запас 12 мм, по 6 мм с каждой стороны.',
      'Мысал: элемент 60 мм, саусақтар 72 мм ашылған — қор 12 мм, әр жағынан 6 мм.',
      'Example: a 60 mm element and fingers open to 72 mm leave 12 mm of room, 6 mm on each side.',
    ),
    fig: { k: 'claw', show: 'open' },
  },
  's5-l3': {
    idea: t(
      'Элемент держит трение. Сила трения (Н) = коэффициент трения μ × сила прижима (Н). Пальцы ставят немного уже элемента, чтобы он был сжат.',
      'Элементті үйкеліс ұстайды. Үйкеліс күші (Н) = үйкеліс коэффициенті μ × қысу күші (Н). Саусақтарды элементтен сәл тар қояды, сонда ол қысылады.',
      'Friction holds the element. Friction force (N) = friction coefficient μ × squeeze force (N). Fingers are set a little narrower than the element so it is squeezed.',
    ),
    example: t(
      'Пример: палец прижимает с силой 4 Н, μ = 0,5 — он даёт 0,5 × 4 = 2 Н трения.',
      'Мысал: саусақ 4 Н күшпен қысады, μ = 0,5 — ол 0,5 × 4 = 2 Н үйкеліс береді.',
      'Example: a finger squeezing with 4 N at μ = 0.5 gives 0.5 × 4 = 2 N of friction.',
    ),
    fig: { k: 'claw', show: 'both' },
  },
  's6-l1': {
    idea: t(
      'Мотор наматывает шнур на катушку (spool), и каретка едет вверх. За оборот уходит длина окружности катушки: π × диаметр.',
      'Мотор бауды катушкаға (spool) орайды, ал каретка жоғары көтеріледі. Бір айналымда катушка шеңберінің ұзындығы оралады: π × диаметр.',
      'The motor winds string onto a spool, and the carriage rises. Each turn takes up the spool’s circumference: π × diameter.',
    ),
    example: t(
      'Пример: катушка 40 мм наматывает 3,14 × 40 ≈ 126 мм шнура за оборот.',
      'Мысал: 40 мм катушка бір айналымда 3,14 × 40 ≈ 126 мм бау орайды.',
      'Example: a 40 mm spool winds 3.14 × 40 ≈ 126 mm of string per turn.',
    ),
    fig: { k: 'lift', stages: 1, travel: 300 },
  },
  's6-l2': {
    idea: t(
      'В каскадном подъёмнике (cascade) ступени выдвигаются одновременно, и каретка поднимается на сумму их ходов. Дальше механического упора тянуть нельзя.',
      'Каскадты көтергіште (cascade) сатылар бір мезгілде шығады, ал каретка олардың жүрістерінің қосындысына көтеріледі. Механикалық тіректен ары тартуға болмайды.',
      'In a cascade lift, the stages extend together, and the carriage rises by the sum of their travel. Never pull past the mechanical stop.',
    ),
    example: t(
      'Пример: 2 ступени по 120 мм поднимают каретку на 120 + 120 = 240 мм.',
      'Мысал: әрқайсысы 120 мм 2 саты каретканы 120 + 120 = 240 мм-ге көтереді.',
      'Example: two 120 mm stages lift the carriage 120 + 120 = 240 mm.',
    ),
    fig: { k: 'lift', stages: 2, travel: 120 },
  },
  's6-l3': {
    idea: t(
      'Робот опрокидывается, когда центр масс уходит за колёса. Высота общего центра масс: h = (m₁·h₁ + m₂·h₂) ÷ (m₁ + m₂), где m — массы (кг), h — высоты (см).',
      'Масса центрі дөңгелектерден асып кеткенде робот аударылады. Ортақ масса центрінің биіктігі: h = (m₁·h₁ + m₂·h₂) ÷ (m₁ + m₂), мұнда m — массалар (кг), h — биіктіктер (см).',
      'A robot tips when its centre of mass moves past the wheels. Combined centre-of-mass height: h = (m₁·h₁ + m₂·h₂) ÷ (m₁ + m₂), where m are masses (kg) and h are heights (cm).',
    ),
    example: t(
      'Пример: 8 кг на высоте 10 см и 2 кг на 50 см: (80 + 100) ÷ 10 = 18 см.',
      'Мысал: 10 см биіктіктегі 8 кг және 50 см-дегі 2 кг: (80 + 100) ÷ 10 = 18 см.',
      'Example: 8 kg at 10 cm and 2 kg at 50 cm: (80 + 100) ÷ 10 = 18 cm.',
    ),
    fig: { k: 'robot-side' },
  },
  's7-l1': {
    idea: t(
      'Control Hub — компьютер на роботе: к нему подключают моторы, серво и датчики, и на нём выполняется программа. Driver Station — устройство водителя с геймпадом.',
      'Control Hub — роботтағы компьютер: оған моторлар, сервожетектер мен датчиктер қосылады және бағдарлама сонда орындалады. Driver Station — геймпады бар жүргізуші құрылғысы.',
      'The Control Hub is the computer on the robot: motors, servos and sensors plug into it, and the program runs on it. The Driver Station is the driver’s device with the gamepad.',
    ),
    example: t(
      'Пример: серво захвата подключают в порт Servo 0, а в конфигурации дают ему имя, например «claw».',
      'Мысал: қармауыш сервосы Servo 0 портына қосылады, конфигурацияда оған ат беріледі, мысалы «claw».',
      'Example: the claw servo plugs into port Servo 0 and gets a name in the configuration, such as “claw”.',
    ),
    fig: { k: 'hub' },
  },
  's7-l2': {
    idea: t(
      'Имя устройства в коде должно буква в букву совпадать с именем в конфигурации. Энкодер (encoder) считает импульсы: путь = импульсы ÷ импульсы на оборот × π × диаметр.',
      'Кодтағы құрылғы аты конфигурациядағы атпен әріпке дейін сәйкес болуы керек. Энкодер (encoder) импульстерді санайды: жол = импульстер ÷ бір айналымдағы импульстер × π × диаметр.',
      'A device name in code must match the configuration letter for letter. An encoder counts ticks: distance = ticks ÷ ticks per revolution × π × diameter.',
    ),
    example: t(
      'Пример: 560 импульсов на оборот, колесо 100 мм. 1120 импульсов — это 2 оборота, около 628 мм.',
      'Мысал: бір айналымда 560 импульс, дөңгелек 100 мм. 1120 импульс — 2 айналым, шамамен 628 мм.',
      'Example: 560 ticks per revolution and a 100 mm wheel. 1120 ticks is 2 turns, about 628 mm.',
    ),
    fig: { k: 'code', lines: ['DcMotor arm = hardwareMap.get(', '    DcMotor.class, "arm");', '', '// config:', '//   Motor port 2: "arm"'] },
  },
  's7-l3': {
    idea: t(
      'Датчик расстояния (distance sensor) сообщает, сколько сантиметров до препятствия. Телеметрия (telemetry) выводит значения из программы на экран Driver Station.',
      'Қашықтық датчигі (distance sensor) кедергіге дейін қанша сантиметр екенін айтады. Телеметрия (telemetry) бағдарламадағы мәндерді Driver Station экранына шығарады.',
      'A distance sensor reports how many centimetres away an obstacle is. Telemetry shows values from the program on the Driver Station screen.',
    ),
    example: t(
      'Пример: «dist (cm): 42.0» — до стены 42 см. Робот, который должен встать в 10 см от стены, проедет ещё 32 см.',
      'Мысал: «dist (cm): 42.0» — қабырғаға дейін 42 см. Қабырғадан 10 см жерде тоқтауы тиіс робот тағы 32 см жүреді.',
      'Example: “dist (cm): 42.0” means 42 cm to the wall. A robot that must stop 10 cm from the wall still drives 32 cm.',
    ),
    fig: { k: 'ds', lines: ['dist (cm): 42.0', 'target (cm): 10.0', 'state: DRIVE'] },
  },
  's8-l1': {
    idea: t(
      'В TeleOp стики геймпада задают три команды: вперёд f, вбок s и поворот r. Колесо Mecanum получает их сумму со своими знаками, например FL = f + s + r.',
      'TeleOp-та геймпад стиктері үш команда береді: алға f, бүйірге s және бұрылу r. Mecanum дөңгелегі олардың өз таңбаларымен қосындысын алады, мысалы FL = f + s + r.',
      'In TeleOp the gamepad sticks set three commands: forward f, sideways s and turn r. Each Mecanum wheel gets their sum with its own signs, for example FL = f + s + r.',
    ),
    example: t(
      'Пример: если мощности вышли 1,2 и 0,6, все делят на наибольшую (1,2) — получаются 1 и 0,5.',
      'Мысал: қуаттар 1,2 және 0,6 шықса, бәрі ең үлкеніне (1,2) бөлінеді — 1 және 0,5 шығады.',
      'Example: if the powers come out as 1.2 and 0.6, divide all by the largest (1.2) to get 1 and 0.5.',
    ),
    fig: { k: 'gamepad' },
  },
  's8-l2': {
    idea: t(
      'Автономная программа (AUTO) — список блоков, которые робот выполняет по очереди без водителя. Положительный угол поворота — по часовой стрелке.',
      'Автономды бағдарлама (AUTO) — робот жүргізушісіз кезекпен орындайтын блоктар тізімі. Оң бұрылыс бұрышы — сағат тілімен.',
      'An autonomous program (AUTO) is a list of blocks the robot runs one by one with no driver. A positive turn angle is clockwise.',
    ),
    example: t(
      'Пример: «ехать 50 см», «повернуть 90°», «ехать 30 см» — робот проедет букву «Г».',
      'Мысал: «50 см жүру», «90° бұрылу», «30 см жүру» — робот «Г» әрпі бойымен жүреді.',
      'Example: “drive 50 cm”, “turn 90°”, “drive 30 cm” — the robot traces an L shape.',
    ),
    fig: { k: 'field-plan', path: [[60, 40], [60, 120], [160, 120]] },
  },
  's8-l3': {
    idea: t(
      'Ошибку ищут по фактам: что робот сделал на самом деле, что показывает телеметрия и какая строка кода объясняет разницу.',
      'Қатені деректер бойынша іздейді: робот шын мәнінде не істеді, телеметрия не көрсетеді және кодтың қай жолы айырмашылықты түсіндіреді.',
      'Find a bug from the facts: what the robot actually did, what telemetry shows, and which line of code explains the difference.',
    ),
    example: t(
      'Пример: телеметрия «claw: 0.80», а захват при этом открыт — значит, положения open и close перепутаны.',
      'Мысал: телеметрия «claw: 0.80», ал қармауыш ашық — демек, open және close күйлері шатастырылған.',
      'Example: telemetry says “claw: 0.80” while the claw is open, so the open and close positions are swapped.',
    ),
    fig: { k: 'code', lines: ['telemetry.addData("dist", d);', 'telemetry.addData("claw", claw.getPosition());', 'telemetry.update();'] },
  },
};
