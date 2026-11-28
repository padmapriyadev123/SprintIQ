import Sprintburndownchart from "./Sprintburndownchart";
import Teamworkloadchart from "./Teamworkloadchart";
import Sprintvelocitychart from "./Sprintvelocitychart";
import { COLS, RING_RADIUS, RING_CIRC } from "../constants";
import { formatDate, timeAgo } from "../utils/helpers";

export default function Dashboard({
  projects = [],
  sprints = [],
  tasks = [],
  stats,
  projectStats = [],
  recentTasks = [],
  activeSprintList = [],
  projectOf,
  setTab,
}) {
  return (
    <>
      <div className="stats">
        <div className="card">
          <small>Total Projects</small>
          <h2>{projects.length}</h2>
          <p className="muted">{stats.total} tasks across them</p>
        </div>
        <div className="card">
          <small>Active Sprints</small>
          <h2>{stats.activeSprints}</h2>
          <p className="muted">{sprints.length} total</p>
        </div>
        <div className="card">
          <small>Pending Tasks</small>
          <h2>{stats.pending}</h2>
          <p className="trend down">{stats.total} total</p>
        </div>
        <div className="card">
          <small>Completed</small>
          <h2>{stats.done}</h2>
          <p className="trend up">{stats.pct}% done</p>
        </div>
      </div>

      <div className="dash-grid">
        <div className="card">
          <h3>Project Overview</h3>
          {projectStats.length === 0 && <p className="muted">No projects yet. Create one in the Projects tab.</p>}
          {projectStats.map((p) => (
            <div key={p.id} className="row">
              <div>
                <b>{p.key}</b> {p.name} ({p.total})
              </div>
              <div className="row-progress">
                <div className="bar"><div style={{ width: p.progress + "%" }}></div></div>
                <span className="pct">{p.progress}%</span>
              </div>
            </div>
          ))}
        </div>

        <div className="card center">
          <h3>Overall Progress</h3>
          <div className="circle-wrap">
            <div className="ring">
              <svg viewBox="0 0 100 100" width="120" height="120" aria-hidden="true">
                <circle className="ring-bg" cx="50" cy="50" r={RING_RADIUS} />
                <circle
                  className="ring-fg"
                  cx="50"
                  cy="50"
                  r={RING_RADIUS}
                  strokeDasharray={RING_CIRC}
                  strokeDashoffset={RING_CIRC * (1 - stats.pct / 100)}
                  transform="rotate(-90 50 50)"
                />
              </svg>
              <span className="ring-label">{stats.pct}%</span>
            </div>
            <p className="muted">{stats.done} of {stats.total} tasks done</p>
          </div>
        </div>
      </div>

      <div className="dash-grid even">
        <div className="card">
          <h3>Task Breakdown</h3>
          {stats.total === 0 ? (
            <p className="muted">No tasks yet. Add one from the Board tab.</p>
          ) : (
            <>
              <div className="stack" role="img" aria-label="Tasks by status">
                {stats.byStatus
                  .filter((s) => s.count > 0)
                  .map((s) => (
                    <div
                      key={s.k}
                      className="stack-seg"
                      style={{ width: `${(s.count / stats.total) * 100}%`, background: s.color }}
                      title={`${s.label}: ${s.count}`}
                    ></div>
                  ))}
              </div>
              <div className="legend">
                {stats.byStatus.map((s) => (
                  <div key={s.k} className="legend-row">
                    <span className="status-dot" style={{ background: s.color }}></span>
                    <span className="legend-label">{s.label}</span>
                    <b>{s.count}</b>
                    <span className="pct">{Math.round((s.count / stats.total) * 100)}%</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="card">
          <h3>Active Sprints</h3>
          {activeSprintList.length === 0 ? (
            <p className="muted">No active sprint. Create one in the Sprints tab.</p>
          ) : (
            activeSprintList.map((s) => (
              <div key={s.id} className="sprint-mini">
                <div className="sprint-mini-head">
                  <b>{s.name}</b>
                  <span className={`sprint-left ${s.left !== null && s.left < 0 ? "late" : ""}`}>
                    {s.left === null
                      ? ""
                      : s.left < 0
                      ? `Ended ${Math.abs(s.left)}d ago`
                      : s.left === 0
                      ? "Ends today"
                      : `${s.left} day${s.left === 1 ? "" : "s"} left`}
                  </span>
                </div>
                <p className="muted">
                  {projectOf(s.projectId)?.name || "No project"} • {formatDate(s.startDate)} → {formatDate(s.endDate)}
                </p>
                <div className="bar big"><div style={{ width: s.elapsed + "%" }}></div></div>
                <p className="muted">{s.elapsed}% of sprint time elapsed</p>
                {s.goal && <p className="sprint-goal">🎯 {s.goal}</p>}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="dash-grid even">
        <Sprintburndownchart sprints={sprints} tasks={tasks} />
        <Teamworkloadchart tasks={tasks} />
      </div>
      <Sprintvelocitychart sprints={sprints} tasks={tasks} />

      <div className="card block">
        <div className="card-head">
          <h3>Recent Tasks</h3>
          <button className="link-btn" onClick={() => setTab("board")}>Open board</button>
        </div>
        {recentTasks.length === 0 ? (
          <p className="muted">No tasks yet. Create your first task on the Board.</p>
        ) : (
          recentTasks.map((t) => {
            const col = COLS[t.status];
            const c = col?.color || "var(--text-faint)";
            return (
              <div key={t.id} className="task-row">
                <span className="status-dot" style={{ background: c }}></span>
                <span className="task-row-title">{t.title}</span>
                <span className="chip-key">{projectOf(t.projectId)?.key || "TASK"}</span>
                <span className="pill" style={{ background: `color-mix(in srgb, ${c} 22%, transparent)` }}>
                  {col?.label || t.status}
                </span>
                <span className="muted task-row-time">{timeAgo(t.updatedAt || t.createdAt)}</span>
              </div>
            );
          })
        )}
      </div>

      <h3 className="section-title">Recent Projects</h3>
      {projectStats.length === 0 ? (
        <div className="card small muted">Nothing here yet.</div>
      ) : (
        <div className="grid3">
          {[...projectStats].reverse().slice(0, 6).map((p) => (
            <div key={p.id} className="card small">
              <b>{p.key}</b> - {p.name} • {p.total} task{p.total === 1 ? "" : "s"}
            </div>
          ))}
        </div>
      )}
    </>
  );
}