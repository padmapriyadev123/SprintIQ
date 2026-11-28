import { useMemo, useState } from "react";
import TaskDetailsModal from "./Taskdetailsmodal";
import { COLS, PRIORITIES, PINK, PINK_DARK, INK } from "./boardConstants";

/* Scoped styles (prefixed "siq-cal-") so they never clash with App.css.
   Dark mode matches either a ".dark" ancestor class or a data-theme="dark"
   attribute, same convention used across Board/Projects/Team. */
const CSS = `
.siq-cal { color: ${INK}; }

.siq-cal-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 14px; margin-bottom: 18px; }
.siq-cal-head h2 { margin: 0 0 4px; font-size: 20px; font-weight: 700; color: ${INK}; }
.siq-cal-head p { margin: 0; font-size: 13px; color: #8a6f7b; }

.siq-cal-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.siq-cal-navbtn {
  height: 34px; padding: 0 12px; font: inherit; font-size: 13px; font-weight: 600;
  color: ${INK}; background: #fff; border: 1px solid #f3c6d5; border-radius: 8px; cursor: pointer;
}
.siq-cal-navbtn:hover { background: #fff5f7; }
.siq-cal-navbtn:disabled { opacity: 0.5; cursor: default; }
.siq-cal-title { font-size: 14px; font-weight: 700; color: ${INK}; min-width: 150px; text-align: center; }

.siq-cal-viewtabs { display: flex; gap: 4px; background: #fff5f7; border: 1px solid #f8d7e0; border-radius: 8px; padding: 3px; }
.siq-cal-viewtab { height: 28px; padding: 0 12px; font: inherit; font-size: 12.5px; font-weight: 600; color: ${INK}; background: transparent; border: 0; border-radius: 6px; cursor: pointer; }
.siq-cal-viewtab.active { background: ${PINK}; color: #fff; }

.siq-cal-filters { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; }
.siq-cal-filters select, .siq-cal-filters input {
  height: 36px; padding: 0 10px; font: inherit; font-size: 13px; color: ${INK};
  background: #fff; border: 1px solid #f3c6d5; border-radius: 8px; outline: none;
}
.siq-cal-filters input { min-width: 200px; flex: 1 1 200px; }
.siq-cal-filters select:focus-visible, .siq-cal-filters input:focus-visible { border-color: ${PINK}; box-shadow: 0 0 0 3px rgba(232, 93, 143, 0.22); }

.siq-cal-sprint-banner {
  display: flex; align-items: center; gap: 10px; padding: 10px 14px; margin-bottom: 16px;
  background: #fff5f7; border: 1px solid #f8d7e0; border-radius: 10px; font-size: 12.5px; color: ${INK};
  flex-wrap: wrap;
}
.siq-cal-sprint-banner b { color: ${PINK_DARK}; }

.siq-cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; }
.siq-cal-dow { font-size: 11px; font-weight: 700; letter-spacing: 0.04em; color: #8a6f7b; text-transform: uppercase; text-align: center; padding: 4px 0; }

.siq-cal-cell {
  min-height: 96px; padding: 6px; background: #fff; border: 1px solid #f8d7e0; border-radius: 8px;
  display: flex; flex-direction: column; gap: 4px; overflow: hidden;
}
.siq-cal-cell.other-month { background: #fdf6f8; opacity: 0.55; }
.siq-cal-cell.today { border-color: ${PINK}; box-shadow: 0 0 0 2px rgba(232, 93, 143, 0.18) inset; }
.siq-cal-daynum { font-size: 12px; font-weight: 700; color: ${INK}; }
.siq-cal-cell.today .siq-cal-daynum { color: ${PINK_DARK}; }

.siq-cal-task {
  font-size: 10.5px; line-height: 1.3; padding: 3px 5px; border-radius: 5px; cursor: pointer;
  background: #fce4ec; border-left: 3px solid #ccc; color: ${INK};
}
.siq-cal-task:hover { background: #fadbe6; }
.siq-cal-task .t-title { font-weight: 700; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.siq-cal-task .t-meta { display: flex; gap: 4px; align-items: center; color: #8a6f7b; }
.siq-cal-task .t-overdue { color: #c62828; font-weight: 700; }
.siq-cal-more { font-size: 10px; color: #8a6f7b; padding: 2px 5px; }

.siq-cal-week-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; }
.siq-cal-week-cell { min-height: 220px; padding: 8px; background: #fff; border: 1px solid #f8d7e0; border-radius: 10px; display: flex; flex-direction: column; gap: 6px; }
.siq-cal-week-cell.today { border-color: ${PINK}; box-shadow: 0 0 0 2px rgba(232, 93, 143, 0.18) inset; }
.siq-cal-week-head { font-size: 11px; font-weight: 700; color: #8a6f7b; text-transform: uppercase; }
.siq-cal-week-daynum { font-size: 16px; font-weight: 700; color: ${INK}; }

.siq-cal-table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #f8d7e0; border-radius: 10px; overflow: hidden; }
.siq-cal-table th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.03em; color: #8a6f7b; padding: 10px 12px; background: #fff5f7; border-bottom: 1px solid #f8d7e0; }
.siq-cal-table td { padding: 10px 12px; font-size: 13px; color: ${INK}; border-bottom: 1px solid #f8d7e0; }
.siq-cal-table tr:last-child td { border-bottom: none; }
.siq-cal-table tr.clickable { cursor: pointer; }
.siq-cal-table tr.clickable:hover { background: #fff5f7; }

.siq-cal-badge { font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 999px; white-space: nowrap; }
.siq-cal-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin-right: 5px; }

.siq-cal-section { margin-top: 22px; padding: 16px; background: #fff5f7; border: 1px solid #f8d7e0; border-radius: 12px; }
.siq-cal-section h3 { margin: 0 0 10px; font-size: 14px; color: ${INK}; }
.siq-cal-unscheduled-row {
  display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 8px 10px; margin-bottom: 6px;
  background: #fff; border: 1px solid #f8d7e0; border-radius: 8px; cursor: pointer; font-size: 12.5px;
}
.siq-cal-unscheduled-row:hover { border-color: ${PINK}; }

.siq-cal-empty { padding: 30px 10px; text-align: center; font-size: 13px; color: #a88a97; }

@media (max-width: 900px) {
  .siq-cal-grid, .siq-cal-week-grid { grid-template-columns: repeat(7, minmax(0, 1fr)); font-size: 11px; }
  .siq-cal-cell, .siq-cal-week-cell { min-height: 70px; }
}
@media (max-width: 640px) {
  .siq-cal-table { display: block; overflow-x: auto; }
}

.dark .siq-cal-navbtn, [data-theme="dark"] .siq-cal-navbtn,
.dark .siq-cal-filters select, .dark .siq-cal-filters input, [data-theme="dark"] .siq-cal-filters select, [data-theme="dark"] .siq-cal-filters input,
.dark .siq-cal-cell, [data-theme="dark"] .siq-cal-cell,
.dark .siq-cal-week-cell, [data-theme="dark"] .siq-cal-week-cell,
.dark .siq-cal-table, [data-theme="dark"] .siq-cal-table,
.dark .siq-cal-sprint-banner, [data-theme="dark"] .siq-cal-sprint-banner,
.dark .siq-cal-section, [data-theme="dark"] .siq-cal-section,
.dark .siq-cal-unscheduled-row, [data-theme="dark"] .siq-cal-unscheduled-row,
.dark .siq-cal-viewtabs, [data-theme="dark"] .siq-cal-viewtabs {
  background: #241a1f; border-color: #3d2c34; color: #f3e6ec;
}
.dark .siq-cal-table th, [data-theme="dark"] .siq-cal-table th { background: #2e2129; border-color: #3d2c34; }
.dark .siq-cal-table td, [data-theme="dark"] .siq-cal-table td { border-color: #3d2c34; color: #f3e6ec; }
.dark .siq-cal-cell.other-month, [data-theme="dark"] .siq-cal-cell.other-month { background: #1c1418; }
.dark .siq-cal-head h2, [data-theme="dark"] .siq-cal-head h2,
.dark .siq-cal-title, [data-theme="dark"] .siq-cal-title,
.dark .siq-cal-daynum, [data-theme="dark"] .siq-cal-daynum,
.dark .siq-cal-week-daynum, [data-theme="dark"] .siq-cal-week-daynum,
.dark .siq-cal-section h3, [data-theme="dark"] .siq-cal-section h3,
.dark .siq-cal-viewtab, [data-theme="dark"] .siq-cal-viewtab {
  color: #f3e6ec;
}
`;

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DASH = "\u2014"; // em dash used as empty-value placeholder
const NDASH = "\u2013"; // en dash used in date ranges

function ymd(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
function parseDue(task) {
  if (!task.dueDate) return null;
  const d = new Date(task.dueDate);
  return isNaN(d.getTime()) ? null : d;
}
function isOverdue(task) {
  const d = parseDue(task);
  if (!d || task.status === "DONE") return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(d);
  due.setHours(0, 0, 0, 0);
  return due.getTime() < today.getTime();
}
function mondayOf(d) {
  const x = new Date(d);
  const day = x.getDay(); // 0 = Sunday
  const diff = day === 0 ? -6 : 1 - day;
  x.setDate(x.getDate() + diff);
  x.setHours(0, 0, 0, 0);
  return x;
}
function fmtShort(d) {
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
function fmtMonthYear(d) {
  return d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}
function fmtWeekRange(monday) {
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  return `${fmtShort(monday)} ${NDASH} ${fmtShort(sunday)}`;
}

function StatusDot({ status }) {
  const col = COLS[status]?.color || "#ccc";
  return <span className="siq-cal-dot" style={{ background: col }} />;
}

function TaskChip({ task, project, onClick }) {
  const overdue = isOverdue(task);
  const pr = PRIORITIES[task.priority];
  return (
    <div
      className="siq-cal-task"
      style={{ borderLeftColor: COLS[task.status]?.color || "#ccc" }}
      onClick={(e) => {
        e.stopPropagation();
        onClick(task);
      }}
    >
      <span className="t-title">{task.title}</span>
      <span className="t-meta">
        {project?.key && <span>{project.key}</span>}
        {pr && <span>{pr.label}</span>}
        {overdue && <span className="t-overdue">Overdue</span>}
      </span>
    </div>
  );
}

export default function Calendar({ projects = [], tasks = [], sprints = [], projectOf, updateTask, deleteTask }) {
  const [view, setView] = useState("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [viewTask, setViewTask] = useState(null);
  const [filters, setFilters] = useState({ projectId: "", assignee: "", status: "", sprintId: "", search: "" });

  const assigneeOptions = useMemo(
    () => Array.from(new Set(tasks.map((t) => t.assignee).filter(Boolean))).sort(),
    [tasks]
  );

  const filteredTasks = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (filters.projectId && String(t.projectId) !== String(filters.projectId)) return false;
      if (filters.assignee && (t.assignee || "") !== filters.assignee) return false;
      if (filters.status && t.status !== filters.status) return false;
      if (filters.sprintId && String(t.sprintId) !== String(filters.sprintId)) return false;
      if (q && !String(t.title || "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tasks, filters]);

  const scheduled = useMemo(() => filteredTasks.filter((t) => parseDue(t)), [filteredTasks]);
  const unscheduled = useMemo(() => filteredTasks.filter((t) => !parseDue(t)), [filteredTasks]);

  const tasksByDate = useMemo(() => {
    const map = {};
    scheduled.forEach((t) => {
      const key = ymd(parseDue(t));
      (map[key] ||= []).push(t);
    });
    return map;
  }, [scheduled]);

  const activeSprint = useMemo(
    () => sprints.find((s) => String(s.status || "").toUpperCase() === "ACTIVE"),
    [sprints]
  );

  const goToday = () => setCursor(new Date());
  const goPrev = () => {
    setCursor((c) => {
      const d = new Date(c);
      if (view === "month") d.setMonth(d.getMonth() - 1);
      else if (view === "week") d.setDate(d.getDate() - 7);
      return d;
    });
  };
  const goNext = () => {
    setCursor((c) => {
      const d = new Date(c);
      if (view === "month") d.setMonth(d.getMonth() + 1);
      else if (view === "week") d.setDate(d.getDate() + 7);
      return d;
    });
  };

  const handleSave = async (updated) => {
    if (typeof updateTask !== "function") {
      throw new Error("updateTask handler is not connected to the backend yet.");
    }
    await updateTask(updated);
  };
  const handleDelete = async (t) => {
    if (typeof deleteTask !== "function") {
      throw new Error("deleteTask handler is not connected to the backend yet.");
    }
    await deleteTask(t);
  };

  /* ---------- Month grid ---------- */
  const monthGrid = useMemo(() => {
    if (view !== "month") return null;
    const firstOfMonth = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = mondayOf(firstOfMonth);
    const weeks = [];
    let day = new Date(start);
    for (let w = 0; w < 6; w++) {
      const week = [];
      for (let i = 0; i < 7; i++) {
        week.push(new Date(day));
        day.setDate(day.getDate() + 1);
      }
      weeks.push(week);
    }
    return weeks;
  }, [view, cursor]);

  /* ---------- Week grid ---------- */
  const weekDays = useMemo(() => {
    if (view !== "week") return null;
    const monday = mondayOf(cursor);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(d.getDate() + i);
      return d;
    });
  }, [view, cursor]);

  /* ---------- List ---------- */
  const listTasks = useMemo(
    () => [...scheduled].sort((a, b) => parseDue(a) - parseDue(b)),
    [scheduled]
  );

  const today = new Date();

  return (
    <div className="siq-cal">
      <style>{CSS}</style>

      <div className="siq-cal-head">
        <div>
          <h2>Calendar</h2>
          <p>Track tasks, deadlines, sprints and scheduled work.</p>
        </div>

        <div className="siq-cal-controls">
          <button type="button" className="siq-cal-navbtn" onClick={goPrev} disabled={view === "list"}>
            &larr; Previous
          </button>
          <button type="button" className="siq-cal-navbtn" onClick={goToday} disabled={view === "list"}>
            Today
          </button>
          <button type="button" className="siq-cal-navbtn" onClick={goNext} disabled={view === "list"}>
            Next &rarr;
          </button>
          <div className="siq-cal-viewtabs">
            {["month", "week", "list"].map((v) => (
              <button
                type="button"
                key={v}
                className={`siq-cal-viewtab ${view === v ? "active" : ""}`}
                onClick={() => setView(v)}
              >
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {view !== "list" && (
        <p className="siq-cal-title" style={{ textAlign: "left", marginBottom: 12 }}>
          {view === "month" ? fmtMonthYear(cursor) : fmtWeekRange(mondayOf(cursor))}
        </p>
      )}

      {activeSprint && (
        <div className="siq-cal-sprint-banner">
          <b>{activeSprint.name}</b>
          <span>
            {activeSprint.startDate ? fmtShort(new Date(activeSprint.startDate)) : DASH} {NDASH}{" "}
            {activeSprint.endDate ? fmtShort(new Date(activeSprint.endDate)) : DASH}
          </span>
        </div>
      )}

      <div className="siq-cal-filters">
        <select value={filters.projectId} onChange={(e) => setFilters((f) => ({ ...f, projectId: e.target.value }))}>
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select value={filters.assignee} onChange={(e) => setFilters((f) => ({ ...f, assignee: e.target.value }))}>
          <option value="">All Assignees</option>
          {assigneeOptions.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
          <option value="">All Statuses</option>
          {Object.keys(COLS).map((k) => (
            <option key={k} value={k}>
              {COLS[k].label}
            </option>
          ))}
        </select>
        <select value={filters.sprintId} onChange={(e) => setFilters((f) => ({ ...f, sprintId: e.target.value }))}>
          <option value="">All Sprints</option>
          {sprints.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <input
          placeholder="Search tasks..."
          value={filters.search}
          onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
        />
      </div>

      {/* ---------- MONTH VIEW ---------- */}
      {view === "month" && monthGrid && (
        <div className="siq-cal-grid">
          {DOW.map((d) => (
            <div key={d} className="siq-cal-dow">
              {d}
            </div>
          ))}
          {monthGrid.flat().map((d) => {
            const key = ymd(d);
            const dayTasks = tasksByDate[key] || [];
            const otherMonth = d.getMonth() !== cursor.getMonth();
            const isToday = sameDay(d, today);
            const shown = dayTasks.slice(0, 3);
            const extra = dayTasks.length - shown.length;
            return (
              <div key={key} className={`siq-cal-cell ${otherMonth ? "other-month" : ""} ${isToday ? "today" : ""}`}>
                <span className="siq-cal-daynum">{d.getDate()}</span>
                {shown.map((t) => (
                  <TaskChip key={t.id} task={t} project={projectOf ? projectOf(t.projectId) : null} onClick={setViewTask} />
                ))}
                {extra > 0 && <span className="siq-cal-more">+{extra} more</span>}
              </div>
            );
          })}
        </div>
      )}

      {/* ---------- WEEK VIEW ---------- */}
      {view === "week" && weekDays && (
        <div className="siq-cal-week-grid">
          {weekDays.map((d) => {
            const key = ymd(d);
            const dayTasks = tasksByDate[key] || [];
            const isToday = sameDay(d, today);
            return (
              <div key={key} className={`siq-cal-week-cell ${isToday ? "today" : ""}`}>
                <span className="siq-cal-week-head">{DOW[(d.getDay() + 6) % 7]}</span>
                <span className="siq-cal-week-daynum">{d.getDate()}</span>
                {dayTasks.length === 0 && <span style={{ fontSize: 11, color: "#a88a97" }}>No tasks</span>}
                {dayTasks.map((t) => (
                  <TaskChip key={t.id} task={t} project={projectOf ? projectOf(t.projectId) : null} onClick={setViewTask} />
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* ---------- LIST VIEW ---------- */}
      {view === "list" && (
        <table className="siq-cal-table">
          <thead>
            <tr>
              <th>Task</th>
              <th>Project</th>
              <th>Assignee</th>
              <th>Status</th>
              <th>Sprint</th>
              <th>Due Date</th>
              <th>Priority</th>
            </tr>
          </thead>
          <tbody>
            {listTasks.length === 0 && (
              <tr>
                <td colSpan={7} className="siq-cal-empty">
                  No scheduled tasks match your filters.
                </td>
              </tr>
            )}
            {listTasks.map((t) => {
              const project = projectOf ? projectOf(t.projectId) : null;
              const sprint = sprints.find((s) => String(s.id) === String(t.sprintId));
              const pr = PRIORITIES[t.priority];
              const overdue = isOverdue(t);
              const due = parseDue(t);
              return (
                <tr key={t.id} className="clickable" onClick={() => setViewTask(t)}>
                  <td>{t.title}</td>
                  <td>{project?.name || DASH}</td>
                  <td>{t.assignee || DASH}</td>
                  <td>
                    <StatusDot status={t.status} />
                    {COLS[t.status]?.label || t.status}
                  </td>
                  <td>{sprint?.name || DASH}</td>
                  <td>
                    {due ? fmtShort(due) : DASH}
                    {overdue && (
                      <span className="siq-cal-badge" style={{ marginLeft: 6, color: "#c62828", background: "#ffebee" }}>
                        Overdue
                      </span>
                    )}
                  </td>
                  <td>
                    {pr && (
                      <span className="siq-cal-badge" style={{ color: pr.color, background: pr.bg }}>
                        {pr.label}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {/* ---------- UNSCHEDULED ---------- */}
      <div className="siq-cal-section">
        <h3>Unscheduled Tasks</h3>
        {unscheduled.length === 0 ? (
          <p style={{ fontSize: 12.5, color: "#8a6f7b", margin: 0 }}>No unscheduled tasks.</p>
        ) : (
          unscheduled.map((t) => {
            const project = projectOf ? projectOf(t.projectId) : null;
            return (
              <div key={t.id} className="siq-cal-unscheduled-row" onClick={() => setViewTask(t)}>
                <StatusDot status={t.status} />
                <b>{t.title}</b>
                <span style={{ color: "#8a6f7b" }}>{project?.name || DASH}</span>
                <span style={{ color: "#8a6f7b" }}>{t.assignee || "Unassigned"}</span>
                <span style={{ color: "#8a6f7b" }}>{COLS[t.status]?.label || t.status}</span>
              </div>
            );
          })
        )}
      </div>

      {viewTask && (
        <TaskDetailsModal
          task={viewTask}
          projects={projects}
          sprints={sprints}
          onClose={() => setViewTask(null)}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}