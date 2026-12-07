import type { Task } from '../../content/types';
import type { Answer, CheckResult } from '../../engine/check';
import { getScenario } from '../../content/scenarios';
import { ChoiceView, HotspotView, MatchView, NumericView, OrderView, PlaceView, TuneView } from './views';
import { AutoSim } from '../sim/AutoSim';
import { DriveSim } from '../sim/DriveSim';
import { useT } from '../../i18n';
import { saveTrace } from '../finalTrace';

export function TaskView({ task, answer, set, result, locked, order }: { task: Task; answer: Answer | undefined; set: (a: Answer) => void; result: CheckResult | null; locked: boolean; order?: string[] }) {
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
          <AutoSim sc={getScenario(task.scenario)} palette={task.palette} maxBlocks={task.maxBlocks} blocks={blocks} setBlocks={(b) => set({ type: 'program', blocks: b })}
            locked={locked}
            onRun={task.scenario === 'final-auto' ? (r) => r.verdict.ok && saveTrace('auto', r.frames.filter((_, i) => i % 4 === 0)) : undefined}
          />
        </div>
      );
    }
    case 'drive':
      return <DriveSim key={task.id} sc={getScenario(task.scenario)} locked={locked} onVerdict={(v, w) => {
            if (task.scenario === 'final-teleop' && v.ok) saveTrace('teleop', w.trail);
            set({ type: 'drive', verdict: v });
          }}
        />;
  }
}
