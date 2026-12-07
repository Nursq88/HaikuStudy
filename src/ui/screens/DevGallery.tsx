/* Только для разработки: все задания раздела подряд, с эталонным ответом — для визуальной проверки рисунков. */
import { useState } from 'react';
import { SECTIONS } from '../../content/course';
import type { Task } from '../../content/types';
import { check, solutionOf, type Answer } from '../../engine/check';
import { useT } from '../../i18n';
import { TaskView } from '../tasks/TaskView';

function One({ task, solved }: { task: Task; solved: boolean }) {
  const { tx } = useT();
  const [answer, setAnswer] = useState<Answer | undefined>(solved && task.type !== 'drive' ? solutionOf(task) : undefined);
  const result = solved && answer ? check(task, answer) : null;
  return (
    <section className="panel" data-task={task.id} style={{ breakInside: 'avoid' }}>
      <p className="note mono">
        {task.id} · {task.type}
      </p>
      <h2 style={{ fontSize: '1rem' }}>{tx(task.prompt)}</h2>
      <TaskView task={task} answer={answer} set={setAnswer} result={result} locked={false} />
    </section>
  );
}

export default function DevGallery({ section, solved }: { section?: string; solved: boolean }) {
  const s = SECTIONS.find((x) => x.id === section) ?? SECTIONS[0]!;
  const tasks = [...s.lessons.flatMap((l) => l.tasks), ...s.mission.steps];
  return (
    <div className="wrap" style={{ paddingBottom: 120 }}>
      <h1>
        DEV · {s.id} ({tasks.length})
      </h1>
      {tasks.map((task) => (
        <One key={task.id} task={task} solved={solved} />
      ))}
    </div>
  );
}
