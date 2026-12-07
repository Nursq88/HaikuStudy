import type { ComponentType } from 'react';
import type { FigProps } from './types';
import * as M from './mech';
import * as K from './ctrl';

export const FIGURES: Record<string, ComponentType<FigProps>> = {
  'frame-top': M.FrameTop,
  part: M.PartFig,
  'channel-side': M.ChannelSide,
  pitch: M.Pitch,
  'bracket-offset': M.BracketOffset,
  'screw-joint': M.ScrewJoint,
  axle: M.AxleFig,
  beam: M.BeamFig,
  'spacer-stack': M.SpacerStack,
  'bar-cut': M.BarCut,
  'torque-arm': M.TorqueArm,
  gears: M.GearsFig,
  'gear-train': M.GearTrain,
  gear2: M.Gear2Fig,
  chain: M.ChainFig,
  'belt-align': M.BeltAlign,
  'wheel-roll': M.WheelRoll,
  tank: M.TankFig,
  mecanum: M.MecanumFig,
  servo: K.ServoFig,
  'servo-dial': K.ServoDial,
  claw: K.ClawFig,
  'grip-tall': K.GripTall,
  lift: K.LiftFig,
  tip: K.TipFig,
  'robot-side': K.RobotSide,
  spool: K.SpoolFig,
  hub: K.HubFig,
  ds: K.DsFig,
  'sensor-mount': K.SensorMount,
  config: K.ConfigFig,
  gamepad: K.GamepadFig,
  code: K.CodeFig,
  'field-plan': K.FieldPlan,
};

export const FIGURE_KINDS = Object.keys(FIGURES);
