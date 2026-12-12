import { useEffect, useState } from "react";
import { Timer, Settings2, Check } from "lucide-react";
import { Dialog, Field } from "./Dialog";
import "./sprint.css";

export interface Sprint {
  id: string;
  deadline: number;
  total: number;
  done: number;
  due: number;
  startPages: number;
  automatic: boolean;
  autoBreak: boolean;
  finished?: number;
}
export function timeLabel(ms: number) {
  const seconds = Math.ceil(Math.abs(ms) / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    (ms < 0 ? "−" : "") +
    [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map(pad)
      .join(":")
  );
}
function localTime(time: number) {
  const date = new Date(time);
  return new Date(time - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export function advance(s: Sprint, done: number, now: number): Sprint {
  if (s.finished || done <= s.done) return s;
  if (done >= s.total) return { ...s, done: s.total, finished: now };
  return {
    ...s,
    done,
    due: now + Math.max(0, s.deadline - now) / (s.total - done),
  };
}
export function SprintSetup({
  current,
  id,
  pages,
  close,
  save,
}: {
  current?: Sprint;
  id: string;
  pages: number;
  close: () => void;
  save: (s: Sprint) => void;
}) {
  const editing = current && !current.finished ? current : undefined;
  const [deadline, setDeadline] = useState(() =>
    localTime(editing?.deadline ?? Date.now() + 3600000),
  );
  const [count, setCount] = useState(
    String(editing ? editing.total - editing.done : 3),
  );
  const [autoBreak, setAutoBreak] = useState(editing?.autoBreak ?? false);
  const [auto, setAuto] = useState(editing?.automatic ?? true);
  const [minutes, setMinutes] = useState("25");
  const [duration, setDuration] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const remaining = duration
    ? Number(minutes) * 60000
    : Date.parse(deadline) - now;
  const valid =
    remaining > 0 && Number.isInteger(+count) && +count >= 1 && +count <= 10000;
  return (
    <Dialog
      title={editing ? "Adjust writing sprint" : "Writing sprint"}
      onClose={close}
    >
      <form
        className="sprint-form"
        onSubmit={(e) => {
          e.preventDefault();
          const start = Date.now(),
            end = duration
              ? start + Number(minutes) * 60000
              : Date.parse(deadline);
          if (!valid || end <= start) {
            setNow(start);
            return;
          }
          const done = editing?.done ?? 0;
          save({
            id,
            deadline: end,
            total: done + Number(count),
            done,
            due: start + (end - start) / Number(count),
            automatic: auto,
            autoBreak,
            startPages: pages - done,
          });
        }}
      >
        <div className="sprint-switch">
          {["Deadline", "Duration"].map((name, i) => (
            <button
              type="button"
              key={name}
              aria-pressed={duration === !!i}
              onClick={() => setDuration(!!i)}
            >
              {name}
            </button>
          ))}
        </div>
        {duration ? (
          <Field label="Minutes">
            <input
              type="number"
              min="1"
              max="525600"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              required
            />
          </Field>
        ) : (
          <Field label="Deadline · local time">
            <input
              type="datetime-local"
              required
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </Field>
        )}
        <Field label="Pages left to write">
          <input
            type="number"
            required
            min="1"
            max="10000"
            value={count}
            onChange={(e) => setCount(e.target.value)}
          />
        </Field>
        <label className="sprint-auto">
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => setAuto(e.target.checked)}
          />{" "}
          Advance when the script gains a page
        </label>
        <label className="sprint-auto">
          <input type="checkbox" checked={autoBreak} onChange={e => setAutoBreak(e.target.checked)} />
          Auto-break to next page
        </label>
        <div className="sprint-estimate">
          {valid ? (
            <>
              <strong>{timeLabel(remaining / +count)}</strong> per page
            </>
          ) : (
            "Choose a future deadline and at least one page."
          )}
        </div>
        <div className="dialog-actions">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button disabled={!valid} className="primary">
            {editing ? "Update pace" : "Start sprint"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
export function SprintClock({
  s,
  edit,
  save,
  pageBreak,
  stop,
}: {
  s: Sprint;
  edit: () => void;
  save: (s: Sprint) => void;
  pageBreak: () => void;
  stop: () => void;
}) {
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    if (s.finished) return;
    const t = setInterval(() => setClock(Date.now()), 250);
    return () => clearInterval(t);
  }, [s.finished]);
  const now = s.finished ?? clock,
    left = s.deadline - now,
    page = s.due - now,
    remaining = s.total - s.done;
  const average = remaining > 1 ? Math.max(0, left) / (remaining - 1) : 0;
  const date = new Date(s.deadline);
  return (
    <aside className="sprint-rail">
      <section className="sprint-clock" aria-label="Writing sprint">
        <header>
          <Timer size={17} />
          <strong>{s.finished ? "Sprint complete" : "Writing sprint"}</strong>
          <button aria-label="Adjust sprint" onClick={edit}>
            <Settings2 size={15} />
          </button>
        </header>
        <div className="sprint-label">
          {s.finished
            ? left >= 0
              ? "Time spared"
              : "Past deadline"
            : "Deadline"}
        </div>
        <output className={left < 0 ? "late" : ""}>{timeLabel(left)}</output>
        <small>
          {date.toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
        </small>
        <progress value={s.done} max={s.total} />
        {s.finished ? (
          <strong>
            {s.total} of {s.total} pages done
          </strong>
        ) : (
          <>
            <div className="sprint-label">
              Page {s.done + 1} of {s.total}
            </div>
            <output className={page < 0 ? "late" : ""}>
              {timeLabel(page)}
            </output>
            <small>{page < 0 ? "Over pace" : "Until next page"}</small>
            {remaining > 1 && (
              <div className="sprint-average">
                <small>
                  Next {remaining - 1} {remaining === 2 ? "page" : "pages"} if
                  done now
                </small>
                <b>{timeLabel(average)} / page</b>
              </div>
            )}
            {remaining > 1 && (
              <label className="sprint-auto">
                <input type="checkbox" checked={s.autoBreak}
                  onChange={e => save({...s, autoBreak: e.target.checked})} />
                Auto-break to next page
              </label>
            )}
            <button
              className="sprint-next"
              onMouseDown={e => e.preventDefault()}
              onClick={() => {
                if (remaining > 1 && s.autoBreak) pageBreak();
                save(advance(s, s.done + 1, Date.now()));
              }}
            >
              <Check size={15} />{" "}
              {remaining === 1 ? "Finish sprint" : "Page done"}
            </button>
          </>
        )}
        <button className="sprint-end" onClick={stop}>
          {s.finished ? "Dismiss" : "End sprint"}
        </button>
      </section>
    </aside>
  );
}
