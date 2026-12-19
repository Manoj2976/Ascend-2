import { addDays, daysBetween, dowOf, dueDate, toKey } from "./dates.js";

// Does this task have an occurrence on the given day?
export const occursOn = (t, key) => {
  switch (t.repeat) {
    case "daily":
      return key >= t.date;
    case "weekdays": {
      if (key < t.date) return false;
      const d = dowOf(key);
      return d >= 1 && d <= 5;
    }
    case "weekly":
      return key >= t.date && dowOf(key) === dowOf(t.date);
    default:
      return key === t.date;
  }
};

export const isDone = (t, key) => (t.doneDates || []).includes(key);

const byTime = (a, b) => (a.time || "99:99").localeCompare(b.time || "99:99") || a.title.localeCompare(b.title);

export const tasksOn = (tasks, key) => tasks.filter((t) => occursOn(t, key)).sort(byTime);

export const dayStats = (tasks, key) => {
  const list = tasksOn(tasks, key);
  const done = list.filter((t) => isDone(t, key)).length;
  return { total: list.length, done, pct: list.length ? done / list.length : 0 };
};

// open | upcoming | ringing | missed | done
export function taskStatus(t, key, now, windowMin) {
  if (isDone(t, key)) return { state: "done" };
  const today = toKey(now);
  if (!t.time) return { state: key < today ? "missed" : "open" };
  const due = dueDate(key, t.time);
  const end = new Date(due.getTime() + windowMin * 60000);
  if (now < due) return { state: "upcoming", due, end };
  if (now <= end) return { state: "ringing", due, end };
  return { state: "missed", due, end };
}

// Non-repeating tasks from earlier days that were never ticked
export const overdueTasks = (tasks, today) =>
  tasks.filter((t) => (!t.repeat || t.repeat === "none") && t.date < today && !isDone(t, t.date));

const CAT_HINTS = [
  [/leetcode|dsa|array|graph|tree|dp\b|problem|algorithm|hackerrank|codeforces/i, "DSA"],
  [/aptitude|quant|reasoning|verbal/i, "Aptitude"],
  [/\bos\b|dbms|cn\b|oops|sql|operating|network|system design/i, "Core CS"],
  [/project|build|deploy|feature|bug|commit|github/i, "Projects"],
  [/mock|speak|english|presentation|communication|gd\b/i, "Communication"],
  [/resume|interview|apply|application|referral|linkedin/i, "Placement"],
  [/bath|gym|workout|run|walk|sleep|water|yoga|meditat/i, "Health"],
];

export const guessCategory = (title) => {
  for (const [re, cat] of CAT_HINTS) if (re.test(title)) return cat;
  return "Personal";
};

export const isRepeating = (t) => ["daily", "weekdays", "weekly"].includes(t.repeat);

// Occurrence keys in [from, to], stepping by the repeat rule instead of
// testing every calendar day (weekly jumps 7 days at a time).
export function occurrenceKeys(t, from, to) {
  if (!t.date || from > to) return [];
  if (!isRepeating(t)) return t.date >= from && t.date <= to ? [t.date] : [];
  const start = from < t.date ? t.date : from;
  if (start > to) return [];
  const out = [];
  if (t.repeat === "weekly") {
    const offset = (dowOf(t.date) - dowOf(start) + 7) % 7;
    for (let key = addDays(start, offset); key <= to; key = addDays(key, 7)) out.push(key);
    return out;
  }
  const n = daysBetween(start, to);
  for (let i = 0; i <= n; i++) {
    const key = addDays(start, i);
    if (t.repeat === "daily" || (dowOf(key) >= 1 && dowOf(key) <= 5)) out.push(key);
  }
  return out;
}

const rowSort = (a, b) =>
  a.key.localeCompare(b.key) || (a.t.time || "99:99").localeCompare(b.t.time || "99:99") || a.t.title.localeCompare(b.t.title);

/**
 * Rows for the Tasks page. Overdue/search/all include EVERY incomplete past
 * occurrence (no 14-day cut-off); upcoming stays bounded to 14 days for
 * repeating tasks, while one-off tasks are always included on their date.
 * Completed rows come from doneDates, so no long date range is scanned.
 */
export function buildTaskRows(tasks, { today, filter = "Upcoming", category = "All", query = "" } = {}) {
  const needle = query.trim().toLowerCase();
  const yesterday = addDays(today, -1);
  const horizon = addDays(today, 14);
  const rows = new Map();
  // Searching is global: an old open task must be findable from any tab.
  const view = needle ? "All" : filter;
  const add = (t, key) => {
    if (category !== "All" && t.category !== category) return;
    if (needle && !t.title.toLowerCase().includes(needle)) return;
    rows.set(`${t.id}:${key}`, { t, key, done: isDone(t, key) });
  };
  const addRange = (t, from, to, keep) => {
    for (const key of occurrenceKeys(t, from, to)) if (keep(key)) add(t, key);
  };

  for (const t of tasks) {
    if (!t.date) continue;
    // Filter by title/category before expanding occurrences (cheap for search).
    if (category !== "All" && t.category !== category) continue;
    if (needle && !t.title.toLowerCase().includes(needle)) continue;

    if (view === "Today") {
      if (occursOn(t, today)) add(t, today);
    } else if (view === "Upcoming") {
      addRange(t, today, isRepeating(t) ? horizon : t.date, (key) => key >= today && !isDone(t, key));
    } else if (view === "Overdue") {
      addRange(t, t.date, yesterday, (key) => !isDone(t, key));
    } else if (view === "Completed") {
      for (const key of t.doneDates || []) if (occursOn(t, key)) add(t, key);
    } else {
      // All (and search within it): all open past + bounded future + one-offs
      // on any date + every completed occurrence recorded in doneDates.
      addRange(t, t.date, yesterday, (key) => !isDone(t, key));
      addRange(t, today, isRepeating(t) ? horizon : t.date, () => true);
      for (const key of t.doneDates || []) if (occursOn(t, key)) add(t, key);
    }
  }
  const out = [...rows.values()];
  return view === "Completed" ? out.sort((a, b) => rowSort(b, a)) : out.sort(rowSort);
}
