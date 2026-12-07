# Источники

Факты курса сверены с официальной документацией REV DUO и FTC Docs. Ссылка на источник есть в каждом уроке («Изучить подробнее»). Все адреса ниже отвечали HTTP 200 при последней проверке, 7 декабря 2026 года.

## По урокам

| Урок | Источник |
| --- | --- |
| 1.1 Зачем нужна рама и что такое FTC; 1.2 Профили, пластины и уголки; миссия 1 | [REV DUO · Introduction to Structure](https://docs.revrobotics.com/duo-build/structure/intro) |
| 1.3 Крепёж M3 и жёсткость | [REV DUO · M3 Hardware](https://docs.revrobotics.com/duo-build/structure/m3-hardware) |
| 2.1 Шестигранный вал и подшипник; 2.3 Проставки и люфт | [REV DUO · Hex Shaft and Spacers](https://docs.revrobotics.com/duo-build/motion/intro/shaft) |
| 2.2 Две опоры и консоль; миссия 2 | [REV DUO · Supporting Motion](https://docs.revrobotics.com/duo-build/building/supporting-motion) |
| 3.1 Двигатель и крутящий момент | [REV DUO · HD Hex Motor](https://docs.revrobotics.com/duo-build/motion/motors/hd-hex-motor) |
| 3.2 Ведущая и ведомая шестерни; миссия 3 | [REV DUO · Advanced Gears](https://docs.revrobotics.com/duo-build/motion/gears/gears-advanced) |
| 3.3 Ремни, цепи и звёздочки | [REV DUO · Sprockets and Chain](https://docs.revrobotics.com/duo-build/motion/sprockets-and-chain) |
| 4.1 Сцепление колёс | [REV DUO · Wheels](https://docs.revrobotics.com/duo-build/motion/wheels) |
| 4.2 Поворот бортовым приводом | [REV DUO · Channel Drivetrain](https://docs.revrobotics.com/duo-build/channel-drivetrain-build-guide) |
| 4.3 Ролики Mecanum и боковой ход | [REV DUO · Mecanum Wheel Setup and Behavior](https://docs.revrobotics.com/duo-build/ftc-starter-kit-mecanum-drivetrain/mecanum-wheel-setup-and-behavior) |
| Миссия 4 | [REV DUO · FTC Starter Kit Mecanum Drivetrain](https://docs.revrobotics.com/duo-build/ftc-starter-kit-mecanum-drivetrain) |
| 5.1 Мотор и сервопривод | [REV DUO · Choosing an Actuator](https://docs.revrobotics.com/duo-build/motion/actuators) |
| 5.2 Поворот захвата и пределы хода | [REV DUO · Smart Robot Servo](https://docs.revrobotics.com/duo-build/motion/servos/smart-robot-servo) |
| 5.3 Удержание игрового элемента; миссия 5 | [FTC Docs · Controlling a Servo (OnBot Java)](https://ftc-docs.firstinspires.org/en/latest/programming_resources/tutorial_specific/onbot_java/controlling_a_servo/Controlling-a-Servo-%28OnBot-Java%29.html) |
| 6.1–6.3 и миссия 6 | [REV DUO · Linear Motion Kit](https://docs.revrobotics.com/duo-build/linear-motion-kit) |
| 7.1 Control Hub и Driver Station | [FTC Docs · The FTC Control System](https://ftc-docs.firstinspires.org/en/latest/programming_resources/shared/control_system_intro/The-FTC-Control-System.html) |
| 7.2 Конфигурация мотора и энкодера | [FTC Docs · Configuring a DC Motor](https://ftc-docs.firstinspires.org/en/latest/hardware_and_software_configuration/configuring/configuring_dc_motor/configuring-dc-motor.html) |
| 7.3 Датчик расстояния и телеметрия | [FTC Docs · Using Sensors (OnBot Java)](https://ftc-docs.firstinspires.org/en/latest/programming_resources/tutorial_specific/onbot_java/using_sensors/Using-Sensors-%28OnBot-Java%29.html) |
| Миссия 7 | [REV · Control Hub Basics](https://docs.revrobotics.com/duo-control/control-system-overview/control-hub-basics) |
| 8.1 Управление TeleOp; миссия 8 | [FTC SDK samples (FtcRobotController)](https://github.com/FIRST-Tech-Challenge/FtcRobotController/tree/master/FtcRobotController/src/main/java/org/firstinspires/ftc/robotcontroller/external/samples) |
| 8.2 Автономная последовательность | [FTC Docs · Blocks Programming Tutorial](https://ftc-docs.firstinspires.org/en/latest/programming_resources/blocks/Blocks-Tutorial.html) |
| 8.3 Телеметрия и поиск ошибки | [FTC Docs · Creating and Running an Op Mode (OnBot Java)](https://ftc-docs.firstinspires.org/en/latest/programming_resources/tutorial_specific/onbot_java/creating_op_modes/Creating-and-Running-an-Op-Mode-%28OnBot-Java%29.html) |

## Ключевые факты, на которые опираются задания

- **REV DUO:** шаг отверстий 8 мм, винты M3, гайки с нейлоновым кольцом и ключ 5,5 мм.
- **Валы и опоры:** шестигранный вал 5 мм, подшипники в гнёздах профиля, проставки для осевого зазора; вал лучше держать на двух опорах.
- **Энкодер:** Core Hex даёт 288 импульсов на оборот выходного вала. Путь колеса за оборот равен π·D.
- **Сервопривод:** Smart Robot Servo по умолчанию поворачивается на 270°, `setPosition` принимает число от 0 до 1. Механический упор ограничивает реальный ход.
- **Mecanum:** колёса ставятся так, что ролики сверху образуют «X». Смешивание сигналов FL = f + s + r, FR = f − s − r, BL = f − s + r, BR = f + s − r с нормировкой на максимум — как в примерах FTC SDK.
- **Геймпад:** в FTC SDK `gamepad1.left_stick_y` отрицателен при отклонении стика вперёд, поэтому в примерах пишут `-gamepad1.left_stick_y`.
- **Порядок OpMode:** INIT → START → цикл `while (opModeIsActive())`; `telemetry.update()` отправляет данные на Driver Station.
- **Имена в конфигурации** должны совпадать с именами в `hardwareMap.get(...)` с учётом регистра.

## Что сознательно упрощено

- **Размеры на рисунках учебные** (рама 420×356 мм, поперечина 324 мм, колесо 90 мм и т. п.). Они согласованы между заданиями, но не повторяют конкретную деталь каталога REV. Об этом сказано в интерфейсе стендов.
- **Передачи:** КПД не учитывается, момент считается идеальным. Рядом с результатом показана пометка о трении.
- **Прогиб консоли** растёт как куб длины (балка с нагрузкой на конце). Абсолютные значения учебные.
- **Устойчивость:** запас = полубаза − (a/g)·h центра масс. Это квазистатическая оценка без динамики подвески.
- **Симулятор поля:**
  - кинематика без проскальзывания и инерции, фиксированный шаг 1/60 с;
  - максимальная скорость 60 см/с, поворот до 120°/с;
  - поле 240×180 см, робот 40×40 см.
  - Настоящий робот едет вбок медленнее и может уводить; это написано под стендом.
- **Учебные блоки программы** упрощены. В FTC программы пишут в Blocks, OnBot Java или Android Studio, это сказано под редактором блоков.
- **Control Hub** нарисован схематично: порты и их группы верны по смыслу, но расположение не повторяет плату один в один.
