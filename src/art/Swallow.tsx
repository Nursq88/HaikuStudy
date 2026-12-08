/* Ласточка Haiku Robotics — логотип команды и спутник игрока в курсе.
 * Формы логотипа не искажаются: «позы» — это только наклон, положение и движение целого знака. */
import { memo } from 'react';
import { SWALLOW, SWALLOW_W } from './swallowPaths';

export type Pose = 'watch' | 'point' | 'think' | 'stamp' | 'fly' | 'tilt';
/** light — кремовая ласточка для тёмного фона (как в логотипе); ink — тёмная для бумажного листа. */
export type Tone = 'light' | 'ink';

export const TONES: Record<Tone, { sil: string; mid: string; dark: string }> = {
  light: { sil: '#E5D3BC', mid: '#CDB79A', dark: '#A59075' },
  ink: { sil: '#1A1713', mid: '#302A23', dark: '#4C4237' },
};

const ROT: Record<Pose, number> = { fly: 0, watch: 12, point: 26, think: -16, tilt: 34, stamp: 6 };

/** Сам знак в координатах 0..SWALLOW_W × 0..100. */
export function SwallowShape({ tone = 'light', only }: { tone?: Tone; only?: 'sil' }) {
  const c = TONES[tone];
  return (
    <g>
      <path d={SWALLOW.sil} fill={c.sil} fillRule="evenodd" />
      {only !== 'sil' && (
        <>
          <path d={SWALLOW.mid} fill={c.mid} fillRule="evenodd" />
          <path d={SWALLOW.dark} fill={c.dark} fillRule="evenodd" />
        </>
      )}
    </g>
  );
}

export const Swallow = memo(function Swallow({
  pose = 'watch',
  size = 96,
  tone = 'light',
  title,
  className,
}: {
  pose?: Pose;
  size?: number;
  tone?: Tone;
  title?: string;
  className?: string;
}) {
  const ox = (120 - SWALLOW_W) / 2;
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      overflow="visible"
      className={['swallow', `swallow-${pose}`, className].filter(Boolean).join(' ')}
      role={title ? 'img' : 'presentation'}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <g className="swallow-body" transform={`rotate(${ROT[pose]} 60 60) translate(${ox} 10)`}>
        <SwallowShape tone={tone} />
      </g>
      {pose === 'stamp' && (
        <g className="swallow-stampblock" transform="translate(86 92) rotate(-8)">
          <rect x={0} y={0} width={24} height={18} rx={2} fill="none" stroke="#E0684E" strokeWidth={2.4} />
          <rect x={4} y={4} width={16} height={10} rx={1} fill="#E0684E" />
        </g>
      )}
    </svg>
  );
});

/** Знак-«аватарка»: ласточка на тёмной плашке (иконка приложения, шапка). */
export function SwallowMark({ size = 32, tile = true, className }: { size?: number; tile?: boolean; className?: string }) {
  const pad = tile ? 16 : 2;
  const box = 100 + pad * 2;
  return (
    <svg viewBox={`0 0 ${box} ${box}`} width={size} height={size} className={className} aria-hidden="true">
      {tile && <rect width={box} height={box} rx={box * 0.22} fill="#0B0A09" stroke="#3A342C" strokeWidth={2} />}
      <g transform={`translate(${pad + (100 - SWALLOW_W) / 2} ${pad})`}>
        <SwallowShape tone="light" />
      </g>
    </svg>
  );
}
