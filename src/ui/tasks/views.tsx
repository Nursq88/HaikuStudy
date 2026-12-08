import { useState } from "react";
import type {
  ChoiceTask,
  DiagnoseTask,
  HotspotTask,
  MatchTask,
  NumericTask,
  OrderTask,
  PlaceTask,
  TuneTask,
  UnitId,
} from "../../content/types";
import type { Answer, CheckResult } from "../../engine/check";
import { OUT_INFO, runModel } from "../../engine/models";
import { useT } from "../../i18n";
import { MiniFigure, TaskFigure } from "../common";
import { C } from "../../art/palette";

export interface ViewProps<T> {
  task: T;
  answer: Answer | undefined;
  set: (a: Answer) => void;
  result: CheckResult | null;
  locked: boolean;
  order?: string[];
}

const KEYS = "ABCDEFGH";

function sortBy<T extends { id: string }>(items: T[], order?: string[]) {
  if (!order || order.length !== items.length) return items;
  const m = new Map(items.map((i) => [i.id, i]));
  const out = order.map((id) => m.get(id)).filter((x): x is T => !!x);
  return out.length === items.length ? out : items;
}

export function ChoiceView({
  task,
  answer,
  set,
  result,
  locked,
  order,
}: ViewProps<ChoiceTask | DiagnoseTask>) {
  const { tx, t } = useT();
  const pick =
    answer && (answer.type === "choice" || answer.type === "diagnose")
      ? answer.pick
      : "";
  const opts = sortBy(task.options, order);
  const pics = opts.every((o) => o.fig);
  return (
    <div>
      {task.type === "diagnose" && (
        <div className="symptoms">
          <h3>{t("symptoms")}</h3>
          <ul>
            {task.symptoms.map((s, i) => (
              <li key={i}>{tx(s)}</li>
            ))}
          </ul>
          {task.readings && (
            <dl>
              {task.readings.map((r, i) => (
                <div key={i} style={{ display: "contents" }}>
                  <dt>{tx(r.label)}</dt>
                  <dd>{typeof r.value === "string" ? r.value : tx(r.value)}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
      {task.fig && <TaskFigure spec={task.fig} label={tx(task.prompt)} />}
      <div
        className={"options" + (pics ? " pics" : "")}
        role="radiogroup"
        aria-label={tx(task.prompt)}
      >
        {opts.map((o, i) => {
          const sel = pick === o.id;
          const cls = [
            "opt",
            pics ? "pic" : "",
            result && sel ? (result.ok ? "good" : "bad") : "",
          ].join(" ");
          return (
            <button
              key={o.id}
              className={cls}
              role="radio"
              aria-checked={sel}
              disabled={locked}
              onClick={() => set({ type: task.type, pick: o.id } as Answer)}
            >
              {pics && o.fig ? (
                <MiniFigure spec={o.fig} />
              ) : (
                <span className="key">{KEYS[i]}</span>
              )}
              <span>{tx(o.label)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function HotspotView({
  task,
  answer,
  set,
  result,
  locked,
}: ViewProps<HotspotTask>) {
  const { tx } = useT();
  const spot = answer?.type === "hotspot" ? answer.spot : "";
  return (
    <div>
      <TaskFigure
        spec={task.fig}
        marks={spot ? [spot] : []}
        state={result ? (result.ok ? "ok" : "bad") : "idle"}
        label={tx(task.prompt)}
      >
        {task.spots.map((s) => {
          const sel = spot === s.id;
          return (
            <g
              key={s.id}
              className={
                "hot" + (sel ? " sel" : "") + (sel && result?.ok ? " ok" : "")
              }
              role="button"
              tabIndex={locked ? -1 : 0}
              aria-pressed={sel}
              aria-label={tx(s.label)}
              onClick={() => !locked && set({ type: "hotspot", spot: s.id })}
              onKeyDown={(e) => {
                if (!locked && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  set({ type: "hotspot", spot: s.id });
                }
              }}
            >
              <circle
                className="ring"
                cx={s.x}
                cy={s.y}
                r={Math.max(s.r, 16)}
              />
              {sel && (
                <circle
                  cx={s.x}
                  cy={s.y}
                  r={4}
                  fill={result?.ok ? C.teal : C.red}
                />
              )}
            </g>
          );
        })}
      </TaskFigure>
      <div className="slots" aria-hidden="false">
        {task.spots.map((s) => (
          <button
            key={s.id}
            className="btn quiet small"
            aria-pressed={spot === s.id}
            disabled={locked}
            onClick={() => set({ type: "hotspot", spot: s.id })}
            style={
              spot === s.id ? { borderColor: C.red, color: C.red2 } : undefined
            }
          >
            {tx(s.label)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function MatchView({
  task,
  answer,
  set,
  result,
  locked,
  order,
}: ViewProps<MatchTask>) {
  const { tx, t } = useT();
  const pairs = answer?.type === "match" ? answer.pairs : {};
  const [sel, setSel] = useState<string | null>(null);
  const right = sortBy(task.right, order);
  const tagOf = (leftId: string) =>
    String(task.left.findIndex((l) => l.id === leftId) + 1);
  const leftOfRight = (rid: string) =>
    Object.entries(pairs).find(([, r]) => r === rid)?.[0];
  const bad = new Set(result && !result.ok ? (result.mark ?? []) : []);
  const choose = (rid: string) => {
    if (!sel || locked) return;
    const next: Record<string, string> = {};
    for (const [l, r] of Object.entries(pairs))
      if (r !== rid && l !== sel) next[l] = r;
    next[sel] = rid;
    set({ type: "match", pairs: next });
    const nextLeft = task.left.find((l) => !next[l.id]);
    setSel(nextLeft ? nextLeft.id : null);
  };
  return (
    <div>
      {task.fig && <TaskFigure spec={task.fig} />}
      <div className="match">
        <div className="col">
          <div className="colhead">{t("matchLeft")}</div>
          {task.left.map((l, i) => (
            <button
              key={l.id}
              className={
                "opt" + (bad.has(l.id) ? " bad" : result?.ok ? " good" : "")
              }
              aria-pressed={sel === l.id}
              disabled={locked}
              onClick={() => setSel(sel === l.id ? null : l.id)}
            >
              <span className="key">{i + 1}</span>
              <span>{tx(l.label)}</span>
            </button>
          ))}
        </div>
        <div className="col">
          <div className="colhead">{t("matchRight")}</div>
          {right.map((r) => {
            const l = leftOfRight(r.id);
            return (
              <button
                key={r.id}
                className={"opt" + (l && bad.has(l) ? " bad" : "")}
                disabled={locked || !sel}
                onClick={() => choose(r.id)}
                aria-label={tx(r.label) + (l ? ` — ${tagOf(l)}` : "")}
              >
                <span>{tx(r.label)}</span>
                {l && <span className="pairtag">{tagOf(l)}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function OrderView({
  task,
  answer,
  set,
  result,
  locked,
  order,
}: ViewProps<OrderTask>) {
  const { tx, t } = useT();
  const seq = answer?.type === "order" ? answer.seq : [];
  const pool = sortBy(task.items, order).filter((i) => !seq.includes(i.id));
  const byId = new Map(task.items.map((i) => [i.id, i]));
  const bad = result && !result.ok ? result.mark?.[0] : undefined;
  const move = (i: number, d: number) => {
    const n = [...seq];
    const j = i + d;
    if (j < 0 || j >= n.length) return;
    [n[i], n[j]] = [n[j]!, n[i]!];
    set({ type: "order", seq: n });
  };
  return (
    <div>
      {task.fig && <TaskFigure spec={task.fig} />}
      <h3 className="ins" style={{ fontSize: "0.86rem" }}>
        {t("orderPlaced")}
      </h3>
      {seq.length === 0 ? (
        <div className="order-empty" style={{ marginBottom: 12 }}>
          {t("ins.order")}
        </div>
      ) : (
        <ol className="order-placed">
          {seq.map((id, i) => (
            <li key={id}>
              <span className="stepn">{i + 1}</span>
              <button
                className={
                  "opt" + (bad === id ? " bad" : result?.ok ? " good" : "")
                }
                disabled={locked}
                onClick={() =>
                  set({ type: "order", seq: seq.filter((x) => x !== id) })
                }
                aria-label={`${tx(byId.get(id)?.label)} — ${t("remove")}`}
              >
                {tx(byId.get(id)?.label)}
              </button>
              {!locked && (
                <span style={{ display: "grid", gap: 2 }}>
                  <button
                    className="iconbtn"
                    style={{ width: 40, height: 26, borderRadius: 6 }}
                    onClick={() => move(i, -1)}
                    aria-label={t("moveUp")}
                    disabled={i === 0}
                  >
                    ▲
                  </button>
                  <button
                    className="iconbtn"
                    style={{ width: 40, height: 26, borderRadius: 6 }}
                    onClick={() => move(i, 1)}
                    aria-label={t("moveDown")}
                    disabled={i === seq.length - 1}
                  >
                    ▼
                  </button>
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      {pool.length > 0 && (
        <>
          <h3 className="ins" style={{ fontSize: "0.86rem" }}>
            {t("orderPool")}
          </h3>
          <div className="options">
            {pool.map((it) => (
              <button
                key={it.id}
                className="opt"
                disabled={locked}
                onClick={() => set({ type: "order", seq: [...seq, it.id] })}
              >
                {tx(it.label)}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function NumericView({
  task,
  answer,
  set,
  locked,
}: ViewProps<NumericTask>) {
  const { tx, t, unit } = useT();
  const a =
    answer?.type === "numeric"
      ? answer
      : { type: "numeric" as const, text: "", unit: task.unit };
  const units: UnitId[] = [
    task.unit,
    ...(task.altUnits?.map((u) => u.unit) ?? []),
  ];
  return (
    <div>
      {task.fig && <TaskFigure spec={task.fig} label={tx(task.prompt)} />}
      <div className="numeric">
        <label className="sr-only" htmlFor={"n-" + task.id}>
          {t("numberPlaceholder")}
        </label>
        <input
          id={"n-" + task.id}
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          placeholder={t("numberPlaceholder")}
          value={a.text}
          disabled={locked}
          maxLength={20}
          onChange={(e) =>
            set({
              type: "numeric",
              text: e.target.value,
              unit: a.unit ?? task.unit,
            })
          }
        />
        {units.length > 1 ? (
          <select
            aria-label={t("unitLabel")}
            value={a.unit ?? task.unit}
            disabled={locked}
            onChange={(e) =>
              set({
                type: "numeric",
                text: a.text,
                unit: e.target.value as UnitId,
              })
            }
          >
            {units.map((u) => (
              <option key={u} value={u}>
                {unit(u)}
              </option>
            ))}
          </select>
        ) : (
          <span className="unit">{unit(task.unit)}</span>
        )}
      </div>
    </div>
  );
}

export function fmtOut(
  out: string,
  v: number,
  num: (n: number, d?: number) => string,
  unit: (u: UnitId) => string,
) {
  const info = OUT_INFO[out];
  if (!info) return num(v, 2);
  const u = unit(info.unit);
  return `${num(v, info.digits)}${u ? " " + u : ""}`;
}

export function TuneView({ task, answer, set, locked }: ViewProps<TuneTask>) {
  const { tx, num, unit } = useT();
  const init: Record<string, number> = {};
  for (const p of task.params) init[p.key] = p.init;
  const vals = answer?.type === "tune" ? { ...init, ...answer.vals } : init;
  const outs = runModel(task.model, { ...task.fixed, ...vals });
  const setVal = (k: string, v: number) =>
    set({ type: "tune", vals: { ...vals, [k]: v } });
  return (
    <div>
      {task.fig && (
        <TaskFigure
          spec={task.fig}
          vals={{ ...task.fixed, ...vals }}
          label={tx(task.prompt)}
        />
      )}
      <div className="tune">
        {task.params.map((p) => (
          <div key={p.key}>
            {p.values ? (
              <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                <legend
                  className="row"
                  style={{ display: "flex", width: "100%", fontWeight: 600 }}
                >
                  <span>{tx(p.label)}</span>
                  <output>
                    {num(vals[p.key] ?? p.init, 2)} {unit(p.unit)}
                  </output>
                </legend>
                <div className="chips" style={{ marginTop: 6 }}>
                  {p.values.map((v) => (
                    <button
                      key={v}
                      className="chip"
                      aria-pressed={vals[p.key] === v}
                      disabled={locked}
                      onClick={() => setVal(p.key, v)}
                    >
                      {num(v, 2)}
                    </button>
                  ))}
                </div>
              </fieldset>
            ) : (
              <label>
                <span className="row">
                  <span>{tx(p.label)}</span>
                  <output>
                    {num(vals[p.key] ?? p.init, decimals(p.step))}{" "}
                    {unit(p.unit)}
                  </output>
                </span>
                <span className="stepper">
                  <button
                    className="iconbtn"
                    aria-label="−"
                    disabled={locked}
                    onClick={() =>
                      setVal(
                        p.key,
                        clampStep(p, (vals[p.key] ?? p.init) - p.step),
                      )
                    }
                  >
                    −
                  </button>
                  <input
                    type="range"
                    min={p.min}
                    max={p.max}
                    step={p.step}
                    value={vals[p.key] ?? p.init}
                    disabled={locked}
                    onChange={(e) =>
                      setVal(p.key, clampStep(p, Number(e.target.value)))
                    }
                  />
                  <button
                    className="iconbtn"
                    aria-label="+"
                    disabled={locked}
                    onClick={() =>
                      setVal(
                        p.key,
                        clampStep(p, (vals[p.key] ?? p.init) + p.step),
                      )
                    }
                  >
                    +
                  </button>
                </span>
              </label>
            )}
          </div>
        ))}
        <div className="readout" aria-live="polite">
          {task.target.map((g) => (
            <div key={g.out}>
              <span>{tx(OUT_INFO[g.out]?.label)}</span>
              <b>{fmtOut(g.out, outs[g.out] ?? 0, num, unit)}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function decimals(step: number) {
  const s = String(step);
  return s.includes(".") ? s.split(".")[1]!.length : 0;
}

function clampStep(p: { min: number; max: number; step: number }, v: number) {
  const k = Math.round((v - p.min) / p.step);
  const r = p.min + k * p.step;
  return Number(Math.min(p.max, Math.max(p.min, r)).toFixed(6));
}

export function PlaceView({
  task,
  answer,
  set,
  result,
  locked,
}: ViewProps<PlaceTask>) {
  const { tx, t } = useT();
  const placed = answer?.type === "place" ? answer.placed : {};
  const [sel, setSel] = useState<string | null>(null);
  const put = (slotId: string) => {
    if (locked) return;
    const next = { ...placed };
    if (sel) next[slotId] = sel;
    else delete next[slotId];
    set({ type: "place", placed: next });
  };
  const tryAll = () => {
    if (!sel || locked) return;
    const next = { ...placed };
    for (const s of task.slots) next[s.id] = sel;
    set({ type: "place", placed: next });
  };
  const partLabel = (id?: string) =>
    tx(task.tray.find((p) => p.id === id)?.label) || t("slotEmpty");
  // Простая сборка: все места принимают одно и то же — выбор пары сразу показывает примерку целиком.
  const whole =
    task.slots.length > 1 &&
    task.slots.every(
      (sl) => sl.accepts.join() === task.slots[0]!.accepts.join(),
    );
  const pick = (id: string) => {
    if (locked) return;
    if (!whole) return setSel(sel === id ? null : id);
    const all = task.slots.every((sl) => placed[sl.id] === id);
    const next: Record<string, string> = {};
    if (!all) for (const sl of task.slots) next[sl.id] = id;
    setSel(all ? null : id);
    set({ type: "place", placed: next });
  };
  const shown = whole
    ? task.slots.map((sl) => placed[sl.id]).find(Boolean)
    : sel;
  return (
    <div>
      <TaskFigure
        spec={task.fig}
        placed={placed}
        marks={result?.mark}
        state={result ? (result.ok ? "ok" : "bad") : "idle"}
        label={tx(task.prompt)}
      >
        {!locked &&
          !whole &&
          task.slots.map((s) => (
            <g
              key={s.id}
              className={"hot" + (placed[s.id] ? " sel" : "")}
              role="button"
              tabIndex={0}
              aria-label={`${tx(s.label)}: ${partLabel(placed[s.id])}`}
              onClick={() => put(s.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  put(s.id);
                }
              }}
            >
              <circle className="ring" cx={s.x} cy={s.y} r={22} />
            </g>
          ))}
      </TaskFigure>
      <h3 className="ins" style={{ fontSize: "0.86rem" }}>
        {t("tray")}
      </h3>
      <div className="tray" role="radiogroup" aria-label={t("tray")}>
        {task.tray.map((p) => (
          <button
            key={p.id}
            className="opt pic"
            role="radio"
            aria-checked={shown === p.id}
            disabled={locked}
            onClick={() => pick(p.id)}
          >
            <MiniFigure spec={p.fig} />
            <span>{tx(p.label)}</span>
          </button>
        ))}
      </div>
      {!whole && (
        <div className="slots">
          {task.slots.map((s) => (
            <button
              key={s.id}
              className="btn quiet small"
              disabled={locked || (!sel && !placed[s.id])}
              onClick={() => put(s.id)}
            >
              {tx(s.label)}:{" "}
              <b style={{ fontWeight: 700 }}>
                {placed[s.id] ? partLabel(placed[s.id]) : t("slotEmpty")}
              </b>
            </button>
          ))}
          {task.slots.length > 1 && (
            <button
              className="btn quiet small"
              disabled={locked || !sel}
              onClick={tryAll}
            >
              {t("tryOn")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
