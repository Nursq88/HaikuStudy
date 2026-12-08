import type { Task } from '../../content/types';
import type { Answer, CheckResult } from '../../engine/check';
import { getScenario } from '../../content/scenarios';
import type { Scenario } from '../../engine/sim';
import type { RunPart } from '../../engine/run';
import { ChoiceView, HotspotView, MatchView, NumericView, OrderView, PlaceView, TuneView } from './views';
import { AutoSim } from '../sim/AutoSim';
import { DriveSim } from '../sim/DriveSim';
import { useT } from '../../i18n';

export function TaskView({
  task,
  answer,
  set,
  result,
  locked,
  order,
  scenario,
  startLabel,
  onTeleop,
}: {
  task: Task;
  answer: Answer | undefined;
  set: (a: Answer) => void;
  result: CheckResult | null;
  locked: boolean;
  order?: string[];
  /** Поле, с которого стартует симулятор (например, конец принятой AUTO-программы). */
  scenario?: Scenario;
  startLabel?: string;
  /** Запись ручного заезда до текущего вердикта. */
  onTeleop?: (part: RunPart) => void;
}) {
  const { tx } = useT();
  switch (task.type) {
    case 'choice':
    case 'diagnose':
      return <ChoiceView task={task} answer={answer} set={set} result={result} locked={locked} order={order} />;
    case 'hotspot':
      return <HotspotView task={task} answer={answer} set={set} result={result} locked={locked} />;
    case 'match':
      return <MatchView task={task} answer={answer} set={set} result={result} locked={locked} order={order} />;
    case 'order':
      return <OrderView task={task} answer={answer} set={set} result={result} locked={locked} order={order} />;
    case 'numeric':
      return <NumericView task={task} answer={answer} set={set} result={result} locked={locked} />;
    case 'tune':
      return <TuneView task={task} answer={answer} set={set} result={result} locked={locked} />;
    case 'place':
      return <PlaceView task={task} answer={answer} set={set} result={result} locked={locked} />;
    case 'program': {
      const blocks = answer?.type === 'program' ? answer.blocks : (task.start ?? []);
      return (
        <div>
          {task.fig && <p className="note">{tx(task.goal)}</p>}
          <AutoSim sc={scenario ?? getScenario(task.scenario)} palette={task.palette} maxBlocks={task.maxBlocks} blocks={blocks} setBlocks={(b) => set({ type: 'program', blocks: b })} locked={locked} />
        </div>
      );
    }
    case 'drive': {
      const sc = scenario ?? getScenario(task.scenario);
      return (
        <DriveSim
          key={`${task.id}:${sc.id}:${sc.start.x},${sc.start.y},${sc.start.th}`}
          sc={sc}
          locked={locked}
          startLabel={startLabel}
          onVerdict={(v, _w, part) => {
            onTeleop?.(part);
            set({ type: 'drive', verdict: v });
          }}
        />
      );
    }
  }
}
