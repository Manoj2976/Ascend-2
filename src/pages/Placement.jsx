import { memo, useCallback, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, Briefcase, CalendarDays, ExternalLink, Plus,
  Search, Sparkles, Trophy, X,
} from "lucide-react";
import PageHeader, { Empty, Page } from "../components/PageHeader";
import { useStore } from "../lib/store";
import { useUI } from "../lib/ui";
import { APP_STATUSES, STATUS_COLORS } from "../lib/constants";
import { fmtDate } from "../lib/dates";
import { safeExternalUrl } from "../lib/safeUrl";

const ACTIVE = ["Wishlist", "Applied", "Online Test", "Interview"];
const initials = (name = "?") =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

const AppCard = memo(function AppCard({ app, status, onOpen, onMove }) {
  const idx = APP_STATUSES.indexOf(status);
  const color = STATUS_COLORS[status];
  return (
    <article className="kcard" style={{ "--c": color }}>
      <button type="button" className="kcard-main" onClick={() => onOpen(app)}
        aria-label={`Open ${app.company}${app.role ? `, ${app.role}` : ""}`}>
        <span className="kavatar" aria-hidden="true">{initials(app.company)}</span>
        <span className="kcard-title">
          <strong>{app.company}</strong>
          <span>{app.role || "Role not added"}</span>
        </span>
      </button>
      {app.notes && <p className="knote">{app.notes}</p>}
      <div className="kfoot">
        <span className="kdate"><CalendarDays size={13} />{fmtDate(app.date, { month: "short", day: "numeric", year: "numeric" })}</span>
        <span className="kactions">
          {safeExternalUrl(app.link) && (
            <a className="icon-btn sm" href={safeExternalUrl(app.link)} target="_blank" rel="noopener noreferrer"
              aria-label={`Open ${app.company} link`} title="Open link">
              <ExternalLink size={14} />
            </a>
          )}
          <button type="button" className="icon-btn sm" disabled={idx === 0}
            onClick={() => onMove(app, -1)}
            aria-label={`Move ${app.company} back to ${APP_STATUSES[idx - 1] || ""}`} title="Previous stage">
            <ArrowLeft size={14} />
          </button>
          <button type="button" className="icon-btn sm kmove-next" disabled={idx === APP_STATUSES.length - 1}
            onClick={() => onMove(app, 1)}
            aria-label={`Move ${app.company} forward to ${APP_STATUSES[idx + 1] || ""}`} title="Next stage">
            <ArrowRight size={14} />
          </button>
        </span>
      </div>
    </article>
  );
});

export default function Placement() {
  const { state, updateApp } = useStore();
  const { openApp } = useUI();
  const apps = state.applications;
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("All");
  const [sort, setSort] = useState("recent");

  const move = useCallback((a, dir) => {
    const i = APP_STATUSES.indexOf(a.status) + dir;
    if (i >= 0 && i < APP_STATUSES.length) updateApp(a.id, { status: APP_STATUSES[i] });
  }, [updateApp]);

  const { byStatus, counts, active, interviews, offers, shown } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const visible = apps.filter((a) =>
      (stage === "All" || a.status === stage) &&
      (!q || `${a.company} ${a.role || ""} ${a.notes || ""}`.toLowerCase().includes(q)));
    const sorted = [...visible].sort((a, b) =>
      sort === "company" ? a.company.localeCompare(b.company)
      : sort === "oldest" ? String(a.date).localeCompare(String(b.date))
      : String(b.date).localeCompare(String(a.date)));
    const byStatus = new Map(APP_STATUSES.map((st) => [st, []]));
    for (const a of sorted) if (byStatus.has(a.status)) byStatus.get(a.status).push(a);
    const counts = Object.fromEntries(APP_STATUSES.map((st) => [st, 0]));
    for (const a of apps) if (a.status in counts) counts[a.status] += 1;
    return {
      byStatus, counts, shown: visible.length,
      active: apps.filter((a) => ACTIVE.includes(a.status)).length,
      interviews: counts.Interview || 0, offers: counts.Offer || 0,
    };
  }, [apps, query, stage, sort]);

  const stages = stage === "All" ? APP_STATUSES : [stage];
  const filtering = query.trim() || stage !== "All";

  return (
    <Page>
      <PageHeader
        title="Placement tracker"
        subtitle="Every company, stage and next move — at a glance."
        actions={<button className="btn btn-primary" onClick={() => openApp()}><Plus size={16} /> Add company</button>}
      />

      {apps.length === 0 ? (
        <div className="card placement-empty">
          <Empty icon={<Briefcase size={24} />} title="Track every application"
            text="Add companies you're targeting and move them through Wishlist → Applied → Test → Interview → Offer."
            action={<button className="btn btn-primary btn-sm" onClick={() => openApp()}>Add your first company</button>} />
        </div>
      ) : (
        <>
          <section className="card placement-hero" aria-label="Placement summary">
            <div className="placement-stats">
              <div><strong>{apps.length}</strong><span>Companies</span></div>
              <div><strong>{active}</strong><span>In progress</span></div>
              <div><strong>{interviews}</strong><span>Interviews</span></div>
              <div className="placement-offer-stat"><strong>{offers}</strong><span>Offers</span></div>
            </div>
            <div className="placement-funnel" role="img"
              aria-label={APP_STATUSES.map((s) => `${s}: ${counts[s]}`).join(", ")}>
              {APP_STATUSES.map((s) => counts[s] > 0 && (
                <span key={s} style={{ flexGrow: counts[s], background: STATUS_COLORS[s] }} title={`${s}: ${counts[s]}`} />
              ))}
            </div>
            <div className="placement-legend">
              {APP_STATUSES.map((s) => (
                <button key={s} type="button" className={stage === s ? "on" : ""}
                  onClick={() => setStage(stage === s ? "All" : s)} aria-pressed={stage === s}>
                  <i style={{ background: STATUS_COLORS[s] }} />{s}<b>{counts[s]}</b>
                </button>
              ))}
            </div>
          </section>

          <div className="placement-toolbar">
            <label className="placement-search">
              <Search size={16} aria-hidden="true" />
              <input value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Search company, role or notes…" aria-label="Search applications" />
              {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={15} /></button>}
            </label>
            <label className="placement-sort">
              <span>Sort</span>
              <select className="input input-sm" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort applications">
                <option value="recent">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="company">Company A–Z</option>
              </select>
            </label>
          </div>

          {shown === 0 ? (
            <div className="card placement-empty">
              <Empty icon={<Search size={24} />} title="No matches"
                text="Try another search or stage."
                action={<button className="btn btn-ghost btn-sm" onClick={() => { setQuery(""); setStage("All"); }}>Clear filters</button>} />
            </div>
          ) : (
            <div className={`kanban${stage !== "All" ? " kanban-single" : ""}`}>
              {stages.map((s) => {
                const list = byStatus.get(s) || [];
                return (
                  <section key={s} className="kcol" style={{ "--c": STATUS_COLORS[s] }} aria-label={`${s}, ${list.length} shown`}>
                    <header className="kcol-head">
                      <span className="kcol-dot" aria-hidden="true" />
                      <h2>{s}</h2>
                      <span className="kcount">{list.length}</span>
                    </header>
                    <div className="kcol-body">
                      {list.map((a) => <AppCard key={a.id} app={a} status={s} onOpen={openApp} onMove={move} />)}
                      {list.length === 0 && (
                        <div className="kempty">
                          {s === "Offer" ? <Trophy size={18} /> : <Sparkles size={18} />}
                          <span>{filtering ? "Nothing here matches." : s === "Offer" ? "Your offer will land here." : `No companies in ${s} yet.`}</span>
                        </div>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </Page>
  );
}
