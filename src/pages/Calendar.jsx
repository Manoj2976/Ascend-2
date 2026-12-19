import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import PageHeader, { Empty, Page } from "../components/PageHeader";
import TaskItem from "../components/TaskItem";
import { useStore } from "../lib/store";
import { useUI } from "../lib/ui";
import { isDone, tasksOn } from "../lib/tasks";
import { catColor } from "../lib/constants";
import { fmtDate, fromKey, monthKey, monthLabel, monthMatrix, shiftMonth, todayKey } from "../lib/dates";

const DOW = ["S", "M", "T", "W", "T", "F", "S"];

export default function Calendar() {
  const { state } = useStore();
  const { openTask } = useUI();
  const today = todayKey();
  const [month, setMonth] = useState(monthKey());
  const [selected, setSelected] = useState(today);

  const [y, m] = month.split("-").map(Number);
  const weeks = useMemo(() => monthMatrix(y, m - 1), [y, m]);
  // Compute each visible day once (was: tasksOn + dayStats per cell, twice).
  const dayData = useMemo(() => {
    const map = new Map();
    for (const key of weeks.flat()) {
      const list = tasksOn(state.tasks, key);
      const done = list.filter((t) => isDone(t, key)).length;
      map.set(key, {
        list,
        done,
        total: list.length,
        pct: list.length ? done / list.length : 0,
        cats: [...new Set(list.map((t) => t.category))].slice(0, 3),
      });
    }
    return map;
  }, [weeks, state.tasks]);
  const selectedData = useMemo(() => {
    const hit = dayData.get(selected);
    if (hit) return hit;
    const list = tasksOn(state.tasks, selected);
    return { list, done: list.filter((t) => isDone(t, selected)).length, total: list.length };
  }, [dayData, selected, state.tasks]);
  const dayTasks = selectedData.list;
  const sStats = { done: selectedData.done, total: selectedData.total };

  const go = (n) => setMonth((p) => shiftMonth(p, n));
  const jumpToday = () => {
    setMonth(monthKey());
    setSelected(today);
  };

  return (
    <Page>
      <PageHeader
        title="Calendar"
        subtitle="Tap a day to see or plan its tasks"
        actions={
          <button className="btn btn-primary" onClick={() => openTask(null, { date: selected })}>
            <Plus size={16} /> Add to {fmtDate(selected, { month: "short", day: "numeric" })}
          </button>
        }
      />
      <div className="grid cal-grid">
        <section className="card cal">
          <div className="cal-head">
            <h3>{monthLabel(month)}</h3>
            <div className="row gap">
              <button className="btn btn-ghost btn-sm" onClick={jumpToday}>
                Today
              </button>
              <button className="icon-btn" onClick={() => go(-1)} aria-label="Previous month">
                <ChevronLeft size={18} />
              </button>
              <button className="icon-btn" onClick={() => go(1)} aria-label="Next month">
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          <div className="cal-dow">
            {DOW.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="cal-body">
            {weeks.flat().map((key) => {
              const inMonth = key.slice(0, 7) === month;
              const s = dayData.get(key);
              const cats = s.cats;
              const cls = ["cal-day", !inMonth && "out", key === today && "is-today", key === selected && "sel", s.total > 0 && s.done === s.total && "all-done"]
                .filter(Boolean)
                .join(" ");
              return (
                <button key={key} className={cls} onClick={() => setSelected(key)} aria-label={`${fmtDate(key)}: ${s.done} of ${s.total} done${cats.length ? `, categories ${cats.join(", ")}` : ""}`} title={cats.length ? `Categories: ${cats.join(", ")}` : undefined}>
                  <span className="cal-num">{fromKey(key).getDate()}</span>
                  <span className="cal-dots">
                    {cats.map((c) => (
                      <i key={c} style={{ background: catColor(c) }} />
                    ))}
                  </span>
                  {s.total > 0 && (
                    <span className="cal-prog">
                      <b style={{ width: `${s.pct * 100}%` }} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <section className="card cal-side">
          <div className="card-head">
            <div>
              <h3>{fmtDate(selected, { weekday: "long", month: "long", day: "numeric" })}</h3>
              <span className="muted small">
                {sStats.total ? `${sStats.done}/${sStats.total} completed` : "No tasks"}
              </span>
            </div>
          </div>
          {dayTasks.length === 0 ? (
            <Empty title="Free day" text="Nothing scheduled." action={<button className="btn btn-ghost btn-sm" onClick={() => openTask(null, { date: selected })}>Plan something</button>} />
          ) : (
            <div className="list">
              {dayTasks.map((t) => (
                <TaskItem key={t.id} task={t} dateKey={selected} />
              ))}
            </div>
          )}
        </section>
      </div>
    </Page>
  );
}
