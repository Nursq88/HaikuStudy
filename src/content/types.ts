/* Схемы контента HaikuStudy. Контент — чистые данные без React, с устойчивыми ID. */

export const LANGS = ['ru', 'kk', 'en'] as const;
export type Lang = (typeof LANGS)[number];
/** Локализованная строка: все три языка обязательны. */
export type L = Record<Lang, string>;

/** Спецификация рисунка: вид + параметры. Рисует src/figures. */
export interface Fig {
  k: string;
  [param: string]: unknown;
}

export type UnitId = 'rpm' | 'mm' | 'cm' | 'deg' | 'x' | 'nm' | 'n' | 'ticks' | 's' | 'teeth' | 'pcs' | 'v' | 'kg' | 'g' | 'm' | 'none';

interface TaskBase {
  id: string;
  /** Что тренирует задание (коротко, для экрана итогов и повторения). */
  goal: L;
  prompt: L;
  fig?: Fig;
  hint: L;
  /** Объяснение правильного ответа. */
  explain: L;
  /** ID терминов словаря, которые можно открыть из задания. */
  terms?: string[];
}

export interface Option {
  id: string;
  label: L;
  fig?: Fig;
  /** Почему этот вариант неверен (показывается при ошибке). */
  why?: L;
}

export interface ChoiceTask extends TaskBase {
  type: 'choice';
  options: Option[];
  /** Любой из этих вариантов принимается. */
  correct: string[];
}

export interface Spot {
  id: string;
  x: number;
  y: number;
  r: number;
  label: L;
  why?: L;
}

export interface HotspotTask extends TaskBase {
  type: 'hotspot';
  fig: Fig;
  spots: Spot[];
  correct: string[];
}

export interface MatchTask extends TaskBase {
  type: 'match';
  left: { id: string; label: L; fig?: Fig }[];
  right: { id: string; label: L }[];
  /** leftId -> rightId */
  pairs: Record<string, string>;
}

export interface OrderTask extends TaskBase {
  type: 'order';
  items: { id: string; label: L; why?: L }[];
  correct: string[];
  /** Другие верные порядки. */
  alt?: string[][];
}

export interface NumericTask extends TaskBase {
  type: 'numeric';
  answer: number;
  tol: number;
  unit: UnitId;
  /** Допустимые альтернативные единицы: значение в них = answer * factor. */
  altUnits?: { unit: UnitId; factor: number }[];
  /** Типичные ошибки: если введено около value — показать why. */
  traps?: { value: number; tol?: number; why: L }[];
}

export interface TuneParam {
  key: string;
  label: L;
  min: number;
  max: number;
  step: number;
  init: number;
  unit: UnitId;
  /** Ограниченный набор значений (например, доступные шестерни). */
  values?: number[];
}

export interface GoalCond {
  out: string;
  min?: number;
  max?: number;
}

export interface TuneTask extends TaskBase {
  type: 'tune';
  model: ModelId;
  fixed: Record<string, number>;
  params: TuneParam[];
  target: GoalCond[];
  /** Особые подсказки для конкретных значений параметров. */
  traps?: { when: Record<string, number>; why: L }[];
  solution: Record<string, number>;
}

export interface DiagnoseTask extends TaskBase {
  type: 'diagnose';
  symptoms: L[];
  /** Показания (телеметрия) — текстовый эквивалент. */
  readings?: { label: L; value: string | L }[];
  options: Option[];
  correct: string[];
}

export interface PlaceTask extends TaskBase {
  type: 'place';
  fig: Fig;
  tray: { id: string; label: L; fig: Fig; why?: L }[];
  slots: { id: string; x: number; y: number; label: L; accepts: string[] }[];
}

export type BlockKind = 'drive' | 'turn' | 'driveUntil' | 'stop' | 'grab' | 'lift' | 'release' | 'wait';

export interface Block {
  kind: BlockKind;
  /** drive: см (±), turn: градусы (+ по часовой), driveUntil: см до стены, lift: см, wait: с */
  value?: number;
}

export interface ProgramTask extends TaskBase {
  type: 'program';
  scenario: string;
  palette: BlockKind[];
  maxBlocks: number;
  /** Блоки, которые уже стоят в начале (например, для поиска ошибки). */
  start?: Block[];
  solution: Block[];
}

export interface DriveInput {
  f: number;
  s: number;
  r: number;
  t: number;
  lift?: number;
  claw?: 'open' | 'close';
}

export interface DriveTask extends TaskBase {
  type: 'drive';
  scenario: string;
  /** Проверенный сценарий ввода, который проходит задание (для тестов). */
  solution: DriveInput[];
}

export type Task =
  | ChoiceTask
  | HotspotTask
  | MatchTask
  | OrderTask
  | NumericTask
  | TuneTask
  | DiagnoseTask
  | PlaceTask
  | ProgramTask
  | DriveTask;

export type TaskType = Task['type'];

export type ModelId = 'gear' | 'gear2' | 'chain' | 'servo' | 'lift' | 'mecanumCmd' | 'encoder' | 'spacer' | 'wheelDist' | 'tipping' | 'beam' | 'tank';

export interface Source {
  title: string;
  url: string;
}

export interface Lesson {
  id: string;
  title: L;
  /** Что игрок научится делать. */
  learn: L;
  minutes: number;
  tasks: Task[];
  source: Source;
}

export interface Mission {
  id: string;
  title: L;
  brief: L;
  /** Что установим на робота. */
  install: L;
  steps: Task[];
  source: Source;
}

export interface Section {
  id: string;
  n: number;
  title: L;
  /** Узел робота, появляющийся после миссии. */
  part: L;
  lessons: Lesson[];
  mission: Mission;
}

export interface Term {
  id: string;
  term: L;
  /** Английское название с детали или документации. */
  en: string;
  def: L;
  fig?: Fig;
  lesson: string;
}
