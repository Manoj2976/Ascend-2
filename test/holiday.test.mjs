import test from "node:test";
import assert from "node:assert/strict";
import { isHoliday, normalizeHolidays, toggleHoliday, upcomingHolidays } from "../src/lib/timetable.js";

test("holidays normalize, dedupe and sort; junk is dropped", () => {
  assert.deepEqual(normalizeHolidays(["2026-12-25", "2026-12-19", "2026-12-19", "nope", 5, null]), ["2026-12-19", "2026-12-25"]);
  assert.deepEqual(normalizeHolidays(undefined), []); // old data without the field
});

test("toggle marks and unmarks a specific date", () => {
  assert.deepEqual(toggleHoliday([], "2026-12-19"), ["2026-12-19"]);
  assert.deepEqual(toggleHoliday(["2026-12-19"], "2026-12-19"), []);
  assert.equal(isHoliday(["2026-12-19"], "2026-12-19"), true);
  assert.equal(isHoliday(["2026-12-19"], "2026-12-20"), false);
});

test("upcoming holidays exclude past dates", () => {
  assert.deepEqual(upcomingHolidays(["2026-12-18", "2026-12-19", "2027-01-01"], "2026-12-19"), ["2026-12-19", "2027-01-01"]);
});
