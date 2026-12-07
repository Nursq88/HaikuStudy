import type { L, Source } from './types';

export const t = (ru: string, kk: string, en: string): L => ({ ru, kk, en });

/** Проверенные главы документации (см. docs/sources.md, проверка 2026-12-07). */
export const SRC = {
  structure: { title: 'REV DUO · Introduction to Structure', url: 'https://docs.revrobotics.com/duo-build/structure/intro' },
  m3: { title: 'REV DUO · M3 Hardware', url: 'https://docs.revrobotics.com/duo-build/structure/m3-hardware' },
  shaft: { title: 'REV DUO · Hex Shaft and Spacers', url: 'https://docs.revrobotics.com/duo-build/motion/intro/shaft' },
  support: { title: 'REV DUO · Supporting Motion', url: 'https://docs.revrobotics.com/duo-build/building/supporting-motion' },
  actuators: { title: 'REV DUO · Choosing an Actuator', url: 'https://docs.revrobotics.com/duo-build/motion/actuators' },
  hdhex: { title: 'REV DUO · HD Hex Motor', url: 'https://docs.revrobotics.com/duo-build/motion/motors/hd-hex-motor' },
  gears: { title: 'REV DUO · Advanced Gears', url: 'https://docs.revrobotics.com/duo-build/motion/gears/gears-advanced' },
  chain: { title: 'REV DUO · Sprockets and Chain', url: 'https://docs.revrobotics.com/duo-build/motion/sprockets-and-chain' },
  belts: { title: 'REV DUO · Timing Belts and Pulleys', url: 'https://docs.revrobotics.com/duo-build/motion/timing-belts-and-pulleys' },
  wheels: { title: 'REV DUO · Wheels', url: 'https://docs.revrobotics.com/duo-build/motion/wheels' },
  channelDt: { title: 'REV DUO · Channel Drivetrain', url: 'https://docs.revrobotics.com/duo-build/channel-drivetrain-build-guide' },
  mecanum: { title: 'REV DUO · Mecanum Wheel Setup and Behavior', url: 'https://docs.revrobotics.com/duo-build/ftc-starter-kit-mecanum-drivetrain/mecanum-wheel-setup-and-behavior' },
  mecanumKit: { title: 'REV DUO · Channel Drivetrain – Mecanum Upgrade', url: 'https://docs.revrobotics.com/duo-build/ftc-starter-kit-mecanum-drivetrain' },
  servo: { title: 'REV DUO · Smart Robot Servo', url: 'https://docs.revrobotics.com/duo-build/motion/servos/smart-robot-servo' },
  ftcServo: { title: 'FTC Docs · Controlling a Servo (OnBot Java)', url: 'https://ftc-docs.firstinspires.org/en/latest/programming_resources/tutorial_specific/onbot_java/controlling_a_servo/Controlling-a-Servo-%28OnBot-Java%29.html' },
  linear: { title: 'REV DUO · Linear Motion Kit', url: 'https://docs.revrobotics.com/duo-build/linear-motion-kit' },
  controlIntro: { title: 'FTC Docs · Control System Introduction', url: 'https://ftc-docs.firstinspires.org/en/latest/programming_resources/shared/control_system_intro/The-FTC-Control-System.html' },
  hubSpecs: { title: 'REV DUO · Control Hub Specifications', url: 'https://docs.revrobotics.com/duo-control/control-system-overview/control-hub-basics' },
  configMotor: { title: 'FTC Docs · Configuring a DC Motor', url: 'https://ftc-docs.firstinspires.org/en/latest/hardware_and_software_configuration/configuring/configuring_dc_motor/configuring-dc-motor.html' },
  sensors: { title: 'FTC Docs · Using Sensors (OnBot Java)', url: 'https://ftc-docs.firstinspires.org/en/latest/programming_resources/tutorial_specific/onbot_java/using_sensors/Using-Sensors-%28OnBot-Java%29.html' },
  opmode: { title: 'FTC Docs · Creating and Running an Op Mode (OnBot Java)', url: 'https://ftc-docs.firstinspires.org/en/latest/programming_resources/tutorial_specific/onbot_java/creating_op_modes/Creating-and-Running-an-Op-Mode-%28OnBot-Java%29.html' },
  blocks: { title: 'FTC Docs · Blocks Programming Tutorial', url: 'https://ftc-docs.firstinspires.org/en/latest/programming_resources/blocks/Blocks-Tutorial.html' },
  sdkSamples: { title: 'FTC SDK samples (FtcRobotController, GitHub)', url: 'https://github.com/FIRST-Tech-Challenge/FtcRobotController/tree/master/FtcRobotController/src/main/java/org/firstinspires/ftc/robotcontroller/external/samples' },
  distance: { title: 'REV · 2m Distance Sensor', url: 'https://docs.revrobotics.com/rev-crossover-products/sensors/2m-distance' },
} satisfies Record<string, Source>;
