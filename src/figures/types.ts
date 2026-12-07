import type { Fig } from '../content/types';
import type { Vals } from '../engine/models';

export interface FigProps {
  p: Fig;
  /** Живые значения параметров (tune). */
  vals?: Vals;
  /** Выбранные/подсвеченные id (spot, slot, wheel). */
  marks?: string[];
  state?: 'idle' | 'ok' | 'bad';
  /** Установленные детали для place-заданий: slotId -> partId. */
  placed?: Record<string, string>;
  /** Время анимации (рад/с), если рисунок анимирован. */
  t?: number;
}
