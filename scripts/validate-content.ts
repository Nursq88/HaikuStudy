/* npm run content — проверка полноты и решаемости курса. Выход с кодом 1 при ошибках. */
import { validateCourse } from '../src/content/validate';

const r = validateCourse();
const s = r.stats;
console.log(`Разделов: ${s.sections}, уроков: ${s.lessons}, миссий: ${s.missions}`);
console.log(`Заданий в уроках: ${s.lessonTasks}, шагов в миссиях: ${s.missionSteps}, всего: ${s.totalTasks}`);
console.log(`Доля «один выбор»: ${(s.choiceShare * 100).toFixed(1)}%  ·  терминов: ${s.glossary}`);
console.log('По типам: ' + Object.entries(s.byType).map(([k, v]) => `${k} ${v}`).join(', '));
for (const w of r.warnings) console.log('  предупреждение: ' + w);
if (r.errors.length) {
  for (const e of r.errors) console.error('  ОШИБКА: ' + e);
  console.error(`Ошибок: ${r.errors.length}`);
  process.exit(1);
}
console.log('Контент в порядке.');
