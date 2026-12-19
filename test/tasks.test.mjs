import test from "node:test";
import assert from "node:assert/strict";
import { buildTaskRows, occurrenceKeys } from "../src/lib/tasks.js";

const today = "2026-12-18";
const tasks = [
  { id: "1", title: "OOPS", date: "2026-11-01", repeat: "none", category: "Core CS", doneDates: [] },
  { id: "2", title: "Attendance", date: "2026-11-30", repeat: "daily", category: "Personal", doneDates: ["2026-12-17", "2026-12-18"] },
  { id: "3", title: "Future exam", date: "2027-03-01", repeat: "none", category: "Personal", doneDates: [] },
  { id: "4", title: "Weekly DSA", date: "2026-11-02", repeat: "weekly", category: "DSA", doneDates: [] },
  { id: "5", title: "Weekday gym", date: "2026-12-14", repeat: "weekdays", category: "Health", doneDates: [] },
];

test("overdue includes every incomplete past occurrence, however old", () => {
  const rows = buildTaskRows(tasks, { today, filter: "Overdue" });
  assert.ok(rows.some((r) => r.t.title === "OOPS" && r.key === "2026-11-01"));
  assert.equal(rows.filter((r) => r.t.title === "Attendance").length, 17); // 30 Nov–16 Dec
  assert.ok(!rows.some((r) => r.key >= today));
});

test("search finds old open tasks from any tab", () => {
  assert.equal(buildTaskRows(tasks, { today, filter: "Upcoming", query: "oops" }).length, 1);
});

test("upcoming includes far-future one-offs, bounds repeating to 14 days", () => {
  const rows = buildTaskRows(tasks, { today, filter: "Upcoming" });
  assert.ok(rows.some((r) => r.t.title === "Future exam"));
  assert.ok(rows.filter((r) => r.t.title === "Attendance").every((r) => r.key <= "2027-01-01"));
});

test("completed comes from doneDates, newest first", () => {
  assert.deepEqual(buildTaskRows(tasks, { today, filter: "Completed" }).map((r) => r.key), ["2026-12-18", "2026-12-17"]);
});

test("weekdays/weekly occurrence stepping", () => {
  assert.deepEqual(occurrenceKeys(tasks[4], "2026-12-14", "2026-12-20"), ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"]);
  assert.deepEqual(occurrenceKeys(tasks[3], "2026-12-01", "2026-12-31"), ["2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
});
