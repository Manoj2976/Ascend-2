import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Clock, Coffee, MapPin, Navigation, Palmtree, Plus, Route, Sparkles, X } from "lucide-react";
import PageHeader, { Empty, Page } from "../components/PageHeader";
import { useStore } from "../lib/store";
import { useNow, useUI } from "../lib/ui";
import { DAY_LONG, DAY_ORDER, DAY_SHORT, duration, entriesOn, fmtDur, fromMin, isHoliday, kindColor, nowNext, toMin, upcomingHolidays, weekMinutesByKind } from "../lib/timetable";
import { fmtDate, fmtTime, toKey } from "../lib/dates";

/*
 * Concept: "Campus Route" — the week is a glass metro/orbit map.
 * Today is an orbital arc with each class as a station and a live "you are
 * here" orb; a day is a winding route with numbered stations; the week is
 * seven route lines whose coloured segments sit at their real time of day.
 * Same data, same add/edit/delete modal, same Telegram reminder behaviour.
 */
const SUBJECT_COLORS = ["#2f6fb8", "#9cc8f2", "#cfe6fb", "#9cc8f2", "#1d3a7a", "#cfe6fb", "#3e7fc4", "#ffffff"];
export const subjectColor = (title = "") => {
  let h = 0;
  for (let i = 0; i < title.length; i++) h = (h * 31 + title.charCodeAt(i)) >>> 0;
  return SUBJECT_COLORS[h % SUBJECT_COLORS.length];
};
const initials = (t = "") => t.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "•";
const clamp01 = (x) => Math.min(1, Math.max(0, x));

function useIsNarrow() {
  const q = "(max-width: 920px)";
  const [narrow, setNarrow] = useState(() => (typeof window !== "undefined" ? window.matchMedia(q).matches : false));
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return narrow;
}

const Badges = memo(function Badges({ e }) {
  return (
    <span className="ttx-badges">
      <span className="ttx-badge" style={{ "--c": kindColor(e.kind) }}><i />{e.kind}</span>
      {e.place && <span className="ttx-badge room"><MapPin size={11} aria-hidden />Platform {e.place}</span>}
    </span>
  );
});

/* Orbital arc: stations placed by clock time, orb = you, right now. */
const Orbit = memo(function Orbit({ today, nowMin, focusId }) {
  const lo = today.length ? Math.min(...today.map((e) => toMin(e.start))) - 20 : 7 * 60;
  const hi = today.length ? Math.max(...today.map((e) => toMin(e.end))) + 20 : 18 * 60;
  const pos = (min) => {
    const a = Math.PI * (1 - clamp01((min - lo) / Math.max(1, hi - lo))); // 180° → 0°
    return { x: 160 + 132 * Math.cos(a), y: 148 - 118 * Math.sin(a) };
  };
  const orb = pos(nowMin);
  const inDay = nowMin >= lo && nowMin <= hi;
  return (
    <svg className="ttr-orbit" viewBox="0 0 320 170" role="img" aria-label={`Today's route with ${today.length} stations`}>
      <defs>
        <linearGradient id="ttr-arc" x1="0" x2="1"><stop offset="0" stopColor="#2f6fb8" /><stop offset="1" stopColor="#cfe6fb" /></linearGradient>
      </defs>
      <path d="M28 148 A132 118 0 0 1 292 148" fill="none" stroke="url(#ttr-arc)" strokeWidth="7" strokeLinecap="round" opacity=".16" />
      <path d="M28 148 A132 118 0 0 1 292 148" fill="none" stroke="url(#ttr-arc)" strokeWidth="2.5" strokeDasharray="0.1 8" strokeLinecap="round" />
      {today.map((e) => {
        const p = pos(toMin(e.start));
        const live = e.id === focusId;
        return (
          <g key={e.id}>
            <circle cx={p.x} cy={p.y} r={live ? 9 : 6.5} fill="#ffffff" stroke={subjectColor(e.title)} strokeWidth={live ? 4 : 3} />
          </g>
        );
      })}
      {inDay && (
        <g className="ttr-orb">
          <circle cx={orb.x} cy={orb.y} r="14" fill="none" stroke="#1d3a7a" strokeWidth="2" opacity=".65" />
          <circle cx={orb.x} cy={orb.y} r="6" fill="#1d3a7a" stroke="#ffffff" strokeWidth="2.5" />
        </g>
      )}
      <text x="28" y="166" fontSize="10" fontWeight="700" fill="currentColor" opacity=".55">{fmtTime(fromMin(lo + 20))}</text>
      <text x="292" y="166" textAnchor="end" fontSize="10" fontWeight="700" fill="currentColor" opacity=".55">{fmtTime(fromMin(hi - 20))}</text>
    </svg>
  );
});

const Hero = memo(function Hero({ tt, now, onEdit, onAdd }) {
  const { current, next, minutesLeft, minutesUntil } = nowNext(tt, now);
  const today = useMemo(() => entriesOn(tt, now.getDay()), [tt, now]);
  const focus = current || next;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const done = today.filter((e) => toMin(e.end) <= nowMin).length;
  return (
    <section className="card ttr-hero" aria-label="Today's campus route">
      <div className="ttr-hero-copy">
        <span className="eyebrow"><Route size={13} aria-hidden /> {DAY_LONG[now.getDay()]} route · {today.length ? `${done}/${today.length} stations done` : "no stations today"}</span>
        {focus ? (
          <button type="button" className="ttr-focus" onClick={() => onEdit(focus)} aria-label={`Edit ${focus.title}`}>
            <span className="ttx-avatar lg" style={{ "--c": subjectColor(focus.title) }} aria-hidden>{initials(focus.title)}</span>
            <span className="ttx-focus-text">
              <span className="ttr-focus-kicker">{current ? "You are here" : "Next station"}</span><strong>{focus.title}</strong>
              <small>{fmtTime(focus.start)} – {fmtTime(focus.end)}{focus.place ? ` · Platform ${focus.place}` : ""}{focus.notes ? ` · ${focus.notes}` : ""}</small>
            </span>
            <span className={`ttx-count ${current ? "live" : ""}`}>{current ? `${fmtDur(minutesLeft)} left` : `in ${fmtDur(minutesUntil)}`}</span>
          </button>
        ) : (
          <div className="ttr-focus static">
            <span className="ttx-avatar lg" style={{ "--c": "#cfe6fb" }} aria-hidden><Coffee size={20} /></span>
            <span className="ttx-focus-text"><strong>{today.length ? "Route complete for today 🎉" : "Nothing scheduled today"}</strong><small>Enjoy the breathing room — or plan a study block.</small></span>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onAdd(now.getDay())}><Plus size={15} /> Add</button>
          </div>
        )}
      </div>
      <Orbit today={today} nowMin={nowMin} focusId={current?.id} />
    </section>
  );
});

/* Holiday: pick a date, mark/remove. No Telegram class notifications that day. */
const HolidayBar = memo(function HolidayBar({ holidays, todayKey, onToggle }) {
  const [date, setDate] = useState(todayKey);
  const marked = isHoliday(holidays, date);
  const upcoming = upcomingHolidays(holidays, todayKey);
  return (
    <section className="card ttr-holiday-bar" aria-label="Holidays">
      <span className="ttr-holiday-icon" aria-hidden><Palmtree size={18} /></span>
      <div className="ttr-holiday-copy">
        <strong>Holiday</strong>
        <small>No Telegram class notifications on a marked date.</small>
        {upcoming.length > 0 && (
          <span className="ttr-holiday-chips">
            {upcoming.map((k) => (
              <span key={k} className="ttr-holiday-chip">
                {fmtDate(k)}
                <button type="button" onClick={() => onToggle(k)} aria-label={`Remove holiday on ${fmtDate(k)}`}><X size={12} /></button>
              </span>
            ))}
          </span>
        )}
      </div>
      <label className="ttr-holiday-date">
        <span className="sr-only">Holiday date</span>
        <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </label>
      <button type="button" className={`btn btn-sm ${marked ? "btn-ghost" : "btn-primary"}`} onClick={() => onToggle(date)}>
        {marked ? "Remove holiday" : date === todayKey ? "Mark today holiday" : "Mark holiday"}
      </button>
    </section>
  );
});

const DayStrip = memo(function DayStrip({ tt, day, today, onPick }) {
  const counts = useMemo(() => Object.fromEntries(DAY_ORDER.map((d) => [d, entriesOn(tt, d).length])), [tt]);
  return (
    <div className="ttx-strip" role="tablist" aria-label="Day of week">
      {DAY_ORDER.map((d) => (
        <button key={d} type="button" role="tab" aria-selected={day === d} aria-label={`${DAY_LONG[d]}${d === today ? ", today" : ""}, ${counts[d]} entries`} className={`${day === d ? "on" : ""} ${d === today ? "today" : ""}`} onClick={() => onPick(d)}>
          <span>{DAY_SHORT[d]}</span>
          <small>{counts[d] ? `${counts[d]} stop${counts[d] > 1 ? "s" : ""}` : "free"}</small>
          {d === today && <i aria-hidden />}
        </button>
      ))}
    </div>
  );
});

const StationCard = memo(function StationCard({ e, n, state, onEdit }) {
  const c = subjectColor(e.title);
  return (
    <button type="button" className={`ttr-station ${state}`} style={{ "--c": c }} onClick={() => onEdit(e)} aria-label={`Station ${n}: edit ${e.title}, ${fmtTime(e.start)} to ${fmtTime(e.end)}${e.place ? `, room ${e.place}` : ""}`}>
      <span className="ttr-station-top">
        <span className="ttr-stop-no" aria-hidden>{String(n).padStart(2, "0")}</span>
        <span className="ttr-station-time">{fmtTime(e.start)} – {fmtTime(e.end)}{state === "live" && <em className="ttx-now">Now</em>}</span>
      </span>
      <strong>{e.title}</strong>
      {e.notes && <small className="ttx-notes">{e.notes}</small>}
      <Badges e={e} />
    </button>
  );
});

/* Day = winding route: stations alternate around a central glass line. */
const DayRoute = memo(function DayRoute({ tt, day, now, onAdd, onEdit }) {
  const list = useMemo(() => entriesOn(tt, day), [tt, day]);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const isToday = day === now.getDay();
  if (!list.length)
    return <Empty icon={<Coffee size={22} />} title={`Nothing on ${DAY_LONG[day]}`} text="A free day. Add a class, lab, study block or break." action={<button className="btn btn-primary btn-sm" onClick={() => onAdd(day)}>Add entry</button>} />;
  const rows = [];
  let nowPlaced = false;
  const nowRow = (
    <div key="now" className="ttr-now-row" aria-label={`Current time ${fmtTime(fromMin(nowMin))}`}>
      <span><Navigation size={12} aria-hidden /> You are here · {fmtTime(fromMin(nowMin))}</span>
    </div>
  );
  list.forEach((e, i) => {
    if (isToday && !nowPlaced && nowMin < toMin(e.start)) { rows.push(nowRow); nowPlaced = true; }
    if (i > 0) {
      const gap = toMin(e.start) - toMin(list[i - 1].end);
      if (gap >= 20) rows.push(<div key={`gap-${e.id}`} className="ttr-interchange"><span>⇄ {fmtDur(gap)} interchange · free until {fmtTime(e.start)}</span></div>);
    }
    const state = isToday && toMin(e.start) <= nowMin && nowMin < toMin(e.end) ? "live" : isToday && toMin(e.end) <= nowMin ? "past" : "";
    rows.push(
      <div key={e.id} className={`ttr-stop ${i % 2 ? "right" : "left"}`}>
        <span className={`ttr-node ${state}`} style={{ "--c": subjectColor(e.title) }} aria-hidden>{initials(e.title)}</span>
        <StationCard e={e} n={i + 1} state={state} onEdit={onEdit} />
      </div>
    );
    if (isToday && !nowPlaced && state === "live") { rows.push(nowRow); nowPlaced = true; }
  });
  if (isToday && !nowPlaced) rows.push(nowRow);
  return <div className="ttr-route" aria-label={`${DAY_LONG[day]} route`}>{rows}</div>;
});

/* Week = route map: seven lines, segments at their real time of day. */
const WeekMap = memo(function WeekMap({ tt, today, onPickDay, onAdd, onEdit }) {
  const byDay = useMemo(() => Object.fromEntries(DAY_ORDER.map((d) => [d, entriesOn(tt, d)])), [tt]);
  const lo = 7 * 60, hi = 18 * 60;
  const pct = (min) => `${clamp01((min - lo) / (hi - lo)) * 100}%`;
  return (
    <div className="ttr-map">
      <div className="ttr-map-scale" aria-hidden><span>7 AM</span><span>10 AM</span><span>1 PM</span><span>4 PM</span><span>6 PM</span></div>
      {DAY_ORDER.map((d) => (
        <section key={d} className={`ttr-line ${d === today ? "today" : ""}`} aria-label={DAY_LONG[d]}>
          <div className="ttr-line-head">
            <button type="button" className="ttx-week-head" onClick={() => onPickDay(d)} aria-label={`Open ${DAY_LONG[d]} route`}>
              <strong>{DAY_SHORT[d]}</strong>{d === today && <em>Today</em>}
            </button>
            <button type="button" className="ttx-add-mini" onClick={() => onAdd(d)} aria-label={`Add entry on ${DAY_LONG[d]}`}><Plus size={14} /></button>
          </div>
          <div className="ttr-track">
            {byDay[d].map((e) => (
              <button key={e.id} type="button" className="ttr-segment" style={{ "--c": subjectColor(e.title), left: pct(toMin(e.start)), width: `max(34px, ${(Math.max(20, duration(e)) / (hi - lo)) * 100}%)` }}
                onClick={() => onEdit(e)} title={`${e.title} · ${fmtTime(e.start)}–${fmtTime(e.end)}${e.place ? ` · ${e.place}` : ""}`}
                aria-label={`Edit ${e.title}, ${DAY_LONG[d]} ${fmtTime(e.start)} to ${fmtTime(e.end)}`}>
                {initials(e.title)}
              </button>
            ))}
            {!byDay[d].length && <span className="ttr-free-line">free day</span>}
          </div>
          {byDay[d].length > 0 && (
            <div className="ttr-line-names">
              {byDay[d].map((e) => (
                <button key={e.id} type="button" onClick={() => onEdit(e)} style={{ "--c": subjectColor(e.title) }}>
                  <i aria-hidden />{fmtTime(e.start)} {e.title}{e.place ? ` · ${e.place}` : ""}
                </button>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
});

export default function Timetable() {
  const { state, toggleHoliday } = useStore();
  const { openTT } = useUI();
  const now = useNow();
  const narrow = useIsNarrow();
  const tt = state.timetable;
  const [view, setView] = useState(narrow ? "day" : "week");
  const [day, setDay] = useState(now.getDay());
  const [picked, setPicked] = useState(false);
  const holidays = state.holidays || [];
  const todayKey = toKey(now);
  useEffect(() => { if (!picked) setView(narrow ? "day" : "week"); }, [narrow, picked]);

  const onAdd = useCallback((d = day, start) => {
    const defaults = { day: d };
    if (start) Object.assign(defaults, { start, end: fromMin(Math.min(toMin(start) + 60, 24 * 60 - 1)) });
    openTT(null, defaults);
  }, [day, openTT]);
  const onEdit = useCallback((e) => openTT(e), [openTT]);
  const pickDay = useCallback((d) => { setDay(d); setPicked(true); setView("day"); }, []);
  const stats = useMemo(() => weekMinutesByKind(tt), [tt]);
  const totalMin = useMemo(() => tt.reduce((a, e) => a + Math.max(0, duration(e)), 0), [tt]);

  return (
    <Page>
      <PageHeader
        title="Time Table"
        subtitle={tt.length ? `Campus route · ${tt.length} stations · ${fmtDur(totalMin)} a week` : "Your weekly classes, labs and study blocks"}
        actions={<>
          <div className="seg seg-sm" role="tablist" aria-label="View">
            {[["day", "Route"], ["week", "Map"]].map(([v, label]) => (
              <button key={v} role="tab" aria-selected={view === v} className={view === v ? "on" : ""} onClick={() => { setPicked(true); setView(v); }}>{label}</button>
            ))}
          </div>
          <button className="btn btn-primary" onClick={() => onAdd(day)}><Plus size={16} /> Add</button>
        </>}
      />

      <Hero tt={tt} now={now} onEdit={onEdit} onAdd={onAdd} />
      <HolidayBar holidays={holidays} todayKey={todayKey} onToggle={toggleHoliday} />

      {tt.length > 0 && (
        <div className="kpi-row" aria-label="Timetable summary">
          <div className="kpi"><span>Stations</span><strong>{tt.length}</strong><small>weekly entries</small></div>
          <div className="kpi"><span>Weekly load</span><strong>{fmtDur(totalMin)}</strong><small>scheduled time</small></div>
          <div className="kpi"><span>Active days</span><strong>{new Set(tt.map((e) => e.day)).size}</strong><small>of 7 days</small></div>
          {stats.map((s) => <div className="kpi" key={s.id}><span>{s.id}</span><strong>{fmtDur(s.minutes)}</strong><small>per week</small></div>)}
        </div>
      )}

      {tt.length === 0 ? (
        <div className="card"><Empty icon={<CalendarDays size={24} />} title="Build your weekly timetable" text="Add your classes and labs first, then fill the gaps with study blocks. Telegram reminders use each entry's time and place." action={<button className="btn btn-primary btn-sm" onClick={() => onAdd()}>Add first entry</button>} /></div>
      ) : (
        <section className="card ttx-card">
          <DayStrip tt={tt} day={day} today={now.getDay()} onPick={pickDay} />
          {view === "week" ? (
            <WeekMap tt={tt} today={now.getDay()} onPickDay={pickDay} onAdd={onAdd} onEdit={onEdit} />
          ) : (
            <>
              <div className="ttx-day-head"><h4>{DAY_LONG[day]} route{day === now.getDay() ? " · Today" : ""}</h4><button type="button" className="btn btn-ghost btn-sm" onClick={() => onAdd(day)}><Plus size={14} /> Add</button></div>
              {/* key={day}: fresh mount per day so stations always paint
                  their text after switching days (no stale skipped render) */}
              <DayRoute key={day} tt={tt} day={day} now={now} onAdd={onAdd} onEdit={onEdit} />
            </>
          )}
          <p className="ttx-hint"><Clock size={13} aria-hidden /> Tap any station to edit or delete it. Class &amp; Lab entries can send a Telegram heads-up before they start.</p>
        </section>
      )}
    </Page>
  );
}
