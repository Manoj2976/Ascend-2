import Select from "../components/Select";
import { useEffect, useMemo, useState } from "react";
import { ListChecks, Plus, Search } from "lucide-react";
import { Empty, Page } from "../components/PageHeader";
import PageHeader from "../components/PageHeader";
import TaskItem from "../components/TaskItem";
import { useStore } from "../lib/store";
import { useUI } from "../lib/ui";
import { buildTaskRows } from "../lib/tasks";
import { addDays, fmtDate, todayKey } from "../lib/dates";
import { CATEGORIES } from "../lib/constants";

const FILTERS = ["Upcoming", "Today", "Overdue", "Completed", "All"];

export default function Tasks() {
  const { state } = useStore();
  const { openTask } = useUI();
  const [filter, setFilter] = useState("Upcoming");
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const today = todayKey();

  // Overdue/search include every incomplete past occurrence; upcoming
  // repeating tasks stay bounded to 14 days (see lib/tasks.js).
  const rows = useMemo(
    () => buildTaskRows(state.tasks, { today, filter, category: cat, query: q }),
    [state.tasks, filter, cat, q, today]
  );

  // Always open a tab at the top instead of inheriting a mid-list scroll.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [filter]);

  const groups = useMemo(() => {
    const m = new Map();
    for (const r of rows) {
      if (!m.has(r.key)) m.set(r.key, []);
      m.get(r.key).push(r);
    }
    return [...m.entries()];
  }, [rows]);

  const label = (key) => (key === today ? "Today" : key === addDays(today, 1) ? "Tomorrow" : key === addDays(today, -1) ? "Yesterday" : fmtDate(key, { weekday: "long", month: "short", day: "numeric" }));

  return (
    <Page>
      <PageHeader
        title="Tasks"
        subtitle={q.trim() ? "Searching all tasks, including older overdue ones" : filter === "Overdue" ? "Every incomplete task from before today" : "Next 14 days, plus every older overdue task"}
        actions={
          <button className="btn btn-primary" onClick={() => openTask()}>
            <Plus size={16} /> New task
          </button>
        }
      />
      <div className="toolbar">
        <div className="seg">
          {FILTERS.map((f) => (
            <button key={f} className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>
              {f}
            </button>
          ))}
        </div>
        <div className="row gap grow end">
          <Select className="input input-sm" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter by category">
            <option>All</option>
            {CATEGORIES.map((c) => (
              <option key={c.id}>{c.id}</option>
            ))}
          </Select>
          <div className="search">
            <Search size={15} />
            <input placeholder="Search tasks" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="card">
          <Empty icon={<ListChecks size={24} />} title="Nothing here" text="No tasks match this view." />
        </div>
      ) : (
        groups.map(([key, items]) => (
          <section key={key} className="card day-group">
            <h4 className="day-label">
              {label(key)} <span className="muted small">{items.filter((r) => r.done).length}/{items.length}</span>
            </h4>
            <div className="list">
              {items.map(({ t }) => (
                <TaskItem key={`${t.id}:${key}`} task={t} dateKey={key} />
              ))}
            </div>
          </section>
        ))
      )}
    </Page>
  );
}
